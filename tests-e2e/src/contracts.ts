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

import fs from 'node:fs';
import path from 'node:path';
import { createTempFolder } from './file-utils';

/**
 * Writes a contract into a new temporary folder under the given file name and
 * returns its path, so tests do not depend on examples/.
 */
export function writeContract(fileName: string, content: string): string {
    const filePath = path.join(createTempFolder(), fileName);
    fs.writeFileSync(filePath, content, 'utf8');
    return filePath;
}

/**
 * Writes multiSource.compact, which fails to compile: fold passes enabledPower
 * a Uint<0..1> accumulator where it declares a Boolean, at line 13 char 10.
 */
export function writeContractWithErrors(): string {
    return writeContract(
        'multiSource.compact',
        `import CompactStandardLibrary;
export { sumVotingPower, sumVotingPower }

circuit enabledPower(enabled: Boolean, power: Field): Field {
  if (enabled) {
    return power;
  } else {
    return 0 as Field;
  }
}

circuit sumVotingPower(v: Vector<10, Field>): Boolean {
  return fold(enabledPower, 0, v);
}
`,
    );
}
