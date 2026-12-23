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
import {
    dummyContractAddress,
    encodeContractAddress,
} from '@midnightntwrk/compact-runtime-v1';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const { circuits } = contract;
        const first = {
            nonce: new Uint8Array(32).fill(1),
            color: new Uint8Array(32).fill(2),
            value: 1n,
        };
        const second = { ...first, nonce: new Uint8Array(32).fill(3) };
        const recipient = {
            is_left: false,
            left: { bytes: new Uint8Array(32) },
            right: { bytes: encodeContractAddress(dummyContractAddress()) },
        };

        const { context } = await circuits.numbered_set_insert_coin(
            ctx,
            first,
            second,
            recipient,
        );

        const firstQualified = { ...first, mt_index: 0n };
        const secondQualified = { ...second, mt_index: 1n };
        expect((await circuits.lookup(context, firstQualified)).result).toBe(
            0n,
        );
        expect((await circuits.lookup(context, secondQualified)).result).toBe(
            1n,
        );
        expect(
            (await circuits.member(context, { ...second, mt_index: 0n }))
                .result,
        ).toBe(false);
    },
);
