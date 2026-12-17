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

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Arguments, buildPathTo, compile, expectCompilerResult, expectFiles } from '@';

export const counter = readFileSync(buildPathTo('support/contracts/counter.compact', 'test-contracts'), 'utf8');
export const calculator = readFileSync(buildPathTo('support/contracts/calculator.compact', 'test-contracts'), 'utf8');
export const calculatorInterface = `
    contract Calculator {
        circuit get_square(x: Field): Field;
        circuit get_cube(x: Field): Field;
    }
`;
export const calculatorFlags = [Arguments.VSCODE, Arguments.SKIP_ZK];

export function counterInterface(name: string) {
    return `contract ${name} {
        circuit up(x: Uint<16>): [];
        circuit down(x: Uint<16>): [];
    }`;
}

// Each invocation has its own output beside the other contracts in this graph.
export async function compileSource(dir: string, name: string, source: string, flags = [Arguments.SKIP_ZK], output = name) {
    const file = join(dir, name + '.compact');
    writeFileSync(file, source);
    const result = await compile([...flags, file, join(dir, output)]);
    expectCompilerResult(result).toBeSuccess('', '');
    expectFiles(result).thatGeneratedJSCodeIsValid();
    return result;
}
