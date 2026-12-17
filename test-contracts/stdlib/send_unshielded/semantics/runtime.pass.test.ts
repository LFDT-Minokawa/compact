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
        const hex = (value: Uint8Array) => Buffer.from(value).toString('hex');
        // A user's address, so nothing is received back by the contract.
        const user = {
            is_left: false,
            left: { bytes: bytes(0) },
            right: { bytes: bytes(9) },
        };

        const { context } = await contract.circuits.send_unshielded_semantics(
            ctx,
            bytes(1),
            5n,
            user,
        );
        const { effects } = context.callContext.currentQueryContext;
        expect([...effects.unshieldedOutputs.entries()]).toEqual([
            [{ tag: 'unshielded', raw: hex(bytes(1)) }, 5n],
        ]);
        // The recipient's spend of the amount is claimed.
        expect([...effects.claimedUnshieldedSpends.values()]).toEqual([5n]);
    },
);
