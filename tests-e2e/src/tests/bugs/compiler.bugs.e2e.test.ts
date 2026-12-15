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

import { describe, expect, test } from 'vitest';
import { Project } from 'ts-morph';
import {
    Arguments,
    AssertContract,
    buildPathTo,
    compile,
    compilerDefaultOutput,
    createTempFolder,
    ExitCodes,
    expectCompilerResult,
    expectFiles,
    getFileContent,
} from '@';

describe('[Bugs] Compiler', () => {
    const CONTRACTS_ROOT = buildPathTo('bugs/');

    test.each([
        {
            testcase:
                '[PM-12371] should compile and not throw internal error on indirect call to a circuit that consists of an indirect chain of access to a ledger field triggers',
            file: 'pm-12371.compact',
            output: {
                stderr: 'Compiling 2 circuits:',
                stdout: compilerDefaultOutput(),
                exitCode: ExitCodes.Success,
            },
        },
        {
            testcase: '[PM-15405] should compile and not throw internal error on broken contract',
            file: 'pm-15405.compact',
            output: {
                stderr: /Exception: pm-15405.compact line 770 char 25: mismatch between actual number 1 and declared number 2 of ADT parameters for Map/,
                stdout: compilerDefaultOutput(),
                exitCode: ExitCodes.Failure,
            },
        },
        {
            testcase: '[PM-19205] should properly compile transientCommit without disclose',
            file: 'pm-19205.compact',
            output: {
                stderr: 'Compiling 1 circuits:',
                stdout: compilerDefaultOutput(),
                exitCode: ExitCodes.Success,
            },
        },
        {
            testcase: '[PM-19287] should now properly compile instead of throwing an internal error',
            file: 'pm-19287.compact',
            output: {
                stderr: 'Compiling 11 circuits:',
                stdout: '',
                exitCode: ExitCodes.Success,
            },
        },
    ])(`$testcase`, async ({ file, output }) => {
        const filePath = CONTRACTS_ROOT + file;
        const outputDir = createTempFolder();
        const result = await compile([Arguments.VSCODE, filePath, outputDir]);
        expectCompilerResult(result).toReturn(output.stderr, output.stdout, output.exitCode);
    });

    test(`[PM-9232] ledger camel case variables should be untouched in generated js`, async () => {
        const outputDir = createTempFolder();

        const result = await compile([Arguments.SKIP_ZK, CONTRACTS_ROOT + 'pm-9232.compact', outputDir]);
        expectCompilerResult(result).toBeSuccess('', compilerDefaultOutput());
        expectFiles(result).thatGeneratedJSCodeIsValid();

        const contractIndexCjs = getFileContent(outputDir + '/contract/index.js');
        const contractIndexDCts = getFileContent(outputDir + '/contract/index.d.ts');

        // ledger variables
        ['foo_Bar', 'fOO_bAr', 'fooBar', 'fOOBAR', 'foo_bAr'].forEach((value) => {
            expect(contractIndexCjs).toContain(value);
            expect(contractIndexDCts).toContain(value);
        });

        // exported circuits
        ['iNCREment'].forEach((value) => {
            expect(contractIndexCjs).toContain(value);
            expect(contractIndexDCts).toContain(value);
        });
    });

    test(`[PM-16150] export naming with module, should follow same pattern as camel casing`, async () => {
        const outputDir = createTempFolder();
        const contractDir = CONTRACTS_ROOT + 'pm-16150/';

        const result = await compile([Arguments.SKIP_ZK, contractDir + 'pm-16150.compact', outputDir]);
        expectCompilerResult(result).toBeSuccess('', compilerDefaultOutput());
        expectFiles(result).thatGeneratedJSCodeIsValid();

        const project = new Project();
        const file = project.addSourceFileAtPath(contractDir + 'index.ts');

        // parse AST types from ts
        const tsEnum = file.getEnumOrThrow('AccessControl_Role');
        const memberNames = tsEnum.getMembers().map((m) => m.getName());

        // enum check
        ['Admin', 'Lp', 'Trader', 'None'].forEach((name) => {
            expect(memberNames).toContain(name);
        });

        const ledgerType = file.getTypeAliasOrThrow('Ledger');
        const ledgerMembers = ledgerType
            .getType()
            .getProperties()
            .map((m) => m.getName());

        // ledger names
        ['AccessControl_roleCommits', 'AccessControl_hashUserRole'].forEach((name) => {
            expect(ledgerMembers).toContain(name);
        });
    });

    test(`[PM-16603] should generate proper export names in contract-info.json`, async () => {
        const outputDir = createTempFolder();
        const contractDir = CONTRACTS_ROOT + 'pm-16603/';

        const result = await compile([Arguments.SKIP_ZK, contractDir + 'pm-16603.compact', outputDir]);
        expectCompilerResult(result).toBeSuccess('', compilerDefaultOutput());

        const actualContract = new AssertContract().expect(outputDir);
        const actualContractInfo = actualContract.getContractInfoCircuits();

        const expectedContract = new AssertContract().expect(contractDir);
        const expectedContractInfo = expectedContract.getContractInfoCircuits();

        expect(actualContractInfo?.keys()).toEqual(expectedContractInfo?.keys());
    });
});
