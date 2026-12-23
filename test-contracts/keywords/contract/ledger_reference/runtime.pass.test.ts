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
    createConstructorContext,
    encodeContractAddress,
} from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';
import { createCrossContractContext } from '@test/contract';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const generated = await import('./.build/contract/index.js');
        const contract = new Contract({});
        const address = 'cd'.repeat(32);
        const peer = { bytes: encodeContractAddress(address) };
        const init = () => createConstructorContext(undefined, '0'.repeat(64));
        const caller = await contract.initialState(init(), peer);
        const callee = await contract.initialState(init(), peer);
        const ctx = await createCrossContractContext(
            import.meta.url,
            generated,
            'contract_ledger_reference',
            caller,
            { [address]: callee.currentContractState },
        );

        const { result, context } =
            await contract.circuits.contract_ledger_reference(ctx, 7n);
        expect(result).toBe(49n);
        expect(
            generated.ledger(context.queryContexts[address].state).last,
        ).toBe(7n);
    },
);
