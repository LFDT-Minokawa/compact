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

// Each exported name appears once, even when the export lists it twice.
const exported = [
    '$blah',
    '$boberto',
    '$arnold',
    '$$blah',
    '$$boberto',
    '$$arnold',
    'dornierblah',
    'dornierboberto',
    'dornierarnold',
    'betamariusz',
    'betadonna',
].sort();

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract, pureCircuits) => {
        const info = JSON.parse(
            await readFile(
                new URL(
                    './.build/compiler/contract-info.json',
                    import.meta.url,
                ),
                'utf8',
            ),
        );
        expect(
            info.circuits
                .map((circuit: { name: string }) => circuit.name)
                .sort(),
        ).toEqual(exported);

        // A circuit exported under several names can be called by each of them.
        expect(pureCircuits.$blah()).toEqual([]);
        expect(pureCircuits.$boberto()).toBe(1n);
        expect(pureCircuits.$arnold()).toEqual([1n]);
        expect(pureCircuits.$$blah()).toEqual([]);
        expect(pureCircuits.$$boberto()).toBe(1n);
        expect(pureCircuits.$$arnold()).toEqual([1n]);
        expect(pureCircuits.dornierboberto()).toBe(1n);

        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;
        expect((await c.$blah(ctx)).result).toEqual([]);
        expect((await c.$boberto(ctx)).result).toBe(1n);
        expect((await c.$arnold(ctx)).result).toEqual([1n]);
        expect((await c.$$blah(ctx)).result).toEqual([]);
        expect((await c.$$boberto(ctx)).result).toBe(1n);
        expect((await c.$$arnold(ctx)).result).toEqual([1n]);
        expect((await c.dornierblah(ctx)).result).toEqual([]);
        expect((await c.dornierboberto(ctx)).result).toBe(1n);
        expect((await c.dornierarnold(ctx)).result).toEqual([1n]);
        expect((await c.betamariusz(ctx)).result).toEqual([]);
        expect((await c.betadonna(ctx)).result).toEqual([]);
    },
);
