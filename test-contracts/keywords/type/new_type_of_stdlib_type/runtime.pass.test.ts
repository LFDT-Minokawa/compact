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
        const c = contract.circuits;
        const zero = new Uint8Array(32);

        expect((await c.choose(ctx, true)).result).toEqual({
            is_left: true,
            left: 42n,
            right: new Uint8Array(8),
        });
        expect((await c.choose(ctx, false)).result).toEqual({
            is_left: false,
            left: 0n,
            right: new TextEncoder().encode('hello123'),
        });
        expect((await c.wrap(ctx, 4n)).result).toEqual({
            is_some: true,
            value: 4n,
        });
        // The harness's public key is all zero bytes.
        expect((await c.own_key(ctx)).result).toEqual({
            is_left: true,
            left: { bytes: zero },
            right: { bytes: zero },
        });
        expect((await c.default_coins(ctx)).result).toEqual([
            { nonce: zero, color: zero, value: 0n },
            { nonce: zero, color: zero, value: 0n, mt_index: 0n },
        ]);
    },
);
