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
import { MAX_FIELD } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

type Instruction = { op: string; bits?: number } & Record<string, unknown>;

const doesNotFit = (bytes: number) =>
    new RegExp(`does not fit into ${bytes} bytes`);

// The bits the circuit's range checks allow: a constraint, or a split whose
// high part an assert requires to be zero (when the cast is taken).
async function rangeCheckBits(circuit: string): Promise<number[]> {
    const { instructions }: { instructions: Instruction[] } = JSON.parse(
        await readFile(
            new URL(`./.build/zkir/${circuit}.zkir`, import.meta.url),
            'utf8',
        ),
    );
    const asserts = instructions.some((i) => i.op === 'assert');
    return instructions
        .filter(
            (i) =>
                i.op === 'constrain_bits' ||
                (i.op === 'div_mod_power_of_two' && asserts),
        )
        .map((i) => i.bits!);
}

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        const fits = 2n ** 248n - 1n;
        const tooBig = [2n ** 248n, MAX_FIELD];

        const unconditional = [
            'discarded',
            'unused_field',
            'unused_element',
            'self_compare',
        ] as const;
        for (const circuit of unconditional) {
            await c[circuit](ctx, fits);
            for (const x of tooBig) {
                await expect(c[circuit](ctx, x), circuit).rejects.toThrow(
                    doesNotFit(31),
                );
            }
            expect(await rangeCheckBits(circuit), circuit).toEqual([248]);
        }

        for (const circuit of ['if_taken', 'select_branch'] as const) {
            await c[circuit](ctx, true, fits);
            for (const x of tooBig) {
                await expect(c[circuit](ctx, true, x), circuit).rejects.toThrow(
                    doesNotFit(31),
                );
                // Not taken, so not checked.
                await c[circuit](ctx, false, x);
            }
            expect(await rangeCheckBits(circuit), circuit).toEqual([248]);
        }

        // Controls.
        expect((await c.used(ctx, fits)).result).toHaveLength(31);
        await expect(c.used(ctx, 2n ** 248n)).rejects.toThrow(doesNotFit(31));
        expect(await rangeCheckBits('used')).toEqual([248]);

        await c.discarded_bytes30(ctx, 2n ** 240n - 1n);
        await expect(c.discarded_bytes30(ctx, 2n ** 240n)).rejects.toThrow(
            doesNotFit(30),
        );
        expect(await rangeCheckBits('discarded_bytes30')).toEqual([240]);

        await c.discarded_bytes32(ctx, MAX_FIELD);
        expect(await rangeCheckBits('discarded_bytes32')).toEqual([]);
    },
);
