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
        // The harness uses the current time, so fix the block time at 100.
        const query = ctx.callContext.currentQueryContext;
        query.block = { ...query.block, secondsSinceEpoch: 100n };
        const at = async (time: bigint): Promise<boolean> =>
            (
                await contract.circuits.block_time_greater_than_or_equal(
                    ctx,
                    time,
                )
            ).result;

        expect([await at(99n), await at(100n), await at(101n)]).toEqual([
            true,
            true,
            false,
        ]);
    },
);
