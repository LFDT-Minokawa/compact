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

import { readFile } from 'node:fs/promises';
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';
import { readZkir } from '@test/zkir';

// The harness only passes Contract, so the generated ledger reader is imported
// here, after the fixture has compiled.
export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const read = (file: string) =>
            readFile(new URL(`./.build/${file}`, import.meta.url), 'utf8');
        // The field's descriptor holds values up to 0 in one byte.
        expect(await read('contract/index.js')).toContain(
            'new __compactRuntime.CompactTypeUnsignedInteger(0n, 1)',
        );
        expect(
            (await readZkir(import.meta.url, 'uint_ranges_zero_maximum_ledger'))
                .version.major,
        ).toBe(3);

        const { ledger } = await import('./.build/contract/index.js');
        const { contract, ctx } = await createTestContract(Contract);
        const { result, context } =
            await contract.circuits.uint_ranges_zero_maximum_ledger(ctx, 0n);
        expect(result).toBe(0n);
        expect(ledger(context.callContext.currentQueryContext.state).F1).toBe(
            0n,
        );
        await expect(
            contract.circuits.uint_ranges_zero_maximum_ledger(ctx, 1n),
        ).rejects.toThrow(
            /cast from Field or Uint value to smaller Uint value failed: 1 is greater than 0/,
        );
    },
);
