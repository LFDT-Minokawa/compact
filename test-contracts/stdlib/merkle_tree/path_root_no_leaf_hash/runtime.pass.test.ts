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

// The generated code cannot find the path to a hash leaf, so the test builds it.
// The siblings of leaf 0 in a tree holding only that leaf are an empty leaf and
// an empty subtree, the same as the siblings of leaf 1 in a tree holding only
// leaf 1. The harness only passes Contract, so the generated ledger reader is
// imported here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const other = await createTestContract(Contract);
        const read = (context: typeof other.ctx) =>
            ledger(context.callContext.currentQueryContext.state).tree;
        const otherContext = (
            await other.contract.circuits.insert_index(other.ctx, 7n, 1n)
        ).context;
        const otherPath = read(otherContext).findPathForLeaf(7n);
        expect(otherPath).toBeDefined();

        const { contract, ctx } = await createTestContract(Contract);
        const hash = new Uint8Array(32).fill(1);
        const context = (await contract.circuits.insert_hash(ctx, hash))
            .context;
        const pathTo = (leaf: Uint8Array) => ({
            leaf,
            path: otherPath!.path.map(({ sibling }) => ({
                sibling,
                goes_left: true,
            })),
        });

        expect(
            (
                await contract.circuits.check_root_no_leaf_hash(
                    context,
                    pathTo(hash),
                )
            ).result,
        ).toBe(true);
        expect(
            (
                await contract.circuits.check_root_no_leaf_hash(
                    context,
                    pathTo(new Uint8Array(32).fill(2)),
                )
            ).result,
        ).toBe(false);
    },
);
