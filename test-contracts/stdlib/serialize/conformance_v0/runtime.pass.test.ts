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

import { expect } from 'vitest';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';
import { bytesToHex, hexToBytes, runKat } from '@test/crypto';
import {
    type Case,
    declarations,
    deserializeCircuit,
    readCases,
    serializeCircuit,
    toJs,
    typeSlug,
} from '@test/serialization';

const cases = readCases(0);

const errorMessages: Record<string, (since: string) => RegExp> = {
    version_mismatch: (since) =>
        new RegExp(
            `^deserialization version mismatch, expected ${since.replace('.', '\\.')}$`,
        ),
    invalid_value: () => /^expected /,
};

const withoutSpaces = (text: string): string => text.replace(/\s/g, '');
const contractSource = withoutSpaces(
    fs.readFileSync(
        new URL('serialize_conformance_v0.compact', import.meta.url),
        'utf8',
    ),
);

// The contract must contain this exact text. A circuit with the right name but
// the wrong type can still pass: `Vector<0, Field>` and `[]` are both `0000`.
function requireInContract(text: string): void {
    if (!contractSource.includes(withoutSpaces(text))) {
        throw new Error(`serialize_conformance_v0.compact needs:\n${text}`);
    }
}

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    (_Contract, pure) => {
        const circuits = pure as unknown as Record<
            string,
            (argument: unknown) => unknown
        >;

        function checkCase({
            since,
            operation,
            type,
            bytes,
            value,
            error,
        }: Case) {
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
                    expect(run, 'deserialize').toThrow(message(since));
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
