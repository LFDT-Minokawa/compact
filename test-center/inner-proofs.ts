// This file is part of Compact.
// Copyright (C) 2026 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// 	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as zkir from '@midnightntwrk/zkir-v4';
import { readFileSync } from 'node:fs';
import { vi } from 'vitest';

/** An inner proof and the public inputs it was made for. */
export type InnerProofFixture = {
  instance: bigint[];
  proof: Uint8Array;
};

// The runtime's real inner proofs; see their README.
const fixtureDir = new URL('../runtime/compact-runtime-v2/test/fixtures/inner-proofs/', import.meta.url);

const fixture = (name: string): InnerProofFixture => {
  const read = (file: string) => readFileSync(new URL(`${name}/${file}`, fixtureDir));
  return {
    // one field per line, as a hex number
    instance: read('instance.hex')
      .toString()
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => BigInt(line.trim())),
    proof: new Uint8Array(read('proof.bin')),
  };
};

/**
 * Returns the runtime's `scalar` and `recursive` inner proofs, and restores the runtime's inner-proof
 * check that stub-inner-proof-check.ts stubs, for the rest of the test file. A contract verifies them
 * against `scalar/key.verifier` and `recursive/key.verifier`, found through the compact path
 * `runtime/compact-runtime-v2/test/fixtures/inner-proofs`.
 */
export const useRealInnerProofs = async (): Promise<{ scalar: InnerProofFixture; recursive: InnerProofFixture }> => {
  const actual = await vi.importActual<typeof zkir>('@midnightntwrk/zkir-v4');
  vi.mocked(zkir.verifyProof).mockImplementation(actual.verifyProof);
  return { scalar: fixture('scalar'), recursive: fixture('recursive') };
};
