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
        const { contract, ctx } = await createTestContract(Contract);

        const returned = await contract.circuits.emit_result_is_unit(ctx);
        expect(returned.result).toEqual([]);
        expect(returned.context.events.map((e) => e.eventType)).toEqual([
            'paused',
        ]);

        const inTuple =
            await contract.circuits.emit_result_is_unit_in_tuple(ctx);
        expect(inTuple.result).toEqual([[], 1n]);
        expect(inTuple.context.events.map((e) => e.eventType)).toEqual([
            'paused',
        ]);
    },
);
