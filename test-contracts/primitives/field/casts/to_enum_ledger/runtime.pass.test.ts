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
import { readZkir } from '@test/zkir';

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);

        const { context } = await contract.circuits.field_casts_to_enum_ledger(
            ctx,
            2n,
        );
        // Generated code returns an enum value as its position number.
        expect(
            ledger(context.callContext.currentQueryContext.state).stored,
        ).toBe(2);

        // The range check, less_than then assert, comes before the first ledger
        // write.
        const { instructions } = await readZkir(
            import.meta.url,
            'field_casts_to_enum_ledger',
        );
        const ops = instructions.map(({ op }) => op);
        const beforeWrite = ops.slice(0, ops.indexOf('impact'));
        const lessThan = beforeWrite.indexOf('less_than');
        expect(lessThan).toBeGreaterThanOrEqual(0);
        expect(beforeWrite.indexOf('assert', lessThan)).toBeGreaterThan(
            lessThan,
        );
    },
);
