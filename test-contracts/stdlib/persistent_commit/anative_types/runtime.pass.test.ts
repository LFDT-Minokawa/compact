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

import { persistentCommit } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';
import { ANATIVE_CASES, expectEncodedHashInputs, readZkir } from '@test/crypto';

type Commit = (
    ctx: unknown,
    x: unknown,
    rand: Uint8Array,
) => Promise<{ result: Uint8Array }>;

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const circuits = contract.circuits as unknown as Record<string, Commit>;
        const r1 = new Uint8Array(32).fill(0xab);
        const r2 = new Uint8Array(32).fill(0xcd);

        for (const { name, descriptor, values } of ANATIVE_CASES) {
            const circuit = `commit_${name}`;
            const commit = circuits[circuit];
            const [x, y] = values;

            const c = (await commit(ctx, x, r1)).result;
            expect(c, circuit).toEqual(persistentCommit(descriptor, x, r1));
            expect((await commit(ctx, y, r1)).result, circuit).toEqual(
                persistentCommit(descriptor, y, r1),
            );
            expect((await commit(ctx, y, r1)).result, circuit).not.toEqual(c);
            expect((await commit(ctx, x, r2)).result, circuit).not.toEqual(c);

            // The opening is 32 bytes, so it takes two inputs.
            expectEncodedHashInputs(
                await readZkir(import.meta.url, circuit),
                'persistent_hash',
                2,
                descriptor,
            );
        }
    },
);
