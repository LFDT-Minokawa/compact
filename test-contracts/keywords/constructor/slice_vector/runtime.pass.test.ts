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
        const vara = Array.from({ length: 10 }, (_, i) => BigInt(i));
        const v = Array.from({ length: 4 }, (_, i) =>
            Array.from({ length: 4 }, (_, j) => BigInt(4 * i + j)),
        );
        const { ctx } = (await createTestContract(Contract, {}, undefined, [
            vara,
            v,
        ])) as { ctx: CircuitContext };
        const state = ledger(ctx.callContext.currentQueryContext.state);
        expect(state.rows).toEqual([
            [4n, 5n, 6n, 7n],
            [8n, 9n, 10n, 11n],
        ]);
        expect(state.cells).toEqual([1n, 2n]);
        expect(state.ending).toEqual([7n, 8n, 9n]);
    },
);
