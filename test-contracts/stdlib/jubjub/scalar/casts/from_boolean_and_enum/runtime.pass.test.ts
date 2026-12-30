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

import { ecMulGenerator } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import { E, type Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;

        for (const [b, n] of [
            [false, 0n],
            [true, 1n],
        ] as const) {
            expect((await c.bool_to_scalar(ctx, b)).result).toBe(n);
            expect((await c.bool_to_point(ctx, b)).result).toEqual(
                ecMulGenerator(n),
            );
        }
        for (const [e, n] of [
            [E.a, 0n],
            [E.b, 1n],
            [E.c, 2n],
            [E.d, 3n],
        ] as const) {
            expect((await c.enum_to_scalar(ctx, e)).result).toBe(n);
            expect((await c.enum_to_point(ctx, e)).result).toEqual(
                ecMulGenerator(n),
            );
        }
    },
);
