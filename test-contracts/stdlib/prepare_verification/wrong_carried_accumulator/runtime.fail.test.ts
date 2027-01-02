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

import { Accumulator } from '@midnightntwrk/compact-runtime-v2';

import type { Contract } from './.build/contract/index.js';
import {
    createLedger10TestContract,
    defineRuntimeTest,
} from '@test/compact-test';
import { carriedFields, innerProof } from '@test/inner-proofs';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createLedger10TestContract(Contract);
        const [first, ...rest] = carriedFields();
        const altered = Accumulator.fromPublicInputs([first + 1n, ...rest]);

        await contract.circuits.prepare_verification_wrong_carried_accumulator(
            ctx,
            altered,
            innerProof('recursive').proof,
        );
    },
    {
        expectedError:
            /prepareVerification: the inner proof does not hold for this verifying key and these 13 public inputs/,
    },
);
