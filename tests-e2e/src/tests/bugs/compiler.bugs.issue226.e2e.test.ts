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
import { AssertContract, buildPathTo, compile, createTempFolder, expectCompilerResult, expectFiles, getFileContent } from '@';

type ZkirInstruction = {
    op: string;
    bits?: number;
};

type ZkirCircuit = {
    instructions: ZkirInstruction[];
};

const CONTRACT = buildPathTo('/bugs/issue-226/conditional-downcast.compact');

describe('[Bugs] [Issue #226] Guarded downcasts in generated ZKIR', () => {
    test('avoids an unconditional 8-bit constraint when narrowing Uint<32> to Uint<8>', async () => {
        const circuitName = 'guarded_downcast';
        const outputDir = createTempFolder();
        const result = await compile([CONTRACT, outputDir]);

        expectCompilerResult(result).toCompileWithoutErrors();
        expectFiles(result).thatGeneratedJSCodeIsValid();
        new AssertContract().expect(outputDir).thatCircuitIsImpureExported(circuitName);

        const { instructions } = JSON.parse(getFileContent(`${outputDir}/zkir/${circuitName}.zkir`)) as ZkirCircuit;

        expect(instructions).toContainEqual(expect.objectContaining({ op: 'less_than', bits: 32 }));
        expect(instructions).toContainEqual(expect.objectContaining({ op: 'cond_select' }));
        expect(instructions).not.toContainEqual(expect.objectContaining({ op: 'constrain_bits', bits: 8 }));
    });
});
