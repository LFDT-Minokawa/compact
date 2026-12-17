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

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        const b = new Uint8Array([1, 2, 3, 4]);

        expect((await c.index_items(ctx, [1n, 2n, 3n])).result).toBe(3n);
        expect((await c.slice_bytes(ctx, b)).result).toEqual(
            new Uint8Array([2, 3]),
        );
        expect((await c.spread_bytes(ctx, b)).result).toEqual([1n, 2n, 3n, 4n]);
        expect(
            (await c.map_bytes(ctx, new Uint8Array([5, 0, 6, 0]))).result,
        ).toEqual([false, true, false, true]);
        expect((await c.fold_tuple(ctx, [1n, 2n, 3n, 4n])).result).toBe(10n);
        expect((await c.iterate_items(ctx, [1n, 2n, 3n])).result).toBe(6n);
    },
);
