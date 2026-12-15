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
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

type Instruction = {
    op: string;
    alignment?: { value: { length: number } }[];
    inputs?: unknown[];
};

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const zkir = JSON.parse(
            await readFile(
                new URL(
                    './.build/zkir/persistent_hash_single_member_enum_field.zkir',
                    import.meta.url,
                ),
                'utf8',
            ),
        ) as { version: { major: number }; instructions: Instruction[] };
        expect(zkir.version.major).toBe(3);
        // The one-member enum takes one byte and the Uint<64> eight.
        const hash = zkir.instructions.find(
            ({ op }) => op === 'persistent_hash',
        );
        expect(hash?.alignment?.map(({ value }) => value.length)).toEqual([
            1, 8,
        ]);
        expect(hash?.inputs).toHaveLength(2);

        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const { result, context } =
            await contract.circuits.persistent_hash_single_member_enum_field(
                ctx,
                5n,
            );
        expect(result).toEqual({ kind: 0, amount: 5n });
        const state = ledger(context.callContext.currentQueryContext.state);
        expect(state.value).toEqual({ kind: 0, amount: 5n });

        // SHA-256 of 00 (the enum) followed by 5 as eight little-endian bytes.
        expect(Buffer.from(state.digest).toString('hex')).toBe(
            'c8c1a455ccb58b7dfbf235fe155c10cee23e39c630f2f8a067ad7915822bbd22',
        );
    },
);
