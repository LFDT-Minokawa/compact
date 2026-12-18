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

// A leaf at the last index of a depth-d tree is reached by going right at every
// one of the d levels. The harness only passes Contract, so the generated ledger
// reader is imported here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const after = (
            await contract.circuits.historic_merkle_tree_depth_bounds(ctx)
        ).context;
        const state = ledger(after.callContext.currentQueryContext.state);

        const smallest = state.smallest.findPathForLeaf(2n)?.path;
        expect(smallest).toHaveLength(2);
        expect(smallest?.every(({ goes_left }) => !goes_left)).toBe(true);

        const middle = state.middle.findPathForLeaf(2n)?.path;
        expect(middle).toHaveLength(16);
        expect(middle?.every(({ goes_left }) => !goes_left)).toBe(true);

        const largest = state.largest.findPathForLeaf(2n)?.path;
        expect(largest).toHaveLength(32);
        expect(largest?.every(({ goes_left }) => !goes_left)).toBe(true);
    },
);
