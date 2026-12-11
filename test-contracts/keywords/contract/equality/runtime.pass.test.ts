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

import { encodeContractAddress } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

// Each call makes a new object, so two calls with the same address give equal
// values held in different objects.
const peer = (hex: string) => ({ bytes: encodeContractAddress(hex) });
const A = 'ab'.repeat(32);
const B = 'cd'.repeat(32);

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    async (Contract, c) => {
        // Alone: the same object, another object with the same address, and a
        // different address.
        const a = peer(A);
        expect(c.peer_eq(a, a)).toBe(true);
        expect(c.peer_eq(a, peer(A))).toBe(true);
        expect(c.peer_ne(a, peer(A))).toBe(false);
        expect(c.peer_eq(a, peer(B))).toBe(false);
        expect(c.peer_ne(a, peer(B))).toBe(true);

        // In a struct, a tuple and a vector.
        expect(
            c.entry_eq(
                { peer: peer(A), weight: 1n },
                { peer: peer(A), weight: 1n },
            ),
        ).toBe(true);
        expect(
            c.entry_eq(
                { peer: peer(A), weight: 1n },
                { peer: peer(B), weight: 1n },
            ),
        ).toBe(false);
        expect(
            c.entry_eq(
                { peer: peer(A), weight: 1n },
                { peer: peer(A), weight: 2n },
            ),
        ).toBe(false);
        expect(c.tuple_eq([peer(A), 1n], [peer(A), 1n])).toBe(true);
        expect(c.tuple_eq([peer(A), 1n], [peer(B), 1n])).toBe(false);
        expect(c.vector_eq([peer(A), peer(B)], [peer(A), peer(B)])).toBe(true);
        expect(c.vector_eq([peer(A), peer(B)], [peer(A), peer(A)])).toBe(false);

        // A value read from the ledger is always a new object.
        const { contract, ctx } = await createTestContract(Contract);
        const stored = await contract.circuits.store(ctx, peer(A));
        expect(
            (await contract.circuits.stored_eq(stored.context, peer(A))).result,
        ).toBe(true);
        expect(
            (await contract.circuits.stored_eq(stored.context, peer(B))).result,
        ).toBe(false);
    },
);
