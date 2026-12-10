// This file is part of Compact.
// Copyright (C) 2026 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//  	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect } from 'vitest';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';
import { bytesToHex, hexToBytes, runKat } from '@test/crypto';

// Runs the published conformance cases of serialization format 0.x through the
// compiled `serialize` and `deserialize`. The cases are read from `doc/`, so the
// published file and the compiler fail here when they disagree.
// `doc/serialization-v0.mdx` describes the form of a case.

const fixtureDir = path.dirname(fileURLToPath(import.meta.url));
const casesFile = path.join(
    fixtureDir,
    '../../../../doc/serialization-v0.json',
);
const contractFile = path.join(fixtureDir, 'serialize_conformance_v0.compact');

/** The kinds of type that have no other member, with their Compact names. */
const simpleTypes = {
    boolean: 'Boolean',
    field: 'Field',
    jubjub_scalar: 'JubjubScalar',
    secp256k1_base: 'Secp256k1Base',
    secp256k1_scalar: 'Secp256k1Scalar',
    secp256r1_base: 'Secp256r1Base',
    secp256r1_scalar: 'Secp256r1Scalar',
    curve25519_base: 'Curve25519Base',
    curve25519_scalar: 'Curve25519Scalar',
} as const;

type CaseType =
    | { kind: keyof typeof simpleTypes }
    | { kind: 'uint'; max: string }
    | { kind: 'bytes'; length: number }
    | { kind: 'enum'; name: string; elements: string[] }
    | { kind: 'vector'; length: number; element: CaseType }
    | { kind: 'tuple'; elements: CaseType[] }
    | { kind: 'struct'; name: string; fields: [string, CaseType][] };

type Case = {
    id: string;
    operation: string;
    type: CaseType;
    /** The serialized value, as hex. */
    bytes: string;
    value?: unknown;
    error?: string;
};

// The start of the runtime's message for each error category of the cases. A
// wrong argument starts with `type error:`, so it fits neither.
const errorMessages: Record<string, RegExp> = {
    version_mismatch: /^deserialization version mismatch/,
    invalid_value: /^expected /,
};

const { cases } = JSON.parse(fs.readFileSync(casesFile, 'utf8')) as {
    cases: Case[];
};
const withoutSpaces = (text: string): string => text.replace(/\s/g, '');
const contractSource = withoutSpaces(fs.readFileSync(contractFile, 'utf8'));

/** The Compact spelling of a type. */
function compactType(type: CaseType): string {
    switch (type.kind) {
        case 'uint': {
            // A range of 2^k values is written `Uint<k>`. Every other range,
            // and the range that holds only 0, is written `Uint<0..n>`.
            const count = BigInt(type.max) + 1n;
            const bits = count.toString(2).length - 1;
            return bits > 0 && count === 1n << BigInt(bits)
                ? `Uint<${bits}>`
                : `Uint<0..${count}>`;
        }
        case 'bytes':
            return `Bytes<${type.length}>`;
        case 'enum':
        case 'struct':
            return type.name;
        case 'vector':
            return `Vector<${type.length}, ${compactType(type.element)}>`;
        case 'tuple':
            return `[${type.elements.map(compactType).join(', ')}]`;
        default: {
            const name: string | undefined = simpleTypes[type.kind];
            if (name === undefined) {
                throw new Error(`unknown type kind ${String(type.kind)}`);
            }
            return name;
        }
    }
}

/** A type as part of a circuit name: `Vector<3, Uint<16>>` is `Vector3_Uint16`. */
function typeSlug(type: CaseType): string {
    switch (type.kind) {
        case 'vector':
            return `Vector${type.length}_${typeSlug(type.element)}`;
        case 'tuple':
            return ['Tuple', ...type.elements.map(typeSlug)].join('_');
        default:
            return compactType(type)
                .replace(/\.\./g, 'to')
                .replace(/[<>]/g, '');
    }
}

/** The declarations of the structs and enums that a type uses, inner ones first. */
function declarations(type: CaseType): string[] {
    switch (type.kind) {
        case 'enum':
            return [`enum ${type.name} { ${type.elements.join(', ')} }`];
        case 'struct': {
            const fields = type.fields.map(
                ([name, fieldType]) => `${name}: ${compactType(fieldType)}`,
            );
            return [
                ...type.fields.flatMap(([, fieldType]) =>
                    declarations(fieldType),
                ),
                `struct ${type.name} { ${fields.join(', ')} }`,
            ];
        }
        case 'vector':
            return declarations(type.element);
        case 'tuple':
            return type.elements.flatMap(declarations);
        default:
            return [];
    }
}

/** The circuit that serializes a type into `size` bytes. */
function serializeCircuit(type: CaseType, size: number): string {
    const name = compactType(type);
    return [
        `export circuit ser_${typeSlug(type)}(x: ${name}): Bytes<${size}> {`,
        `  return disclose(serialize<${name}, ${size}>(x));`,
        '}',
    ].join('\n');
}

/** The circuit that deserializes a type from `size` bytes. */
function deserializeCircuit(type: CaseType, size: number): string {
    const name = compactType(type);
    return [
        `export circuit de_${typeSlug(type)}(b: Bytes<${size}>): ${name} {`,
        `  return disclose(deserialize<${name}, ${size}>(b));`,
        '}',
    ].join('\n');
}

// A circuit with the right name and another type can still pass a case: a
// `Vector<0, Boolean>` has the same bytes as a `Vector<0, Field>`. So the
// contract must hold the exact text that the type of each case gives.
function requireInContract(text: string): void {
    if (!contractSource.includes(withoutSpaces(text))) {
        throw new Error(`serialize_conformance_v0.compact needs:\n${text}`);
    }
}

/** A value of a case, as the value a circuit takes and returns. */
function toJs(type: CaseType, value: unknown): unknown {
    switch (type.kind) {
        case 'boolean':
            return value;
        case 'bytes':
            return hexToBytes(value as string);
        case 'enum': {
            const index = type.elements.indexOf(value as string);
            if (index < 0) {
                throw new Error(`${type.name} has no element ${String(value)}`);
            }
            return index;
        }
        case 'vector':
            return (value as unknown[]).map((item) => toJs(type.element, item));
        case 'tuple':
            return type.elements.map((elementType, index) =>
                toJs(elementType, (value as unknown[])[index]),
            );
        case 'struct':
            return Object.fromEntries(
                type.fields.map(([name, fieldType]) => [
                    name,
                    toJs(fieldType, (value as Record<string, unknown>)[name]),
                ]),
            );
        default:
            return BigInt(value as string);
    }
}

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    (_Contract, pure) => {
        const circuits = pure as unknown as Record<
            string,
            (argument: unknown) => unknown
        >;

        function checkCase({ operation, type, bytes, value, error }: Case) {
            const serializes =
                operation === 'round_trip' || operation === 'serialize';
            const deserializes =
                operation === 'round_trip' || operation === 'deserialize';
            if (!serializes && !deserializes) {
                throw new Error(`unknown operation ${operation}`);
            }
            const size = bytes.length / 2;
            const slug = typeSlug(type);
            declarations(type).forEach(requireInContract);

            if (serializes) {
                requireInContract(serializeCircuit(type, size));
                const result = circuits[`ser_${slug}`](toJs(type, value));
                expect(bytesToHex(result as Uint8Array), 'serialize').toBe(
                    bytes,
                );
            }
            if (deserializes) {
                requireInContract(deserializeCircuit(type, size));
                const run = () => circuits[`de_${slug}`](hexToBytes(bytes));
                if (error === undefined) {
                    expect(run(), 'deserialize').toEqual(toJs(type, value));
                } else {
                    const message = errorMessages[error];
                    if (message === undefined) {
                        throw new Error(`unknown error category ${error}`);
                    }
                    expect(run, 'deserialize').toThrow(message);
                }
            }
        }

        // A file with no cases would pass without checking anything.
        expect(cases.length).toBeGreaterThan(0);
        runKat(
            'serialization format 0.x conformance',
            cases,
            (testCase) => testCase.id,
            checkCase,
        );
    },
);
