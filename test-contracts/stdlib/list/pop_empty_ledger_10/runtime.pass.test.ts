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
import {
    createLedger10TestContract,
    defineRuntimeTest,
} from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const started = await createLedger10TestContract(Contract);
        const c = started.contract.circuits;
        let ctx = started.ctx;
        // Calls a circuit on the current state and keeps the state it leaves.
        const call = async <R>(
            result: Promise<{ result: R; context: typeof ctx }>,
        ) => {
            const r = await result;
            ctx = r.context;
            return r.result;
        };
        const state = () => ledger(ctx.callContext.currentQueryContext.state);

        // The list as the circuits and the ledger accessors see it.
        const expectList = async (elements: bigint[], label: string) => {
            expect(await call(c.size(ctx)), label).toBe(
                BigInt(elements.length),
            );
            expect(await call(c.empty(ctx)), label).toBe(elements.length === 0);
            expect(await call(c.front(ctx)), label).toEqual(
                elements.length === 0
                    ? { is_some: false, value: 0n }
                    : { is_some: true, value: elements[0] },
            );
            const list = state().queue;
            expect(list.isEmpty(), label).toBe(elements.length === 0);
            expect(list.length(), label).toBe(BigInt(elements.length));
            expect([...list], label).toEqual(elements);
        };

        // A list that was never written, popped twice, then pushed onto.
        await call(c.pop(ctx));
        await expectList([], 'never written, popped');
        await call(c.pop(ctx));
        await expectList([], 'never written, popped twice');
        await call(c.push(ctx, 7n));
        await expectList([7n], 'pushed after the pops');

        // A list emptied by popFront, popped again, then pushed onto.
        await call(c.pop(ctx));
        await expectList([], 'emptied by popFront');
        await call(c.pop(ctx));
        await expectList([], 'emptied, popped again');
        await call(c.push(ctx, 8n));
        await expectList([8n], 'pushed after emptying');

        // On a list that is not empty, popFront removes the head only.
        await call(c.push(ctx, 9n));
        await call(c.push(ctx, 10n));
        await expectList([10n, 9n, 8n], 'three elements');
        await call(c.pop(ctx));
        await expectList([9n, 8n], 'one pop');
        await call(c.pop(ctx));
        await expectList([8n], 'two pops');

        // Popped twice and pushed onto in one circuit, on a new contract.
        const fresh = await createLedger10TestContract(Contract);
        const twice = await fresh.contract.circuits.pop_twice_then_push(
            fresh.ctx,
            5n,
        );
        expect([
            ...ledger(twice.context.callContext.currentQueryContext.state)
                .queue,
        ]).toEqual([5n]);
    },
);
