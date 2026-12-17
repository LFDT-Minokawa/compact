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
        // Uint<248> and Uint<0..2^248> both hold values up to 2^248 - 1.
        const max = 2n ** 248n - 1n;

        expect(
            (
                await contract.circuits.type_generic_uint_alias(
                    ctx,
                    max,
                    max,
                    { value: max },
                    { value: max },
                )
            ).result,
        ).toEqual([
            max,
            max,
            { value: max },
            { value: max },
            0n,
            { value: 0n },
        ]);
    },
);
