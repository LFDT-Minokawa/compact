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
import { Arguments, compile, type ContractInfo, createTempFolder, expectCompilerResult, expectFiles } from '@';

// Only the CLI tests need to modify another compilation's files on disk.
async function compileSource(dir: string, name: string, source: string, flags = [Arguments.SKIP_ZK], output = name) {
    const file = join(dir, name + '.compact');
    writeFileSync(file, source);
    const result = await compile([...flags, file, join(dir, output)]);
    expectCompilerResult(result).toBeSuccess('', '');
    expectFiles(result).thatGeneratedJSCodeIsValid();
}

function metadata(dir: string, name: string) {
    return join(dir, name, 'compiler', 'contract-info.json');
}

function readInfo(path: string) {
    return JSON.parse(readFileSync(path, 'utf8')) as ContractInfo;
}

describe('[Composable contracts] Compiler files', () => {
    const calculator = 'export circuit get_square(x: Field): Field { return x * x; }';
    const caller = `
        contract Calculator { circuit get_square(x: Field): Field; }
        export circuit zero(): [] {}
    `;
    const flags = [Arguments.VSCODE, Arguments.SKIP_ZK];

    test.each(['extra property', 'renamed argument'] as const)(
        'compiles the caller after changing Calculator metadata (%s)',
        async (change) => {
            const dir = createTempFolder();
            await compileSource(dir, 'Calculator', calculator, flags);
            const path = metadata(dir, 'Calculator');
            const info = readInfo(path);
            const circuit = info.circuits[0];
            if (change === 'extra property') {
                Object.assign(circuit, { counter: 'value' });
            } else {
                circuit.arguments[0].name = 'MALFORMED';
            }
            writeFileSync(path, JSON.stringify(info));

            await compileSource(dir, 'Main', caller, flags);
        },
    );

    test('compiles the caller after the dependency source timestamps change', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'Calculator', calculator, flags);
        utimesSync(join(dir, 'Calculator.compact'), new Date(), new Date(Date.now() - 10_000));

        await compileSource(dir, 'Main', caller, flags);
    });

    const counter = 'export circuit up(x: Uint<16>): [] {}';

    test('compiles a caller after the output of a transitive dependency is removed', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'B', counter);
        await compileSource(dir, 'A', counter);
        await compileSource(
            dir,
            'C',
            `
                contract A { circuit up(x: Uint<16>): []; }
                export circuit zero(): [] {}
            `,
        );
        rmSync(join(dir, 'A'), { recursive: true });

        await compileSource(
            dir,
            'Main',
            `
                contract C { circuit zero(): []; }
                contract B { circuit up(x: Uint<16>): []; }
            `,
        );
    });

    test('replaces the dependency output when the caller is compiled into the same directory', async () => {
        const dir = createTempFolder();
        await compileSource(dir, 'B', counter);
        await compileSource(dir, 'A', counter);
        const path = metadata(dir, 'A');
        expect(readInfo(path).circuits.map((circuit) => circuit.name)).toEqual(['up']);

        await compileSource(
            dir,
            'Main',
            `
                contract A { circuit up(x: Uint<16>): []; }
                contract B { circuit up(x: Uint<16>): []; }
            `,
            [],
            'A',
        );
        expect(readInfo(path).circuits).toEqual([]);
    });
});
