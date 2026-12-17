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

import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        // The keys differ only in the last byte of their address.
        const first = { bytes: new Uint8Array(32).fill(1) };
        const second = { bytes: first.bytes.slice() };
        second.bytes[31] = 2;
        const peer = { bytes: new Uint8Array(32).fill(3) };

        const write = await contract.circuits.map_contract_key_and_value(
            ctx,
            first,
            peer,
        );
        const { context } = await contract.circuits.map_contract_key_and_value(
            write.context,
            second,
            first,
        );
        const { peers } = ledger(context.callContext.currentQueryContext.state);
        expect(peers.size()).toBe(2n);
        expect(peers.member(peer)).toBe(false);
        expect(peers.lookup(second)).toEqual(first);

        const sameKey = { bytes: first.bytes.slice() };
        const read = await contract.circuits.lookup(context, sameKey);
        expect(read.result).toEqual(peer);
    },
);
