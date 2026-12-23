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

import { readFile } from 'node:fs/promises';

/** A ZKIR instruction; the fields besides op depend on the op. */
export type ZkirInstruction = { op: string } & Record<string, unknown>;

/** The parts of a .zkir file that the tests read. */
export type Zkir<Instruction extends { op: string } = ZkirInstruction> = {
    version: { major: number; minor: number };
    do_communications_commitment: boolean;
    inputs: { name: string; type: string }[];
    outputs: string[];
    instructions: Instruction[];
};

/**
 * Reads the ZKIR that the compiler wrote for a circuit of the fixture whose test
 * file is at metaUrl.
 */
export async function readZkir<
    Instruction extends { op: string } = ZkirInstruction,
>(metaUrl: string, circuit: string): Promise<Zkir<Instruction>> {
    return JSON.parse(
        await readFile(
            new URL(`./.build/zkir/${circuit}.zkir`, metaUrl),
            'utf8',
        ),
    ) as Zkir<Instruction>;
}
