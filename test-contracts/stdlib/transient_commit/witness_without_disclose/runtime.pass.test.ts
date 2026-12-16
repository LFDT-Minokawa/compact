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

import {
    CompactTypeField,
    transientCommit,
} from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract, {
            getDataToCommit: ({ privateState }) => [privateState, 42n],
            getCommitRandomness: ({ privateState }) => [privateState, 7n],
        });
        const { result, context } =
            await contract.circuits.transient_commit_witness_without_disclose(
                ctx,
            );

        expect(result).toEqual([]);
        expect(
            ledger(context.callContext.currentQueryContext.state)
                .commit_without_disclosure,
        ).toBe(transientCommit(CompactTypeField, 42n, 7n));
    },
);
