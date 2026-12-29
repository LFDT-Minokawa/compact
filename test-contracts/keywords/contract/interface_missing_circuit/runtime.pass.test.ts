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
    ModuleResolutionError,
    createConstructorContext,
    encodeContractAddress,
} from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';
import { createCrossContractContext } from '@test/contract';

// The contract calls a second deployment of itself through `CounterView`,
// which declares a circuit `reset` that the contract does not implement.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const generated = await import('./.build/contract/index.js');
        const contract = new Contract({});
        const address = 'cd'.repeat(32);
        const peer = { bytes: encodeContractAddress(address) };
        const init = () => createConstructorContext(undefined, '0'.repeat(64));
        const caller = await contract.initialState(init());
        const callee = await contract.initialState(init());
        const ctx = await createCrossContractContext(
            import.meta.url,
            generated,
            'contract_interface_missing_circuit',
            caller,
            { [address]: callee.currentContractState },
        );

        const error = await contract.circuits
            .contract_interface_missing_circuit(ctx, peer)
            .then(
                () => undefined,
                (e: unknown) => e,
            );
        if (!ModuleResolutionError.is(error)) {
            throw new Error(
                `expected a ModuleResolutionError, got ${String(error)}`,
            );
        }
        expect(error.failure).toMatchObject({
            kind: 'NonconformantImplementation',
            circuitId: 'reset',
            check: 'Existence',
        });
        expect(error.message).toContain(
            [
                "circuit 'reset' is missing.",
                '',
                '  declared:     reset(): []',
                "  implemented:  no circuit named 'reset' (the module provides: up, contract_interface_missing_circuit)",
            ].join('\n'),
        );
    },
);
