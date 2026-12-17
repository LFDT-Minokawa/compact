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

import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        // The contract holds 100 of the token.
        const color = new Uint8Array(32).fill(1);
        const query = ctx.callContext.currentQueryContext;
        query.block = {
            ...query.block,
            balance: new Map([
                [
                    {
                        tag: 'unshielded',
                        raw: Buffer.from(color).toString('hex'),
                    },
                    100n,
                ],
            ]),
        };
        const at = async (amount: bigint): Promise<boolean> =>
            (
                await contract.circuits.unshielded_balance_greater_than_or_equal(
                    ctx,
                    color,
                    amount,
                )
            ).result;

        expect([await at(99n), await at(100n), await at(101n)]).toEqual([
            true,
            true,
            false,
        ]);
    },
);
