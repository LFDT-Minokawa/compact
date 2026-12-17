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

import { readdir } from 'node:fs/promises';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract } = await createTestContract(Contract);
        expect(Object.keys(contract.circuits)).toEqual([]);

        // Unused declarations should emit only the module and its metadata.
        const files = await readdir(new URL('./.build/', import.meta.url), {
            recursive: true,
        });
        expect(files.sort()).toEqual([
            'compiler',
            'compiler/contract-info.json',
            'compiler/contract-manifest.json',
            'contract',
            'contract/index.d.ts',
            'contract/index.js',
            'contract/index.js.map',
        ]);
    },
);
