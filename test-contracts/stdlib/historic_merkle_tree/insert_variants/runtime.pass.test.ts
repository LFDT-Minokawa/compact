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

import type { MerkleTreePath } from '@midnightntwrk/compact-runtime-v1';

// The leaf index a path leads to: a step that does not go left is a 1 bit,
// least significant first.
function leafIndex(path: MerkleTreePath<bigint> | undefined): bigint | undefined {
    return path?.path.reduce(
        (index, { goes_left }, level) =>
            goes_left ? index : index | (1n << BigInt(level)),
        0n,
    );
}

function pad(text: string): Uint8Array {
    const bytes = new Uint8Array(32);
    bytes.set(new TextEncoder().encode(text));
    return bytes;
}

// A hash leaf is stored as the hash degraded to a field, so it shows up as the
// sibling of the field leaf next to it. The harness only passes Contract, so the
// generated ledger reader is imported here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { degradeToTransient } = await import(
            '@midnightntwrk/compact-runtime-v1'
        );
        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        const read = (context: typeof ctx) =>
            ledger(context.callContext.currentQueryContext.state).tree;

        // insertHash on a tree whose next free leaf is 2 writes "first" there,
        // not at index 0, and the root from before it is still accepted.
        let context = (await c.insert_index(ctx, 100n, 1n)).context;
        const before = read(context).pathForLeaf(1n, 100n);
        context = (await c.insert_hash(context, pad('first'))).context;
        expect((await c.check_path(context, before)).result).toBe(true);
        context = (await c.insert_index(context, 150n, 3n)).context;
        const path150 = read(context).findPathForLeaf(150n);
        expect(leafIndex(path150)).toEqual(3n);
        expect(path150?.path[0].sibling.field).toEqual(
            degradeToTransient(pad('first')),
        );
        expect(read(context).findPathForLeaf(100n)?.path[0].sibling.field).toEqual(
            0n,
        );

        // insertIndex skips ahead to index 7 while index 4 is the next free
        // leaf, and insertHashIndex then goes back to index 6.
        context = (await c.insert_index(context, 200n, 7n)).context;
        context = (await c.insert_hash_index(context, pad('second'), 6n))
            .context;
        const path200 = read(context).findPathForLeaf(200n);
        expect(leafIndex(path200)).toEqual(7n);
        expect(path200?.path[0].sibling.field).toEqual(
            degradeToTransient(pad('second')),
        );

        // insertIndexDefault replaces 300 at index 12 with the default value.
        context = (await c.insert_index(context, 300n, 12n)).context;
        context = (await c.insert_index_default(context, 12n)).context;
        expect(read(context).findPathForLeaf(300n)).toBeUndefined();
        expect(leafIndex(read(context).findPathForLeaf(0n))).toEqual(12n);
    },
);
