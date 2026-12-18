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
import { rawTokenType } from '@midnightntwrk/compact-runtime-v1';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

// The ledger derives the same token type.
export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    async (_Contract, pure) => {
        const domainSep = new Uint8Array(32).fill(1);
        const address = new Uint8Array(32).fill(2);
        const result = pure.token_type_semantics(domainSep, { bytes: address });
        expect(Buffer.from(result).toString('hex')).toBe(
            rawTokenType(domainSep, Buffer.from(address).toString('hex')),
        );
    },
);
