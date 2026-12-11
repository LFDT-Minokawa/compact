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

import { Shade, type Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

// The included file's name, as a location names it. Unescaped in a string or
// template literal of the generated JavaScript, it would set
// globalThis.injected.
const FILE = "inc'+(globalThis.injected=1)+'${(globalThis.injected=1)}.compact";
const at = (line: number) => `${FILE} line ${line} char `;

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const g = globalThis as { injected?: unknown };
        delete g.injected;
        const { contract, ctx } = await createTestContract(Contract, {
            // Not a Field, so the result check fails.
            secret: ({ privateState }) => [
                privateState,
                'x' as unknown as bigint,
            ],
        });
        const c = contract.circuits;

        // The conversions name their location on every call.
        await c.to_bytes(ctx, 5n);
        await c.from_bytes(ctx, new Uint8Array(32));

        // Each failing check names it in its message.
        const failures: [() => Promise<unknown>, string, RegExp][] = [
            [
                () => c.from_bytes(ctx, new Uint8Array(32).fill(0xff)),
                at(40),
                /exceeds maximum value/,
            ],
            [
                () => c.to_uint8(ctx, 300n),
                at(45),
                /cast from Field or Uint value to smaller Uint/,
            ],
            [
                () => c.to_shade(ctx, 5n),
                at(49),
                /cast from Field or Uint value to enum Shade/,
            ],
            [
                () => c.shade_to_uint(ctx, Shade.darker),
                at(53),
                /cast from enum Shade/,
            ],
            [() => c.read_secret(ctx), at(32), /return value/],
            [
                () => c.to_bytes(ctx, 'x' as unknown as bigint),
                at(35),
                /argument 1/,
            ],
            [
                () => c.to_bytes(undefined as never, 5n),
                at(35),
                /CircuitContext/,
            ],
            [
                () =>
                    c.receive_coin(ctx, {
                        nonce: new Uint8Array(32),
                        color: new Uint8Array(32),
                        value: 5n,
                    }),
                at(61),
                /Coin commitment not found/,
            ],
        ];
        for (const [call, location, message] of failures) {
            const error = await call().then(
                () => undefined,
                (e: Error) => e,
            );
            expect(error?.message, location).toMatch(message);
            expect(error?.message, location).toContain(location);
        }

        expect(g.injected).toBeUndefined();
    },
);
