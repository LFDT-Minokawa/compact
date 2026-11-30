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
        const empty = await contract.circuits.firstSample(ctx);
        expect(empty.result).toEqual({
            is_some: false,
            value: [false, [0n, 0n]],
        });

        const sample: [boolean, [bigint, bigint]] = [true, [17n, 513n]];
        const pushed = await contract.circuits.pushSample(
            empty.context,
            sample,
        );
        const head = await contract.circuits.firstSample(pushed.context);
        expect(head.result).toEqual({ is_some: true, value: sample });
    },
);
