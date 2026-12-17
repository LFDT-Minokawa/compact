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

import {
    CompactError,
    ecMulGenerator,
    MAX_FIELD,
    type JubjubPoint,
} from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        // Jubjub currently checks coordinate ranges only, so off-curve points pass.
        const offCurve = { x: 1n, y: 1n };
        for (const point of [ecMulGenerator(1n), offCurve]) {
            const { contract, ctx } = await createTestContract(Contract, {
                readValue: ({ privateState }) => [privateState, point],
            });
            expect((await contract.circuits.fromWitness(ctx)).result).toEqual(
                point,
            );
            expect(
                (await contract.circuits.fromArgument(ctx, point)).result,
            ).toEqual(point);
        }

        const malformed = {
            x: 'not-a-bigint',
            y: 0n,
        } as unknown as JubjubPoint;
        const outOfRange = { x: MAX_FIELD + 1n, y: 1n };

        for (const point of [malformed, outOfRange]) {
            const { contract, ctx } = await createTestContract(Contract, {
                readValue: ({ privateState }) => [privateState, point],
            });
            const argumentCall = contract.circuits.fromArgument(ctx, point);
            await expect(argumentCall).rejects.toThrow(CompactError);
            await expect(argumentCall).rejects.toThrow(
                'type error: fromArgument argument 1',
            );

            const witnessCall = contract.circuits.fromWitness(ctx);
            await expect(witnessCall).rejects.toThrow(CompactError);
            await expect(witnessCall).rejects.toThrow(
                'type error: readValue return value',
            );
        }
    },
);
