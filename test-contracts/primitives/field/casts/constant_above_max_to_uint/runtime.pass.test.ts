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

// Constant casts above the target maximum were folded away without a range
// check in the circuit, though the generated JavaScript rejected them (#982).
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { instructions } = JSON.parse(
            await readFile(
                new URL(
                    './.build/zkir/field_casts_constant_above_max_to_uint.zkir',
                    import.meta.url,
                ),
                'utf8',
            ),
        ) as { instructions: { op: string }[] };
        const ops = instructions.map(({ op }) => op);
        // A range check comes before the first ledger write.
        const firstImpact = ops.indexOf('impact');
        expect(firstImpact).toBeGreaterThan(0);
        expect(
            ops
                .slice(0, firstImpact)
                .some((op) => op === 'assert' || op === 'constrain_bits'),
        ).toBe(true);

        const { contract, ctx } = await createTestContract(Contract);
        expect(
            (
                await contract.circuits.field_casts_constant_above_max_to_uint(
                    ctx,
                    false,
                )
            ).result,
        ).toEqual([]);
        await expect(
            contract.circuits.field_casts_constant_above_max_to_uint(ctx, true),
        ).rejects.toThrow(
            /cast from Field or Uint value to smaller Uint value failed: 1000 is greater than 255/,
        );
    },
);
