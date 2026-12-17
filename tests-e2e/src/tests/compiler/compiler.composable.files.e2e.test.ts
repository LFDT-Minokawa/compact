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

import { readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { type ContractInfo, createTempFolder } from '@';
import { calculator, calculatorFlags, calculatorInterface, compileSource, counter, counterInterface } from './composable';

function metadata(dir: string, name: string) {
    return join(dir, name, 'compiler', 'contract-info.json');
}

function readInfo(path: string) {
    return JSON.parse(readFileSync(path, 'utf8')) as ContractInfo;
}

describe('[Composable contracts] Compiler files', () => {
    const caller = calculatorInterface + '\nexport circuit zero(): [] {}';

    test.each(['extra property', 'renamed argument'] as const)(
        'compiles the caller after changing Calculator metadata (%s)',
        async (change) => {
            const dir = createTempFolder();
            await compileSource(dir, 'Calculator', calculator, calculatorFlags);
            const path = metadata(dir, 'Calculator');
            const info = readInfo(path);
            const circuit = info.circuits[0];
            if (change === 'extra property') {
                Object.assign(circuit, { counter: 'value' });
            } else {
                circuit.arguments[0].name = 'MALFORMED';
            }
            writeFileSync(path, JSON.stringify(info));

            await compileSource(dir, 'Main-interface', caller, calculatorFlags, 'Main');
        },
    );

    test('compiles the caller after the dependency source timestamps change', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'Calculator', calculator, calculatorFlags);
        utimesSync(join(dir, 'Calculator.compact'), new Date(), new Date(Date.now() - 10_000));

        await compileSource(dir, 'Main-interface', caller, calculatorFlags, 'Main');
    });

    const a = counterInterface('A');
    const b = counterInterface('B');
    const c = 'contract C { circuit zero(): []; }';
    const viaA = a + '\nexport circuit zero(): [] {}';
    const siblings = a + '\n' + b;
    const transitive = c + '\n' + b;
    const privateCounter = counter.replace('export ledger', 'ledger');

    test('compiles a caller beside both implementations', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'A', privateCounter);
        await compileSource(dir, 'B', privateCounter);
        await compileSource(dir, 'Main-A-and-B', siblings);
    });

    test('compiles a caller beside a transitive dependency', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'A', privateCounter);
        await compileSource(dir, 'B', privateCounter);
        await compileSource(dir, 'C', viaA);
        await compileSource(dir, 'Main-B-and-C-on-A', transitive);
    });

    test('compiles a caller after the output of a transitive dependency is removed', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'B', privateCounter);
        await compileSource(dir, 'A', privateCounter);
        await compileSource(dir, 'C', viaA);
        rmSync(join(dir, 'A'), { recursive: true });
        await compileSource(dir, 'Main-B-and-C-on-A', transitive);
    });

    test('replaces the dependency output when the caller is compiled into the same directory', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'B', privateCounter);
        await compileSource(dir, 'A', privateCounter);
        const path = metadata(dir, 'A');
        expect(readInfo(path).circuits.map((circuit) => circuit.name)).toContain('up');

        await compileSource(dir, 'Main-A-and-B', siblings, [], 'A');
        expect(readInfo(path).circuits).toEqual([]);
    });

    // Each row lists the compilation order. Every node gets its own source,
    // generated module and metadata alongside all earlier outputs.
    test.each<{ layout: string; nodes: Record<string, string[]> }>([
        { layout: 'linear', nodes: { A: [], B: ['A'], C: ['B'], D: ['C'], E: ['D'] } },
        { layout: 'disjoint leaves', nodes: { A: [], B: ['A'], C: [], D: ['C'], E: ['D', 'B'] } },
        { layout: 'shared leaves', nodes: { A: [], C: [], B: ['A', 'C'], D: ['A', 'C'], E: ['B', 'D'] } },
    ])('compiles separate modules for a graph with $layout', async ({ nodes }) => {
        const dir = createTempFolder();
        for (const [name, dependencies] of Object.entries(nodes)) {
            const source = [...dependencies.map(counterInterface), counter].join('\n');
            await compileSource(dir, name, source);
        }
    });
});
