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

const key = (text: string): Uint8Array => {
    const out = new Uint8Array(32);
    out.set(new TextEncoder().encode(text));
    return out;
};

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx: initial } = await createTestContract(Contract);
        const { circuits } = contract;
        let ctx = initial;
        const read = async () => (await circuits.read(ctx)).result;

        expect((await circuits.is_empty(ctx)).result).toBe(true);
        ctx = (await circuits.increment(ctx, 4n)).context;
        ctx = (await circuits.insert(ctx, key('a'))).context;
        expect((await circuits.lookup(ctx, key('a'))).result).toBe(4n);
        expect(await read()).toBe(5n);

        ctx = (await circuits.insert_without_advancing(ctx, key('b'))).context;
        expect((await circuits.lookup(ctx, key('b'))).result).toBe(5n);
        expect(await read()).toBe(5n);
        expect((await circuits.size(ctx)).result).toBe(2n);
        expect((await circuits.member(ctx, key('b'))).result).toBe(true);
        expect((await circuits.member(ctx, key('c'))).result).toBe(false);

        ctx = (await circuits.decrement(ctx, 2n)).context;
        expect(await read()).toBe(3n);
        ctx = (await circuits.raise_to(ctx, 10n)).context;
        expect(await read()).toBe(10n);
        ctx = (await circuits.lower_to(ctx, 6n)).context;
        expect(await read()).toBe(6n);
        expect((await circuits.less_than(ctx, 7n)).result).toBe(true);
        expect((await circuits.less_than(ctx, 6n)).result).toBe(false);

        ctx = (await circuits.remove(ctx, key('a'))).context;
        expect((await circuits.member(ctx, key('a'))).result).toBe(false);
        ctx = (await circuits.reset_to_default(ctx)).context;
        expect((await circuits.is_empty(ctx)).result).toBe(true);
        expect(await read()).toBe(0n);

        const coin = {
            nonce: new Uint8Array(32).fill(1),
            color: new Uint8Array(32).fill(2),
            value: 3n,
            mt_index: 4n,
        };
        const other = { ...coin, value: 5n };
        ctx = (await circuits.increment_coins(ctx, 2n)).context;
        ctx = (await circuits.insert_coin_info(ctx, coin)).context;
        expect((await circuits.lookup_coin_info(ctx, coin)).result).toBe(2n);
        expect((await circuits.member_coin_info(ctx, coin)).result).toBe(true);
        expect((await circuits.member_coin_info(ctx, other)).result).toBe(
            false,
        );
        ctx = (await circuits.reset_coins(ctx)).context;
        expect((await circuits.member_coin_info(ctx, coin)).result).toBe(false);
    },
);
