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

import { expect, expectTypeOf } from 'vitest';

import type {
    Contract,
    ImpureCircuits,
    Ledger,
} from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

// Ledger and circuit names that differ only in letter case or underscores are
// kept exactly as written, in the generated declarations and module.
type LedgerNames =
    | 'round'
    | 'foo_Bar'
    | 'fOO_bAr'
    | 'fooBar'
    | 'fOOBAR'
    | 'foo_bAr';
expectTypeOf<keyof Ledger>().toEqualTypeOf<LedgerNames>();
expectTypeOf<keyof ImpureCircuits<unknown>>().toEqualTypeOf<'iNCREment'>();

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        expect(Object.keys(contract.circuits)).toEqual(['iNCREment']);

        const { context } = await contract.circuits.iNCREment(ctx);
        const state = ledger(context.callContext.currentQueryContext.state);
        expect(Object.keys(state).sort()).toEqual(
            [
                'round',
                'foo_Bar',
                'fOO_bAr',
                'fooBar',
                'fOOBAR',
                'foo_bAr',
            ].sort(),
        );
        expect(state.round).toBe(1n);
        expect(state.foo_bAr).toBe(0n);
    },
);
