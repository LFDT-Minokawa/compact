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

import { readFile } from 'node:fs/promises';
import {
    ContractOperation,
    createCircuitContext,
    createConstructorContext,
    crossContractCall,
    encodeContractAddress,
} from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const generated = await import('./.build/contract/index.js');
        const contract = new Contract({});
        const entry = 'ab'.repeat(32);
        const peer = 'cd'.repeat(32);
        const init = () => createConstructorContext(undefined, '0'.repeat(64));
        const entryState = await contract.initialState(init(), 11n, {
            bytes: encodeContractAddress(peer),
        });
        const peerState = await contract.initialState(init(), 22n, {
            bytes: encodeContractAddress(entry),
        });

        for (const circuit of ['readPeer', 'readValue']) {
            const operation = new ContractOperation();
            operation.verifierKey = await readFile(
                new URL(`./.build/keys/${circuit}.verifier`, import.meta.url),
            );
            peerState.currentContractState.setOperation(circuit, operation);
        }

        const makeContext = (circuitId: string) =>
            createCircuitContext({
                circuitId,
                contractAddress: entry.toUpperCase(),
                coinPublicKeyOrZswapState:
                    entryState.currentZswapLocalState.coinPublicKey,
                contractState: entryState.currentContractState,
                privateState: undefined,
                parentBlockHash: '0'.repeat(64),
                crossContract: {
                    stateProvider: {
                        getContractState: async (_block, address) =>
                            address === peer
                                ? peerState.currentContractState
                                : undefined,
                    },
                    moduleProvider: {
                        resolve: (address) =>
                            address === peer
                                ? async () => generated
                                : undefined,
                    },
                },
            });

        const read = await contract.circuits.readPeer(makeContext('readPeer'));
        expect(read.result).toBe(22n);
        expect(read.context.callContext.contractAddress).toBe(entry);
        expect(
            generated.ledger(read.context.queryContexts[entry].state).value,
        ).toBe(11n);

        // Generated code decodes the callee from ledger bytes, so it is always
        // lowercase. The runtime call is made directly to pass another spelling.
        const direct = await crossContractCall({
            context: makeContext('readPeer'),
            interfaceName: 'Reader',
            declaration: {
                readValue: { argumentTypes: [], resultType: { tag: 'Field' } },
                readPeer: { argumentTypes: [], resultType: { tag: 'Field' } },
            },
            calleeCircuitId: 'readValue',
            calleeAddress: peer.toUpperCase(),
            partialProofData: {
                input: { value: [], alignment: [] },
                publicTranscript: [],
                privateTranscriptOutputs: [],
            },
            args: [],
        });
        expect(direct).toBe(22n);

        const callback = makeContext('readBack');
        expect(callback.activeContracts).toEqual(new Set([entry]));
        await expect(contract.circuits.readBack(callback)).rejects.toThrow(
            `Contract re-entrancy detected: '${entry}' is already executing`,
        );
    },
);
