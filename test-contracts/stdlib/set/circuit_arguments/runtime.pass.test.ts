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
        const { contract, ctx: initial } = await createTestContract(Contract);
        const { circuits } = contract;
        let ctx = initial;

        ctx = (await circuits.insert_field(ctx, 7n)).context;
        expect((await circuits.member_field(ctx, 7n)).result).toBe(true);
        expect((await circuits.member_field(ctx, 8n)).result).toBe(false);
        ctx = (await circuits.remove_field(ctx, 7n)).context;
        expect((await circuits.member_field(ctx, 7n)).result).toBe(false);

        const coin = {
            nonce: new Uint8Array(32).fill(1),
            color: new Uint8Array(32).fill(2),
            value: 3n,
            mt_index: 4n,
        };
        const other = { ...coin, value: 5n };
        ctx = (await circuits.insert_coin_info(ctx, coin)).context;
        expect((await circuits.member_coin_info(ctx, coin)).result).toBe(true);
        expect((await circuits.member_coin_info(ctx, other)).result).toBe(
            false,
        );
        ctx = (await circuits.remove_coin_info(ctx, coin)).context;
        expect((await circuits.member_coin_info(ctx, coin)).result).toBe(false);
    },
);
