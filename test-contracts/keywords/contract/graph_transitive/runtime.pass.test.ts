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
        const init = () => createConstructorContext(undefined, '0'.repeat(64));
        const ref = (address: string) => ({
            bytes: encodeContractAddress(address),
        });
        const A = 'aa'.repeat(32);
        const B = 'bb'.repeat(32);
        const C = 'cc'.repeat(32);

        const unused = { bytes: new Uint8Array(32) };

        // The caller knows B and C. Only C needs the address of A.
        const caller = await contract.initialState(init(), unused);
        const stateA = await contract.initialState(init(), unused);
        const stateB = await contract.initialState(init(), unused);
        const stateC = await contract.initialState(init(), ref(A));
        const ctx = await createCrossContractContext(
            import.meta.url,
            generated,
            'contract_graph_transitive',
            caller,
            {
                [A]: stateA.currentContractState,
                [B]: stateB.currentContractState,
                [C]: stateC.currentContractState,
            },
        );
        const { context } = await contract.circuits.contract_graph_transitive(
            ctx,
            ref(B),
            ref(C),
        );

        // A nested call completes before its parent.
        expect(
            context.callProofDataTrace.map((call) => call.contractAddress),
        ).toEqual([B, A, C, ctx.callContext.contractAddress]);
        expect(generated.ledger(context.queryContexts[B].state).count).toBe(0n);
        expect(generated.ledger(context.queryContexts[C].state).count).toBe(1n);
        expect(generated.ledger(context.queryContexts[A].state).count).toBe(3n);
    },
);
