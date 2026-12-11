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

// A path for a leaf stands in for the root of the tree it was taken from; giving
// a real path a different leaf makes a root the tree never had. The harness only passes Contract, so the generated ledger reader is imported here,
// after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        const read = (context: typeof ctx) =>
            ledger(context.callContext.currentQueryContext.state).tree;

        const first = (await c.insert(ctx, 42n)).context;
        const pastPath = read(first).pathForLeaf(0n, 42n);
        const second = (await c.insert(first, 100n)).context;
        const currentPath = read(second).pathForLeaf(1n, 100n);
        const neverPath = { ...currentPath, leaf: 7n };

        expect((await c.check_path(second, pastPath)).result).toBe(false);
        expect((await c.check_path(second, currentPath)).result).toBe(true);
        expect((await c.check_path(second, neverPath)).result).toBe(false);
    },
);
