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

import type { Contract } from './.build/contract/index.js';
import {
    createLedger10TestContract,
    defineRuntimeTest,
} from '@test/compact-test';
import { innerProof } from '@test/inner-proofs';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createLedger10TestContract(Contract);
        const { proof } = innerProof('scalar');
        const corrupted = Uint8Array.from(proof);
        corrupted[corrupted.length - 1] ^= 0xff;

        await contract.circuits.accumulate_second_proof_invalid(
            ctx,
            proof,
            corrupted,
        );
    },
    {
        expectedError:
            /prepareVerification: the inner proof is malformed or was made for a different circuit \(Multi-opening proof was invalid\)/,
    },
);
