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

// The control for the constant casts fixed in #982: a constant that fits
// needs no range check.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { instructions } = JSON.parse(
            await readFile(
                new URL(
                    './.build/zkir/field_casts_constant_within_max_to_uint.zkir',
                    import.meta.url,
                ),
                'utf8',
            ),
        ) as { instructions: { op: string }[] };
        const ops = instructions.map(({ op }) => op);
        // The constant fits, so the cast is folded with no range check.
        expect(ops).not.toContain('assert');
        expect(ops).not.toContain('constrain_bits');

        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const { context } =
            await contract.circuits.field_casts_constant_within_max_to_uint(
                ctx,
            );
        expect(ledger(context.callContext.currentQueryContext.state).fv).toBe(
            255n,
        );
    },
);
