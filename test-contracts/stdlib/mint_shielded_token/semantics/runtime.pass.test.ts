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
        // A user's coin public key, so nothing is received back by the contract.
        const user = {
            is_left: true,
            left: { bytes: bytes(9) },
            right: { bytes: bytes(0) },
        };

        const { result, context } =
            await contract.circuits.mint_shielded_token_semantics(
                ctx,
                bytes(1),
                5n,
                bytes(2),
                user,
            );
        expect(result.value).toBe(5n);
        expect(context.callContext.currentZswapLocalState?.outputs).toEqual([
            { coinInfo: result, recipient: user },
        ]);
    },
);
