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
import {
    compilerDefaultOutput,
    compileWithContractPath,
    ContractInfo,
    copyFiles,
    createTempFolder,
    expectCompilerResult,
    expectFiles,
    logger,
    buildPathTo,
    withContractPath,
} from '@';
import fs from 'fs';

const FIXTURES = '/composable/direct';

describe('[Composable contracts direct] Compiler', () => {
    const DEPENDENCY_CONTRACT_NAME = 'Calculator';

    let contractsDir: string;
    let dependencyFilePath: string;
    let dependencyFileJsonPath: string;

    beforeAll(() => {
        contractsDir = createTempFolder();
        copyFiles(buildPathTo(`${FIXTURES}/*.compact`), contractsDir);
        dependencyFilePath = contractsDir + `${DEPENDENCY_CONTRACT_NAME}.compact`;
        fs.copyFileSync(buildPathTo('support/contracts/calculator.compact', 'test-contracts'), dependencyFilePath);
        dependencyFileJsonPath = contractsDir + `${DEPENDENCY_CONTRACT_NAME}/compiler/contract-info.json`;
    });

    beforeEach(async () => {
        // compile before each test, because output files can be modified in test
        expectCompilerResult(
            await compileWithContractPath(dependencyFilePath, `${DEPENDENCY_CONTRACT_NAME}`, contractsDir),
        ).toCompileWithoutErrors();
    });

    test('should compile when dependency contract contract-info.json file is malformed - add item', async () => {
        const mainFileName = 'Main-interface.compact';
        const mainFilePath = contractsDir + mainFileName;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        const contractInfo = JSON.parse(fs.readFileSync(dependencyFileJsonPath, 'utf8'));
        contractInfo.circuits[0].counter = 'value';
        fs.writeFileSync(dependencyFileJsonPath, JSON.stringify(contractInfo, null, 2));
        logger.info(fs.readFileSync(dependencyFileJsonPath, 'utf8'));
        const result = withContractPath(
            await compileWithContractPath(mainFilePath, 'Main', contractsDir),
            buildPathTo(`${FIXTURES}/${mainFileName}`),
        );

        expectCompilerResult(result).toBeSuccess('', compilerDefaultOutput());
        expectFiles(result).thatGeneratedJSCodeIsValid();
    });

    test('should compile when dependency contract contract-info.json file is malformed - change item - argument name', async () => {
        const mainFileName = 'Main-interface.compact';
        const mainFilePath = contractsDir + mainFileName;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        const contractInfo: ContractInfo = JSON.parse(fs.readFileSync(dependencyFileJsonPath, 'utf8'));
        contractInfo.circuits[0].arguments[0].name = 'MALFORMED';
        fs.writeFileSync(dependencyFileJsonPath, JSON.stringify(contractInfo, null, 2));
        logger.info(fs.readFileSync(dependencyFileJsonPath, 'utf8'));
        const result = withContractPath(
            await compileWithContractPath(mainFilePath, 'Main', contractsDir),
            buildPathTo(`${FIXTURES}/${mainFileName}`),
        );

        expectCompilerResult(result).toBeSuccess('', compilerDefaultOutput());
        expectFiles(result).thatGeneratedJSCodeIsValid();
    });

    test('should compile when dependency contract has been accessed after compilation', async () => {
        const mainFileName = 'Main-interface.compact';
        const mainFilePath = contractsDir + mainFileName;
        fs.utimesSync(dependencyFilePath, new Date(), new Date(new Date().getTime() - 10 * 1000));
        const result = withContractPath(
            await compileWithContractPath(mainFilePath, 'Main', contractsDir),
            buildPathTo(`${FIXTURES}/${mainFileName}`),
        );

        expectCompilerResult(result).toBeSuccess('', compilerDefaultOutput());
        expectFiles(result).thatGeneratedJSCodeIsValid();
    });
});
