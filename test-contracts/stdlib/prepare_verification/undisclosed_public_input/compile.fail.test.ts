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

export default defineCompileTest(import.meta.url, {
    compilerArgs: ['--feature-ledger-10'],
    expectedError:
        /line 20 char 21:\s+potential witness-value disclosure must be declared but is not:[\s\S]*the value of parameter x of exported circuit\s+prepare_verification_undisclosed_public_input[\s\S]*prepareVerification might disclose the witness value[\s\S]*the public inputs of prepareVerification/,
});
