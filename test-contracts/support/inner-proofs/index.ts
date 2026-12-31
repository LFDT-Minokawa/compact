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

/**
 * Real inner proofs, for the fixtures that verify a proof in a circuit.
 * Imported by fixtures as `@test/inner-proofs`.
 *
 * The proofs, their public inputs and their verifying keys are in `data/`,
 * copied from the runtime's fixtures; see `data/README.md`. A fixture's
 * contract names the keys as `"scalar/key.verifier"` and
 * `"recursive/key.verifier"`, found by compiling with
 * `--compact-path support/inner-proofs/data`, which is relative to
 * `test-contracts/`, where the compiler runs.
 */

import { readFileSync } from 'node:fs';

import {
    Accumulator,
    ACCUMULATOR_PUBLIC_INPUTS,
} from '@midnightntwrk/compact-runtime-v2';

/** An inner proof and the public inputs it was made for. */
export type InnerProof = {
    instance: bigint[];
    proof: Uint8Array;
};

const dataDir = new URL('./data/', import.meta.url);

/**
 * Reads the `scalar` proof, whose one public input is 123, or the `recursive`
 * proof, which verifies the `scalar` one: its public inputs are 123 followed by
 * the accumulator it carries.
 */
export function innerProof(name: 'scalar' | 'recursive'): InnerProof {
    const read = (file: string) =>
        readFileSync(new URL(`${name}/${file}`, dataDir));
    return {
        // one field per line, as a hex number
        instance: read('instance.hex')
            .toString()
            .split('\n')
            .filter((line) => line.trim() !== '')
            .map((line) => BigInt(line.trim())),
        proof: new Uint8Array(read('proof.bin')),
    };
}

/** The public-input fields of the accumulator the `recursive` proof carries. */
export function carriedFields(): bigint[] {
    return innerProof('recursive').instance.slice(-ACCUMULATOR_PUBLIC_INPUTS);
}

/** The accumulator the `recursive` proof carries. */
export function carriedAccumulator(): Accumulator {
    return Accumulator.fromPublicInputs(carriedFields());
}

/**
 * The inner proofs a circuit call recorded for the proof server, in the order
 * its `prepareVerification` calls ran, read from the context the call
 * returned.
 */
export function recordedInnerProofs(context: {
    callProofDataTrace: readonly { innerProofs: Uint8Array[] }[];
}): Uint8Array[] | undefined {
    return context.callProofDataTrace.at(-1)?.innerProofs;
}
