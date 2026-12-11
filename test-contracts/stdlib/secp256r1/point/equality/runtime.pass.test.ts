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

import { secp256r1MulGenerator } from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

const P = secp256r1MulGenerator(7n);
const Q = secp256r1MulGenerator(8n);
const O = { x: 0n, y: 0n, identity: true };
// The identity with other coordinates, which the runtime encodes as O.
const O2 = { x: P.x, y: P.y, identity: true };

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    (_Contract, c) => {
        // Points alone.
        const pairs = [
            [O, O, true],
            [O, O2, true],
            [P, P, true],
            [P, { ...P }, true],
            [P, Q, false],
            [O, P, false],
            [P, O, false],
            [O2, P, false],
        ] as const;
        for (const [a, b, equal] of pairs) {
            expect(c.point_eq(a, b), `${a.identity} ${b.identity}`).toBe(equal);
            expect(c.point_ne(a, b)).toBe(!equal);
        }

        // In a struct, with the point first: two identity points are equal, so
        // the amounts decide.
        for (const p of [O, P]) {
            const a = { p, amount: 1n };
            expect(c.tagged_eq(a, { p, amount: 1n })).toBe(true);
            expect(c.tagged_eq(a, { p, amount: 2n })).toBe(false);
            expect(c.tagged_ne(a, { p, amount: 2n })).toBe(true);
            expect(c.tagged_ne(a, { p, amount: 1n })).toBe(false);
        }
        expect(c.tagged_eq({ p: O, amount: 1n }, { p: O2, amount: 1n })).toBe(
            true,
        );
        expect(c.tagged_eq({ p: O, amount: 1n }, { p: O2, amount: 2n })).toBe(
            false,
        );
        expect(c.tagged_eq({ p: O, amount: 1n }, { p: P, amount: 1n })).toBe(
            false,
        );

        // In a struct, between two other fields.
        const tag = (n: number) => new Uint8Array([n, n]);
        const m = { amount: 1n, p: O, tag: tag(1) };
        expect(c.middle_eq(m, { amount: 1n, p: O, tag: tag(1) })).toBe(true);
        expect(c.middle_eq(m, { amount: 1n, p: O, tag: tag(2) })).toBe(false);
        expect(c.middle_eq(m, { amount: 2n, p: O, tag: tag(1) })).toBe(false);

        // In a struct in a struct, followed by another field.
        const inner = { p: O, amount: 1n };
        expect(c.outer_eq({ inner, tail: 1n }, { inner, tail: 1n })).toBe(true);
        expect(c.outer_eq({ inner, tail: 1n }, { inner, tail: 2n })).toBe(
            false,
        );
        expect(
            c.outer_eq(
                { inner, tail: 1n },
                { inner: { p: O, amount: 2n }, tail: 1n },
            ),
        ).toBe(false);

        // In a tuple.
        expect(c.tuple_eq([O, 1n], [O, 1n])).toBe(true);
        expect(c.tuple_eq([O, 1n], [O, 2n])).toBe(false);
        expect(c.tuple_eq([P, 1n], [P, 2n])).toBe(false);

        // In a vector, where the identity comes first.
        expect(c.vector_eq([O, P], [O, P])).toBe(true);
        expect(c.vector_eq([O, P], [O, Q])).toBe(false);
        expect(c.vector_eq([O, P], [O2, P])).toBe(true);
        expect(c.vector_eq([O, O], [O, P])).toBe(false);
    },
);
