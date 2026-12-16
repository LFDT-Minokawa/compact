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

import type { CircuitContext } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

// The harness only passes Contract, so the generated enum and ledger reader are
// imported here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { AccessControl_Role, ledger } =
            await import('./.build/contract/index.js');
        expect(AccessControl_Role.Admin).toBe(0);
        expect(AccessControl_Role.Lp).toBe(1);
        expect(AccessControl_Role.Trader).toBe(2);
        expect(AccessControl_Role.None).toBe(3);

        // A contract without circuits leaves the context type unresolved.
        const { ctx } = (await createTestContract(Contract)) as {
            ctx: CircuitContext;
        };
        const state = ledger(ctx.callContext.currentQueryContext.state);
        expect(Object.keys(state).sort()).toEqual([
            'AccessControl_hashUserRole',
            'AccessControl_roleCommits',
        ]);
        expect(state.AccessControl_hashUserRole.isEmpty()).toBe(true);
        expect(state.AccessControl_roleCommits.firstFree()).toBe(0n);
    },
);
