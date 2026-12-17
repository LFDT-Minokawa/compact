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

import { describe, test } from 'vitest';
import { contractInfoFiles, createTempFolder, expectFiles, tsFiles } from '@';
import { calculator, calculatorFlags, calculatorInterface, compileSource, counter, counterInterface } from './composable';

// A runtime driver would change the file list. Compile the declaration-only
// and private cases as written, with no extra exports or constructor.
describe('[Composable contracts] Generated files with --skip-zk', () => {
    const view = counterInterface('A');
    const empty = 'import CompactStandardLibrary;';
    const extended = counter + '\nexport circuit middle(i: Uint<16>): [] { c.increment(disclose(i)); }';

    test.each<{ name: string; source: string; implementations: Record<string, string> }>([
        { name: 'witness result', source: view + '\nwitness bob(): A;', implementations: { A: counter } },
        { name: 'empty interface', source: 'contract A { }', implementations: { A: empty } },
        { name: 'partial interface', source: view + '\n' + counterInterface('B'), implementations: { A: extended, B: counter } },
        { name: 'witness parameter', source: view + '\nwitness bob(a: A): Field;', implementations: { A: counter } },
    ])('$name emits only the module and metadata', async ({ source, implementations }) => {
        const dir = createTempFolder();
        for (const [name, implementation] of Object.entries(implementations)) {
            await compileSource(dir, name, implementation);
        }
        const result = await compileSource(dir, 'main', 'import CompactStandardLibrary;\n' + source);
        expectFiles(result).thatFilesAreGenerated(tsFiles, [], [], contractInfoFiles);
    });

    test.each([
        {
            name: 'Main-circuit-parameter',
            source: 'circuit calculate_square(calc: Calculator, i: Field): Field { return calc.get_square(disclose(i)); }',
            zkir: [],
        },
        {
            name: 'Main-ledger-reference',
            source: 'export ledger calc: Calculator; circuit calculate_square(i: Field): Field { return calc.get_square(i); }',
            zkir: [],
        },
        {
            name: 'Main-circuit-return-contract',
            source: 'export ledger calc: Calculator; circuit get_calc(): Calculator { return calc; }',
            zkir: [],
        },
        {
            name: 'Main-export-circuit-return-contract',
            source: 'ledger calc: Calculator; export circuit get_calc(): Calculator { return calc; }',
            zkir: ['zkir/get_calc.zkir'],
        },
    ])('$name emits ZKIR only for exported circuits', async ({ name, source, zkir }) => {
        const dir = createTempFolder();
        await compileSource(dir, 'Calculator', calculator, calculatorFlags);
        const result = await compileSource(dir, name, calculatorInterface + source, calculatorFlags, 'Main');
        expectFiles(result).thatFilesAreGenerated(tsFiles, zkir, [], contractInfoFiles);
    });
});
