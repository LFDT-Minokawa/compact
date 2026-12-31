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

import type { Contract } from './.build/contract/index.js';
import {
    createLedger10TestContract,
    defineRuntimeTest,
} from '@test/compact-test';
import { innerProof, recordedInnerProofs } from '@test/inner-proofs';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createLedger10TestContract(Contract);
        const circuit =
            contract.circuits.prepare_verification_computed_accumulator_input;
        const scalar = innerProof('scalar').proof;
        const recursive = innerProof('recursive').proof;

        const real = await circuit(ctx, scalar, recursive);
        expect(recordedInnerProofs(real.context)).toEqual([scalar, recursive]);

        // The runtime cannot encode a computed accumulator, so it leaves the
        // recursive proof to the proof server and records even bytes that are
        // no proof at all.
        const garbage = new Uint8Array(recursive.length);
        const deferred = await circuit(ctx, scalar, garbage);
        expect(recordedInnerProofs(deferred.context)).toEqual([
            scalar,
            garbage,
        ]);
    },
);
