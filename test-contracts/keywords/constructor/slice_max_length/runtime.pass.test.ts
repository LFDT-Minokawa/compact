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

// A contract without circuits leaves the context type unresolved, and the harness
// only passes Contract, so the ledger reader is imported here.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const b = new Uint8Array(16777216);
        b[16777215] = 7;
        const { ctx } = (await createTestContract(Contract, {}, undefined, [
            [],
            b,
            5n,
        ])) as { ctx: CircuitContext };
        const state = ledger(ctx.callContext.currentQueryContext.state);
        expect(state.last).toBe(7n);
    },
);
