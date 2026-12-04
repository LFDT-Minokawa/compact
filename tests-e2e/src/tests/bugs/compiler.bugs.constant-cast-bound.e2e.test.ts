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

import { beforeAll, describe, expect, test } from 'vitest';
import { Arguments, buildPathTo, compile, createTempFolder, expectCompilerResult, expectFiles, getFileContent } from '@';

type ZkirInstruction = {
    op: string;
};

type ZkirCircuit = {
    instructions: ZkirInstruction[];
};

const CONTRACT = buildPathTo('/bugs/constant-cast-bound/constant-cast-bound.compact');

// instructions that can enforce the target maximum of a cast
const RANGE_CHECKS = ['assert', 'constrain_bits'];

function getOps(outputDir: string, circuitName: string): string[] {
    const zkir = JSON.parse(getFileContent(`${outputDir}/zkir/${circuitName}.zkir`)) as ZkirCircuit;
    return zkir.instructions.map(({ op }) => op);
}

/** True when a range check comes before the first ledger operation of the circuit. */
function checksBeforeLedger(ops: string[]): boolean {
    const firstImpact = ops.indexOf('impact');
    const before = firstImpact === -1 ? ops : ops.slice(0, firstImpact);
    return before.some((op) => RANGE_CHECKS.includes(op));
}

describe('[Bugs] Casts of constants above the target maximum are checked in the circuit', () => {
    let outputDir: string;

    beforeAll(async () => {
        outputDir = createTempFolder();
        const result = await compile([Arguments.SKIP_ZK, CONTRACT, outputDir]);

        expectCompilerResult(result).toCompileWithoutErrors();
        expectFiles(result).thatGeneratedJSCodeIsValid();
    });

    test.each([
        { circuit: 'set', form: 'Field -> Uint<8>, constant 1000 on a conditional path' },
        { circuit: 'checkRole', form: 'Field -> enum, constant 7 for a three-member enum' },
        { circuit: 'setBytes', form: 'Bytes<2> -> Uint<8>, constant 513' },
    ])('$circuit ($form) enforces the bound before writing to the ledger', ({ circuit }) => {
        expect(checksBeforeLedger(getOps(outputDir, circuit))).toBe(true);
    });

    test('a constant within the bound is still folded without a check', () => {
        const ops = getOps(outputDir, 'setMax');

        expect(ops.some((op) => RANGE_CHECKS.includes(op))).toBe(false);
    });

    test('a non-constant cast keeps its bit constraint', () => {
        expect(getOps(outputDir, 'bump')).toContain('constrain_bits');
    });
});
