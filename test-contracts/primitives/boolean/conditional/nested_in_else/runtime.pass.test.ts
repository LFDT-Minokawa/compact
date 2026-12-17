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

import { expect } from 'vitest';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    async (Contract, pureCircuits) => {
        // Each branch of both conditionals is taken.
        expect(pureCircuits.conditional_nested_in_else(true, false, 5n)).toBe(
            2n,
        );
        expect(pureCircuits.conditional_nested_in_else(false, true, 5n)).toBe(
            5n,
        );
        expect(pureCircuits.conditional_nested_in_else(false, false, 5n)).toBe(
            4n,
        );
    },
);
