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
        const bytes = (fill: number) => new Uint8Array(32).fill(fill);
        const a = {
            nonce: bytes(1),
            color: bytes(2),
            value: 10n,
            mt_index: 0n,
        };
        const b = { nonce: bytes(3), color: bytes(2), value: 7n };

        const { result, context } =
            await contract.circuits.merge_coin_immediate_semantics(ctx, a, b);
        expect(result.value).toBe(17n);
        // Both coins are spent.
        expect(context.callContext.currentZswapLocalState?.inputs).toEqual([
            a,
            { ...b, mt_index: 0n },
        ]);
        expect(
            context.callContext.currentZswapLocalState?.outputs.map(
                ({ coinInfo }) => coinInfo,
            ),
        ).toEqual([result]);
    },
);
