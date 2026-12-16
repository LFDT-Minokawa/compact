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
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const peer = {
            bytes: Uint8Array.from({ length: 32 }, (_, i) => i + 1),
        };
        const { contract, ctx } = await createTestContract(Contract, {
            choose: ({ privateState }) => [privateState, peer],
        });
        expect((await contract.circuits.choosePeer(ctx)).result).toEqual(peer);

        const invalid = await createTestContract(Contract, {
            choose: ({ privateState }) => [
                privateState,
                { bytes: peer.bytes.slice(1) },
            ],
        });
        await expect(
            invalid.contract.circuits.choosePeer(invalid.ctx),
        ).rejects.toThrow('type error: choose return value');
    },
);
