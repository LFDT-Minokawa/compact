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

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        const read = (context: typeof ctx) =>
            ledger(context.callContext.currentQueryContext.state);

        // The constructor's anonymous circuit calls adam once with y empty and
        // once after inserting, then the constructor calls adam again.
        const initial = read(ctx);
        expect(initial.round).toBe(2n);
        expect(initial.y.lookup(true)).toEqual([[]]);

        const afterAdam = (await c.adam(ctx)).context;
        expect(read(afterAdam).round).toBe(3n);
    },
);
