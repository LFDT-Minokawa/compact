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

// The module's directory, as a location names it. Unescaped in a string or
// template literal of the generated JavaScript, it would set
// globalThis.injected.
const DIR = "d'+(globalThis.injected=1)+'${(globalThis.injected=1)}";

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const g = globalThis as { injected?: unknown };
        delete g.injected;
        const { contract, ctx } = await createTestContract(Contract);
        const c = contract.circuits;

        // The conversion names its location on every call; the failing cast
        // names it in its message.
        await c.to_bytes(ctx, 5n);
        await expect(c.to_uint8(ctx, 300n)).rejects.toThrow(
            `${DIR}/Util.compact line `,
        );
        expect(g.injected).toBeUndefined();

        // The source map lists the file under its directory. This name has no
        // " or \, so it does not exercise the source map's JSON escaping: a name
        // with " cannot be checked out on Windows, so that case is left to the
        // compiler's own tests.
        const map = JSON.parse(
            await readFile(
                new URL('./.build/contract/index.js.map', import.meta.url),
                'utf8',
            ),
        );
        expect(
            (map.sources as string[]).some((s) =>
                s.endsWith(`${DIR}/Util.compact`),
            ),
        ).toBe(true);
    },
);
