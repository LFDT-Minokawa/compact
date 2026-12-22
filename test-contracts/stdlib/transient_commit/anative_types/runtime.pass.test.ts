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

import { transientCommit } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';
import { ANATIVE_CASES, expectEncodedHashInputs, readZkir } from '@test/crypto';

type Circuit = (
    ctx: unknown,
    x: unknown,
    rand: bigint,
) => Promise<{ result: unknown }>;

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const circuits = contract.circuits as unknown as Record<
            string,
            Circuit
        >;

        for (const { name, descriptor, values } of ANATIVE_CASES) {
            const circuit = `commit_${name}`;
            const run = circuits[circuit];
            const [x, y] = values;

            const c = (await run(ctx, x, 5n)).result;
            expect(c, circuit).toEqual(transientCommit(descriptor, x, 5n));
            expect((await run(ctx, y, 5n)).result, circuit).toEqual(
                transientCommit(descriptor, y, 5n),
            );
            expect((await run(ctx, y, 5n)).result, circuit).not.toEqual(c);
            expect((await run(ctx, x, 6n)).result, circuit).not.toEqual(c);

            // The opening is a field, so it takes one input.
            expectEncodedHashInputs(
                await readZkir(import.meta.url, circuit),
                'transient_hash',
                1,
            );
        }
    },
);
