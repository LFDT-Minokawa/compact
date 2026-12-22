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

// Reads the serialization conformance cases in `data/` and turns their types
// and values into Compact source and JS values. `doc/serialization-v0.mdx`
// explains the format of a case.

import fs from 'node:fs';

import { hexToBytes } from '@noble/hashes/utils.js';

/** Types that a case writes as only a kind, with their Compact names. */
const SIMPLE_TYPES = {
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
    | { kind: keyof typeof SIMPLE_TYPES }
    | { kind: 'uint'; max: string }
    | { kind: 'bytes'; length: number }
    | { kind: 'enum'; name: string; elements: string[] }
    | { kind: 'vector'; length: number; element: CaseType }
    | { kind: 'tuple'; elements: CaseType[] }
    | { kind: 'struct'; name: string; fields: [string, CaseType][] };

export type Case = {
    id: string;
    /** The version of the type, such as `0.0`. */
    since: string;
    operation: 'round_trip' | 'serialize' | 'deserialize';
    type: CaseType;
    /** The serialized value, as hex. */
    bytes: string;
    value?: unknown;
    error?: string;
};

/** Reads the cases of one major version. */
export function readCases(major: number): Case[] {
    const file = new URL(`data/serialization-v${major}.json`, import.meta.url);
    const data = JSON.parse(fs.readFileSync(file, 'utf8')) as {
        major: number;
        cases: Case[];
    };
    if (data.major !== major) {
        throw new Error(`${file.pathname} has major version ${data.major}`);
    }
    return data.cases;
}

function maybeValueType(type: CaseType): CaseType | undefined {
    if (type.kind !== 'struct' || type.name !== 'Maybe') {
        return undefined;
    }
    const [isSome, value] = type.fields;
    if (
        type.fields.length !== 2 ||
        isSome?.[0] !== 'is_some' ||
        isSome[1].kind !== 'boolean' ||
        value?.[0] !== 'value'
    ) {
        throw new Error(
            'a struct named Maybe needs the fields is_some: Boolean and value',
        );
    }
    return value[1];
}

/** How a type is written in Compact. */
function compactType(type: CaseType): string {
    const maybeValue = maybeValueType(type);
    if (maybeValue !== undefined) {
        return `Maybe<${compactType(maybeValue)}>`;
    }
    switch (type.kind) {
        case 'uint': {
            // `Uint<k>` when the type has 2^k values and k > 0, and
            // `Uint<0..max+1>` otherwise.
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
            const name: string | undefined = SIMPLE_TYPES[type.kind];
            if (name === undefined) {
                throw new Error(`unknown type kind ${String(type.kind)}`);
            }
            return name;
        }
    }
}

/**
 * A type inside a circuit name: `Vector<3, Uint<16>>` becomes `Vector3_Uint16`,
 * and `Maybe<Uint<16>>` becomes `Maybe_Uint16`.
 */
export function typeSlug(type: CaseType): string {
    const maybeValue = maybeValueType(type);
    if (maybeValue !== undefined) {
        return `Maybe_${typeSlug(maybeValue)}`;
    }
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

/** The enum and struct declarations a type needs. */
export function declarations(type: CaseType): string[] {
    const maybeValue = maybeValueType(type);
    if (maybeValue !== undefined) {
        // The standard library declares `Maybe`.
        return declarations(maybeValue);
    }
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

/** The circuit `ser_<slug>` that serializes a type into `size` bytes. */
export function serializeCircuit(type: CaseType, size: number): string {
    const name = compactType(type);
    return [
        `export circuit ser_${typeSlug(type)}(x: ${name}): Bytes<${size}> {`,
        `  return disclose(serialize<${name}, ${size}>(x));`,
        '}',
    ].join('\n');
}

/** The circuit `de_<slug>` that deserializes a type from `size` bytes. */
export function deserializeCircuit(type: CaseType, size: number): string {
    const name = compactType(type);
    return [
        `export circuit de_${typeSlug(type)}(b: Bytes<${size}>): ${name} {`,
        `  return disclose(deserialize<${name}, ${size}>(b));`,
        '}',
    ].join('\n');
}

/** Turns a value from a case into the JS value that a circuit takes or returns. */
export function toJs(type: CaseType, value: unknown): unknown {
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
