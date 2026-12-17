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

import { readFile } from 'node:fs/promises';
import {
    type ConstructorResult,
    ContractOperation,
    type ContractState,
    createCircuitContext,
    type Module,
} from '@midnightntwrk/compact-runtime-v1';

// The same implementation can be compiled under different contract names.
export const counter = new URL('./contracts/counter.compact', import.meta.url);
export const calculator = new URL(
    './contracts/calculator.compact',
    import.meta.url,
);

// Each address runs a separate instance of this fixture's generated module.
export async function createCrossContractContext(
    metaUrl: string,
    generated: Module,
    circuitId: string,
    caller: ConstructorResult,
    peers: Record<string, ContractState>,
) {
    for (const name of Object.keys(generated.expectedVk)) {
        const operation = new ContractOperation();
        operation.verifierKey = await readFile(
            new URL(`./.build/keys/${name}.verifier`, metaUrl),
        );
        for (const state of Object.values(peers)) {
            state.setOperation(name, operation);
        }
    }

    return createCircuitContext({
        circuitId,
        contractAddress: 'ab'.repeat(32),
        contractState: caller.currentContractState,
        coinPublicKeyOrZswapState: caller.currentZswapLocalState.coinPublicKey,
        privateState: caller.currentPrivateState,
        parentBlockHash: '0'.repeat(64),
        crossContract: {
            stateProvider: {
                getContractState: async (_block, address) => peers[address],
            },
            moduleProvider: {
                resolve: (address) =>
                    Object.hasOwn(peers, address)
                        ? async () => generated
                        : undefined,
            },
        },
    });
}
