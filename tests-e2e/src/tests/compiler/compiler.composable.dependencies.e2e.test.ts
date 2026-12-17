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

import { copyFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'vitest';
import {
    buildPathTo,
    type Compilation,
    compileQueue,
    compileWithContractName,
    compileWithContractPath,
    contractInfoFiles,
    createTempFolder,
    expectCompilerResult,
    expectFiles,
    tsFiles,
    withContractPath,
} from '@';

// Exercise the CLI with previously compiled implementations alongside the caller.
// The standalone fixtures compile the same sources in isolation with key generation.
function fixtureDir(fixture: string) {
    return buildPathTo(`keywords/${fixture}`, 'test-contracts');
}

async function compileCaller(fixture: string, dependencies: Record<string, string>) {
    const dir = createTempFolder();
    const caller = path.join(fixtureDir(fixture), 'main.compact');
    copyFileSync(caller, path.join(dir, 'main.compact'));

    for (const [name, source] of Object.entries(dependencies)) {
        copyFileSync(buildPathTo(`composable/dependencies/${source}.compact`), path.join(dir, `${name}.compact`));
    }
    await compileQueue(dir, Object.keys(dependencies));
    return withContractPath(await compileWithContractName('main', dir), caller);
}

function expectRejection(result: Compilation, fixture: string) {
    // Execa strips the final newline from each output stream.
    const diagnostic = readFileSync(path.join(fixtureDir(fixture), 'expected.stderr'), 'utf8').replace(/\n$/, '');
    expectCompilerResult(result).toBeFailure(diagnostic, '');
    expectFiles(result).thatNoFilesAreGenerated();
}

describe('[Composable contracts] Precompiled dependencies', () => {
    test.each([
        ['constructor/cannot_call_contract_from_vector_element', 'A'],
        ['contract/type_as_value', 'A'],
        ['circuit/missing_return_type_before_contract', 'AB'],
        ['contract/declaration_in_constructor', 'AB'],
        ['contract/duplicate_binding', 'AB'],
        ['contract/export_in_declaration', 'A'],
        ['contract/unexported_module_type', 'A'],
        ['contract/undeclared_type', 'A'],
    ])('rejects %s with %s available', async (fixture, name) => {
        const result = await compileCaller(fixture, { [name]: 'counter' });
        expectRejection(result, fixture);
    });

    test.each<{ fixture: string; dependencies: Record<string, string> }>([
        { fixture: 'contract/witness_return_declaration', dependencies: { A: 'counter' } },
        { fixture: 'contract/empty_interface', dependencies: { A: 'empty' } },
        { fixture: 'contract/partial_interface_declaration', dependencies: { A: 'counter-with-middle', B: 'counter' } },
        { fixture: 'contract/witness_parameter_declaration', dependencies: { A: 'counter' } },
    ])('emits only the module and metadata for $fixture', async ({ fixture, dependencies }) => {
        const result = await compileCaller(fixture, dependencies);
        expectCompilerResult(result).toBeSuccess('', '');
        expectFiles(result).thatFilesAreGenerated(tsFiles, [], [], contractInfoFiles);
    });

    test.each<[string, string, 'pass' | 'fail']>([
        ['circuit_parameter', 'Main-circuit-parameter', 'pass'],
        ['undisclosed_circuit_parameter', 'Main-export-circuit-parameter', 'fail'],
        ['construct_from_address', 'Main-constructor-contract-create', 'fail'],
        ['missing_circuit', 'Main-missing-circuit', 'fail'],
        ['ledger_reference', 'Main-ledger-reference', 'pass'],
        ['circuit_return', 'Main-circuit-return-contract', 'pass'],
        ['exported_circuit_return_without_constructor', 'Main-export-circuit-return-contract', 'pass'],
    ])('checks %s with Calculator available', async (name, source, outcome) => {
        const dir = createTempFolder();
        const calculator = path.join(dir, 'Calculator.compact');
        const fixture = `contract/${name}`;
        const caller = path.join(fixtureDir(fixture), `${source}.compact`);
        const local = path.join(dir, `${source}.compact`);
        copyFileSync(buildPathTo('composable/direct/Calculator.compact'), calculator);
        copyFileSync(caller, local);
        expectCompilerResult(await compileWithContractPath(calculator, 'Calculator', dir)).toCompileWithoutErrors();

        const result = withContractPath(await compileWithContractPath(local, 'Main', dir), caller);
        if (outcome === 'fail') {
            expectRejection(result, fixture);
        } else {
            expectCompilerResult(result).toBeSuccess('', '');
            expectFiles(result).thatGeneratedJSCodeIsValid();
        }
    });
});
