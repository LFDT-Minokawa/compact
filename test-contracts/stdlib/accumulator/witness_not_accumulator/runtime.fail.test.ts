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

import type { Accumulator } from '@midnightntwrk/compact-runtime-v2';

import type { Contract } from './.build/contract/index.js';
import {
    createLedger10TestContract,
    defineRuntimeTest,
} from '@test/compact-test';
import { carriedFields, innerProof } from '@test/inner-proofs';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createLedger10TestContract(Contract, {
            carried: ({ privateState }) => [
                privateState,
                carriedFields() as unknown as Accumulator,
            ],
        });

        await contract.circuits.accumulator_witness_not_accumulator(
            ctx,
            innerProof('recursive').proof,
        );
    },
    {
        expectedError:
            /type error: carried return value at accumulator_witness_not_accumulator\.compact line 18 char 1; expected value of type Accumulator/,
    },
);
