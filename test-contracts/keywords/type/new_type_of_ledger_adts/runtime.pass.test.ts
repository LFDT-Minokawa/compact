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

const hex = (value: Uint8Array): string => Buffer.from(value).toString('hex');

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        const item = new Uint8Array(16).fill(7);
        const value = new Uint8Array(32).fill(9);

        const counter = await c.counter_increment(ctx);
        expect(counter.result).toBe(5n);
        const set = await c.set_insert(counter.context, 5n);
        expect(set.result).toBe(true);
        const list = await c.list_push_front(set.context, item);
        expect(list.result).toEqual({ is_some: true, value: item });
        const map = await c.map_insert(list.context, 1n, value);
        expect(map.result).toBe(true);
        const tree = await c.tree_insert(map.context, 3n);
        expect(tree.result).toBe(false);
        const historic = await c.historic_tree_insert(tree.context, 4n);
        expect(historic.result).toBe(false);
        const mint = await c.kernel_mint(historic.context, 6n);
        const token = new Uint8Array(32);
        token.set(new TextEncoder().encode('token'));
        expect(
            mint.context.callContext.currentQueryContext.effects
                .unshieldedMints,
        ).toEqual(new Map([[hex(token), 6n]]));

        const state = ledger(
            mint.context.callContext.currentQueryContext.state,
        );
        expect(state.counter).toBe(5n);
        expect(state.elements.member(5n)).toBe(true);
        expect(state.items.head()).toEqual({ is_some: true, value: item });
        expect(state.entries.lookup(1n)).toEqual(value);
        expect(state.tree.firstFree()).toBe(1n);
        expect(state.historic_tree.firstFree()).toBe(1n);
    },
);
