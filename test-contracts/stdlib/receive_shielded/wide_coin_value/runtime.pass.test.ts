// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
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
        const coin = {
            nonce: new Uint8Array(32).fill(1),
            color: new Uint8Array(32).fill(2),
            value: (1n << 64n) + 7n,
        };
        const { context } = await contract.circuits.receiveCoin(ctx, coin);
        const outputs = context.callContext.currentZswapLocalState?.outputs;
        expect(outputs).toHaveLength(1);
        expect(outputs?.[0].coinInfo).toEqual(coin);

        const query = context.callContext.currentQueryContext;
        const claims = query.effects.claimedShieldedReceives;
        expect(claims).toHaveLength(1);
        expect(query.comIndices.get(claims[0])).toBe(0n);
    },
);
