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

const CAST_FAILED =
    /cast from Field or Uint value to smaller Uint value failed/;

type Instruction = { op: string; outputs?: string[] } & Record<string, unknown>;

// The circuit must range check the encoded scalar, so the constant cast cannot
// have been folded away. The check is a constraint on the encoding, or, for a
// bound that is not a power of two, an asserted less_than on it.
async function expectEncodedScalarChecked(circuit: string) {
    const { instructions }: { instructions: Instruction[] } = JSON.parse(
        await readFile(
            new URL(`./.build/zkir/${circuit}.zkir`, import.meta.url),
            'utf8',
        ),
    );
    const encoded = new Set(
        instructions
            .filter((i) => i.op === 'encode')
            .flatMap((i) => i.outputs ?? []),
    );
    const reads = (i: Instruction) =>
        [i.a, i.b, i.val].some((v) => encoded.has(v as string));
    const asserted = new Set(
        instructions.filter((i) => i.op === 'assert').map((i) => i.cond),
    );
    const checks = instructions.filter(
        (i) =>
            (i.op.startsWith('constrain_') && reads(i)) ||
            (i.op === 'less_than' && reads(i) && asserted.has(i.output)),
    );
    expect(checks, circuit).not.toHaveLength(0);
}

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;

        // Out of range: Uint<0> holds only 0, Uint<1> up to 1, Uint<0..3> up to 2
        // and Uint<2> up to 3. literal_to_uint2 is a control: an integer literal
        // was range-checked before the fix too, unlike the Boolean and enum casts
        // listed with it.
        const failing = [
            ['true_to_uint0', () => c.true_to_uint0(ctx)],
            ['enum_c_to_uint1', () => c.enum_c_to_uint1(ctx)],
            ['enum_d_to_range3', () => c.enum_d_to_range3(ctx)],
            ['literal_to_uint2', () => c.literal_to_uint2(ctx)],
        ] as const;
        for (const [circuit, call] of failing) {
            await expect(call(), circuit).rejects.toThrow(CAST_FAILED);
            await expectEncodedScalarChecked(circuit);
        }

        // In range, including the largest value of each type.
        expect((await c.false_to_uint0(ctx)).result).toBe(0n);
        expect((await c.enum_b_to_uint1(ctx)).result).toBe(1n);
        expect((await c.enum_c_to_range3(ctx)).result).toBe(2n);
        expect((await c.default_to_uint0(ctx)).result).toBe(0n);
    },
);
