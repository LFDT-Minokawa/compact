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

// The harness only passes Contract, so the generated enum is imported here,
// after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { Kind } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const call = async (kind: number) =>
            (
                await contract.circuits.type_enum_member_named_like_type(
                    ctx,
                    5n,
                    kind,
                )
            ).result;

        expect(await call(Kind.Small)).toEqual([5n, Kind.Flag]);
        expect(await call(Kind.Flag)).toEqual([5n, Kind.Small]);
    },
);
