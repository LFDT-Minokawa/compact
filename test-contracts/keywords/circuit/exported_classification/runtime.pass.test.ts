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

import { readdir, readFile } from 'node:fs/promises';
import { expect, expectTypeOf } from 'vitest';

import type {
    Contract,
    ImpureCircuits,
    ProvableCircuits,
    PureCircuits,
} from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

type Pure = 'no_ledger';
type Provable =
    | 'reads_ledger'
    | 'discards_read'
    | 'writes_ledger'
    | 'discards_hidden_read'
    | 'writes_hidden';
type ImpureWithoutProof =
    | 'calls_witness'
    | 'calls_reexported_witness'
    | 'calls_own_public_key';

// The generated declarations must list the same circuits as the generated module.
expectTypeOf<keyof PureCircuits>().toEqualTypeOf<Pure>();
expectTypeOf<keyof ImpureCircuits<unknown>>().toEqualTypeOf<
    Provable | ImpureWithoutProof
>();
expectTypeOf<keyof ProvableCircuits<unknown>>().toEqualTypeOf<Provable>();

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract, pureCircuits) => {
        const build = new URL('./.build/', import.meta.url);
        const info = JSON.parse(
            await readFile(
                new URL('compiler/contract-info.json', build),
                'utf8',
            ),
        );
        const flags = Object.fromEntries(
            info.circuits.map(
                (circuit: { name: string; pure: boolean; proof: boolean }) => [
                    circuit.name,
                    { pure: circuit.pure, proof: circuit.proof },
                ],
            ),
        );
        const provable = [
            'reads_ledger',
            'discards_read',
            'writes_ledger',
            'discards_hidden_read',
            'writes_hidden',
        ];
        const impureWithoutProof = [
            'calls_witness',
            'calls_reexported_witness',
            'calls_own_public_key',
        ];
        expect(flags).toEqual({
            no_ledger: { pure: true, proof: false },
            ...Object.fromEntries(
                provable.map((name) => [name, { pure: false, proof: true }]),
            ),
            ...Object.fromEntries(
                impureWithoutProof.map((name) => [
                    name,
                    { pure: false, proof: false },
                ]),
            ),
        });

        const zkir = (await readdir(new URL('zkir/', build))).sort();
        expect(zkir).toEqual(
            provable
                .flatMap((name) => [`${name}.bzkir`, `${name}.zkir`])
                .sort(),
        );

        const { contract } = await createTestContract(Contract, {
            secret: ({ privateState }) => [privateState, 1n],
            nested_secret: ({ privateState }) => [privateState, 2n],
        });
        expect(Object.keys(contract.circuits).sort()).toEqual(
            ['no_ledger', ...provable, ...impureWithoutProof].sort(),
        );
        expect(Object.keys(pureCircuits)).toEqual(['no_ledger']);
        expect(Object.keys(contract.impureCircuits).sort()).toEqual(
            [...provable, ...impureWithoutProof].sort(),
        );
        expect(Object.keys(contract.provableCircuits).sort()).toEqual(
            [...provable].sort(),
        );
    },
);
