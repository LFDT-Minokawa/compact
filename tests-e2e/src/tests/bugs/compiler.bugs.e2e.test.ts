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

import { describe, test } from 'vitest';
import { Arguments, buildPathTo, compile, compilerDefaultOutput, createTempFolder, ExitCodes, expectCompilerResult } from '@';

describe('[Bugs] Compiler', () => {
    const CONTRACTS_ROOT = buildPathTo('bugs/');

    test.each([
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
});
