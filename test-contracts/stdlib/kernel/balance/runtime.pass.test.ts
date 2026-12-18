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

const bytes = (text: string): Uint8Array => {
    const out = new Uint8Array(32);
    out.set(new TextEncoder().encode(text));
    return out;
};
const hex = (value: Uint8Array): string => Buffer.from(value).toString('hex');

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const { circuits } = contract;
        // TokenType is Either<Bytes<32>, Bytes<32>>; each variant is its own token
        // type, so they are given different balances.
        const variants = [
            {
                tokenType: {
                    is_left: true,
                    left: bytes('token'),
                    right: new Uint8Array(32),
                },
                token: { tag: 'unshielded' as const, raw: hex(bytes('token')) },
                amount: 10n,
            },
            {
                tokenType: {
                    is_left: false,
                    left: new Uint8Array(32),
                    right: bytes('token'),
                },
                token: { tag: 'shielded' as const, raw: hex(bytes('token')) },
                amount: 20n,
            },
        ];
        const query = ctx.callContext.currentQueryContext;
        query.block = {
            ...query.block,
            balance: new Map(variants.map((v) => [v.token, v.amount])),
        };

        for (const { tokenType, amount } of variants) {
            const otherType = {
                ...tokenType,
                left: tokenType.is_left ? bytes('other') : tokenType.left,
                right: tokenType.is_left ? tokenType.right : bytes('other'),
            };
            expect((await circuits.balance(ctx, tokenType)).result).toBe(
                amount,
            );
            expect((await circuits.balance(ctx, otherType)).result).toBe(0n);
            expect(
                (await circuits.balance_less_than(ctx, tokenType, amount + 1n))
                    .result,
            ).toBe(true);
            expect(
                (await circuits.balance_less_than(ctx, tokenType, amount))
                    .result,
            ).toBe(false);
            expect(
                (
                    await circuits.balance_greater_than(
                        ctx,
                        tokenType,
                        amount - 1n,
                    )
                ).result,
            ).toBe(true);
            expect(
                (await circuits.balance_greater_than(ctx, tokenType, amount))
                    .result,
            ).toBe(false);
        }
    },
);
