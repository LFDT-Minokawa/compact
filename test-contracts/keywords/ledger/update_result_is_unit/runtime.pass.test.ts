// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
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
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const { circuits } = contract;

        const expectLedger = (
            context: typeof ctx,
            counter: bigint,
            field = 0n,
        ) => {
            const state = ledger(context.callContext.currentQueryContext.state);
            expect(state.counter).toBe(counter);
            expect(state.field).toBe(field);
        };

        const returned = await circuits.ledger_update_result_is_unit(ctx);
        expect(returned.result).toEqual([]);
        expectLedger(returned.context, 1n);

        const bound = await circuits.ledger_update_result_is_unit_bound(ctx);
        expect(bound.result).toEqual([]);
        expectLedger(bound.context, 0n, 5n);

        const compound =
            await circuits.ledger_update_result_is_unit_compound(ctx);
        expect(compound.result).toEqual([]);
        expectLedger(compound.context, 1n);

        const removed =
            await circuits.ledger_update_result_is_unit_removed(ctx);
        expect(removed.result).toEqual([]);
        expectLedger(removed.context, 0n);

        const inTuple =
            await circuits.ledger_update_result_is_unit_in_tuple(ctx);
        expect(inTuple.result).toEqual([[], 1n]);
        expectLedger(inTuple.context, 1n);

        const taken =
            await circuits.ledger_update_result_is_unit_in_conditional(
                ctx,
                true,
            );
        expect(taken.result).toEqual([]);
        expectLedger(taken.context, 1n);

        const notTaken =
            await circuits.ledger_update_result_is_unit_in_conditional(
                ctx,
                false,
            );
        expect(notTaken.result).toEqual([]);
        expectLedger(notTaken.context, 0n);

        const ifTaken =
            await circuits.ledger_update_result_is_unit_in_if_statement(
                ctx,
                true,
            );
        expect(ifTaken.result).toEqual([]);
        expectLedger(ifTaken.context, 1n);

        const ifNotTaken =
            await circuits.ledger_update_result_is_unit_in_if_statement(
                ctx,
                false,
            );
        expect(ifNotTaken.result).toEqual([]);
        expectLedger(ifNotTaken.context, 0n);

        const inComma =
            await circuits.ledger_update_result_is_unit_in_comma(ctx);
        expect(inComma.result).toEqual([[], 1n]);
        expectLedger(inComma.context, 2n);

        const inLambda =
            await circuits.ledger_update_result_is_unit_in_lambda(ctx);
        expect(inLambda.result).toEqual([[], []]);
        expectLedger(inLambda.context, 3n);

        const statement =
            await circuits.ledger_update_result_is_unit_statement(ctx);
        expect(statement.result).toEqual([]);
        expectLedger(statement.context, 1n);
    },
);
