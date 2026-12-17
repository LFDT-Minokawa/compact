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

import { defineCompileTest } from '@test/compact-test';
import { calculator } from '@test/contract';

export default defineCompileTest(import.meta.url, {
    compilerArgs: ['--vscode', '--skip-zk'],
    precompile: { Calculator: calculator },
    expectedError: ({ stdout, stderr }) =>
        stdout === '' &&
        stderr ===
            'Exception: contract_undisclosed_circuit_parameter.compact line 19 char 14: potential witness-value disclosure must be declared but is not: ' +
                'witness value potentially disclosed: ' +
                'the value of parameter calc of exported circuit contract_undisclosed_circuit_parameter at line 18 char 55; ' +
                'nature of the disclosure: contract call contract reference might disclose the witness value\n',
});
