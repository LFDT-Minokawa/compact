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

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, expectTypeOf } from 'vitest';

import type {
    Contract,
    ImpureCircuits,
    PureCircuits,
} from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

expectTypeOf<keyof PureCircuits>().toEqualTypeOf<never>();
expectTypeOf<keyof ImpureCircuits<unknown>>().toEqualTypeOf<never>();

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract, pureCircuits) => {
        const build = new URL('./.build/', import.meta.url);
        const info = JSON.parse(
            await readFile(
                new URL('compiler/contract-info.json', build),
                'utf8',
            ),
        );
        expect(info.circuits).toEqual([]);
        expect(existsSync(new URL('zkir/', build))).toBe(false);

        const { contract } = await createTestContract(Contract);
        expect(Object.keys(contract.circuits)).toEqual([]);
        expect(Object.keys(contract.impureCircuits)).toEqual([]);
        expect(Object.keys(pureCircuits)).toEqual([]);
    },
);
