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

import { expect, expectTypeOf } from 'vitest';

import type {
    Bits,
    Bounded,
    Box,
    Contract,
    Sized,
} from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

// The exported generic types are declared without their size parameters.
expectTypeOf<Sized>().toEqualTypeOf<bigint>();
expectTypeOf<Bounded>().toEqualTypeOf<bigint>();
expectTypeOf<Bits>().toEqualTypeOf<Uint8Array>();
expectTypeOf<Box<bigint>>().toEqualTypeOf<{ value: bigint }>();

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const bits = new Uint8Array([1, 2]);

        expect(
            (
                await contract.circuits.type_exported_generic_types(
                    ctx,
                    255n,
                    9n,
                    bits,
                    { value: 255n },
                )
            ).result,
        ).toEqual([255n, 9n, bits, { value: 255n }]);
    },
);
