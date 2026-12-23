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

        expect((await circuits.is_empty_field(ctx)).result).toBe(true);
        expect((await circuits.head_field(ctx)).result.is_some).toBe(false);
        ctx = (await circuits.push_field(ctx, 3n)).context;
        ctx = (await circuits.push_field(ctx, 9n)).context;
        expect((await circuits.length_field(ctx)).result).toBe(2n);
        expect((await circuits.head_field(ctx)).result).toEqual({
            is_some: true,
            value: 9n,
        });
        ctx = (await circuits.pop_field(ctx)).context;
        expect((await circuits.head_field(ctx)).result).toEqual({
            is_some: true,
            value: 3n,
        });
        ctx = (await circuits.reset_fields(ctx)).context;
        expect((await circuits.is_empty_field(ctx)).result).toBe(true);

        const first = {
            nonce: new Uint8Array(32).fill(1),
            color: new Uint8Array(32).fill(2),
            value: 3n,
            mt_index: 4n,
        };
        const second = { ...first, value: 5n };
        ctx = (await circuits.push_coin(ctx, first)).context;
        ctx = (await circuits.push_coin(ctx, second)).context;
        expect((await circuits.head_coin(ctx)).result).toEqual({
            is_some: true,
            value: second,
        });
        ctx = (await circuits.pop_coin(ctx)).context;
        expect((await circuits.head_coin(ctx)).result).toEqual({
            is_some: true,
            value: first,
        });
    },
);
