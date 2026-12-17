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
import { counter } from '@test/contract';

export default defineCompileTest(import.meta.url, {
    compilerArgs: ['--skip-zk'],
    precompile: { AB: counter },
    expectedError: ({ stdout, stderr }) =>
        stdout === '' &&
        stderr ===
            'Exception: contract_declaration_in_constructor.compact line 17 char 3:\n  parse error: found keyword "contract" looking for a statement or "}"\n',
});
