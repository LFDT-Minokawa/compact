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

import { readFile, stat } from 'node:fs/promises';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const inside = await contract.circuits.guarded_downcast(ctx, 255n);
        expect(inside.result).toBe(255n);
        const outside = await contract.circuits.guarded_downcast(
            inside.context,
            256n,
        );
        expect(outside.result).toBe(0n);

        const build = new URL('./.build/', import.meta.url);
        const info = JSON.parse(
            await readFile(
                new URL('compiler/contract-info.json', build),
                'utf8',
            ),
        );
        expect(info.circuits).toContainEqual(
            expect.objectContaining({
                name: 'guarded_downcast',
                pure: false,
                proof: true,
            }),
        );
        const binary = await stat(
            new URL('zkir/guarded_downcast.bzkir', build),
        );
        expect(binary.size).toBeGreaterThan(0);

        // #226: JavaScript can return zero even when ZKIR rejects the fallback input.
        const { instructions } = JSON.parse(
            await readFile(
                new URL('zkir/guarded_downcast.zkir', build),
                'utf8',
            ),
        );
        expect(instructions).toContainEqual(
            expect.objectContaining({ op: 'less_than', bits: 32 }),
        );
        expect(instructions).toContainEqual(
            expect.objectContaining({ op: 'cond_select' }),
        );
        expect(instructions).not.toContainEqual(
            expect.objectContaining({ op: 'constrain_bits', bits: 8 }),
        );
    },
);
