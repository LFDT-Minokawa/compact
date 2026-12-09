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

import { CompactError } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const value = new Uint8Array([0, 1, 2, 3]);
        const { contract, ctx } = await createTestContract(Contract, {
            readValue: ({ privateState }) => [privateState, value],
        });
        expect((await contract.circuits.fromWitness(ctx)).result).toEqual(
            value,
        );

        const malformed = 0n as unknown as Uint8Array;

        const invalid = await createTestContract(Contract, {
            readValue: ({ privateState }) => [privateState, malformed],
        });
        const witnessCall = invalid.contract.circuits.fromWitness(invalid.ctx);
        await expect(witnessCall).rejects.toThrow(CompactError);
        await expect(witnessCall).rejects.toThrow(
            'type error: readValue return value',
        );
    },
);
