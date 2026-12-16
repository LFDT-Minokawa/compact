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

import { checkConformance } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(import.meta.url, async () => {
    const { declaredInterfaces, circuitSignatures } =
        await import('./.build/contract/index.js');
    const check = (name: string) =>
        checkConformance(declaredInterfaces[name], circuitSignatures);

    // The implementation may export more circuits than the caller declares.
    expect(Object.keys(declaredInterfaces.CounterView).sort()).toEqual([
        'down',
        'up',
    ]);
    expect(circuitSignatures.callUp).toBeDefined();
    expect(check('CounterView')).toEqual({ outcome: 'Conformant' });
    expect(check('WrongArgument')).toEqual({
        outcome: 'Violation',
        circuitId: 'up',
        check: 'ArgumentType',
        argumentIndex: 0,
    });
    expect(check('WrongResult')).toEqual({
        outcome: 'Violation',
        circuitId: 'up',
        check: 'ResultType',
    });
    expect(check('Missing')).toEqual({
        outcome: 'Violation',
        circuitId: 'reset',
        check: 'Existence',
    });
});
