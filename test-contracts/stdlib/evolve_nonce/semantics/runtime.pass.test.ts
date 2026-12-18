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
import {
    CompactTypeField,
    CompactTypeVector,
    degradeToTransient,
    transientHash,
    upgradeFromTransient,
} from '@midnightntwrk/compact-runtime-v1';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

// The nonce is the transient hash of a domain separator, the index and the
// nonce.
export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    async (_Contract, pure) => {
        const nonce = new Uint8Array(32).fill(1);
        // The domain separator as a Field: its bytes read little-endian.
        const separator = Buffer.from('midnight:kernel:nonce_evolve')
            .reverse()
            .reduce((value, byte) => (value << 8n) | BigInt(byte), 0n);
        const expected = (index: bigint) =>
            upgradeFromTransient(
                transientHash(new CompactTypeVector(3, CompactTypeField), [
                    separator,
                    index,
                    degradeToTransient(nonce),
                ]),
            );

        expect(pure.evolve_nonce_semantics(0n, nonce)).toEqual(expected(0n));
        expect(pure.evolve_nonce_semantics(1n, nonce)).toEqual(expected(1n));
    },
);
