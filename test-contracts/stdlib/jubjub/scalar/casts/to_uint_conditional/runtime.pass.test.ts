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

type Zkir = {
    inputs: { name: string; type: string }[];
    instructions: ({ op: string } & Record<string, unknown>)[];
};

// The range check splits the scalar's encoding as a native field value, not
// the scalar itself.
async function expectEncodedBeforeSplit(circuit: string) {
    const zkir: Zkir = JSON.parse(
        await readFile(
            new URL(`./.build/zkir/${circuit}.zkir`, import.meta.url),
            'utf8',
        ),
    );
    const scalar = zkir.inputs.find((i) => i.type === 'Scalar<Jubjub>')!.name;
    const encode = zkir.instructions.find(
        (i) => i.op === 'encode' && i.input === scalar,
    );
    const splits = zkir.instructions.filter(
        (i) => i.op === 'div_mod_power_of_two',
    );
    expect(encode, circuit).toBeDefined();
    expect(splits, circuit).toHaveLength(1);
    expect(splits[0].val, circuit).toBe((encode!.outputs as string[])[0]);
}

// Larger than any Uint<8> and far from it.
const HUGE = 2n ** 250n;

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;

        for (const circuit of ['if_to_uint8', 'select_to_uint8'] as const) {
            const cast = c[circuit];
            expect((await cast(ctx, true, 0n)).result, circuit).toBe(0n);
            expect((await cast(ctx, true, 255n)).result, circuit).toBe(255n);
            await expect(cast(ctx, true, 256n), circuit).rejects.toThrow(
                CAST_FAILED,
            );
            await expect(cast(ctx, true, HUGE), circuit).rejects.toThrow(
                CAST_FAILED,
            );
            // Not taken, so not checked.
            expect((await cast(ctx, false, 256n)).result, circuit).toBe(0n);
            expect((await cast(ctx, false, HUGE)).result, circuit).toBe(0n);
            await expectEncodedBeforeSplit(circuit);
        }

        // Uint<0..200> holds up to 199, which is not one less than a power of
        // two, so the high bits alone do not decide the check.
        const range = c.if_to_range200;
        expect((await range(ctx, true, 199n)).result).toBe(199n);
        await expect(range(ctx, true, 200n)).rejects.toThrow(CAST_FAILED);
        await expect(range(ctx, true, 255n)).rejects.toThrow(CAST_FAILED);
        expect((await range(ctx, false, 200n)).result).toBe(0n);
        await expectEncodedBeforeSplit('if_to_range200');
    },
);
