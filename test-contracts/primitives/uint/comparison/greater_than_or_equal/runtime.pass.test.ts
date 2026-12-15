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

import { readFile } from 'node:fs/promises';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

type Instruction = {
    op: string;
    output?: string;
    val?: string;
    bits?: number;
    a?: string;
    b?: string;
};

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { instructions } = JSON.parse(
            await readFile(
                new URL(
                    './.build/zkir/uint_comparison_greater_than_or_equal.zkir',
                    import.meta.url,
                ),
                'utf8',
            ),
        ) as { instructions: Instruction[] };
        const privateInputs = new Set(
            instructions
                .filter(({ op }) => op === 'private_input')
                .map(({ output }) => output),
        );
        // The two witness values, in the order the circuit reads them.
        const witnessValues = instructions
            .filter(
                ({ op, bits, val }) =>
                    op === 'constrain_bits' &&
                    bits === 8 &&
                    privateInputs.has(val),
            )
            .map(({ val }) => val);
        expect(witnessValues).toHaveLength(2);
        const [first, second] = witnessValues;
        expect(instructions.find(({ op }) => op === 'less_than')).toMatchObject(
            {
                bits: 8,
                a: first,
                b: second,
            },
        );

        let a = 0n;
        let b = 0n;
        const { contract, ctx } = await createTestContract(Contract, {
            get_a: ({ privateState }) => [privateState, a],
            get_b: ({ privateState }) => [privateState, b],
        });
        const results = [];
        for ([a, b] of [
            [1n, 2n],
            [2n, 1n],
            [2n, 2n],
        ]) {
            results.push(
                (
                    await contract.circuits.uint_comparison_greater_than_or_equal(
                        ctx,
                    )
                ).result,
            );
        }
        expect(results).toEqual([false, true, true]);
    },
);
