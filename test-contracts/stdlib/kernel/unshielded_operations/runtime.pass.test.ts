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

const bytes = (text: string): Uint8Array => {
    const out = new Uint8Array(32);
    out.set(new TextEncoder().encode(text));
    return out;
};
const hex = (value: Uint8Array): string => Buffer.from(value).toString('hex');

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const { circuits } = contract;
        const effectsOf = (result: { context: typeof ctx }) =>
            result.context.callContext.currentQueryContext.effects;
        // TokenType is Either<Bytes<32>, Bytes<32>>; each variant is its own token type.
        const variants = [
            {
                tokenType: {
                    is_left: true,
                    left: bytes('token'),
                    right: new Uint8Array(32),
                },
                token: { tag: 'unshielded', raw: hex(bytes('token')) },
            },
            {
                tokenType: {
                    is_left: false,
                    left: new Uint8Array(32),
                    right: bytes('token'),
                },
                token: { tag: 'shielded', raw: hex(bytes('token')) },
            },
        ];

        const mint = await circuits.mint_unshielded(ctx, bytes('domain'), 5n);
        expect(effectsOf(mint).unshieldedMints).toEqual(
            new Map([[hex(bytes('domain')), 5n]]),
        );

        for (const { tokenType, token } of variants) {
            const spend = await circuits.claim_unshielded_coin_spend(
                ctx,
                tokenType,
                {
                    is_left: false,
                    left: { bytes: new Uint8Array(32) },
                    right: { bytes: bytes('user') },
                },
                6n,
            );
            expect(effectsOf(spend).claimedUnshieldedSpends).toEqual(
                new Map([
                    [[token, { tag: 'user', address: hex(bytes('user')) }], 6n],
                ]),
            );

            const outputs = await circuits.inc_unshielded_outputs(
                ctx,
                tokenType,
                7n,
            );
            expect(effectsOf(outputs).unshieldedOutputs).toEqual(
                new Map([[token, 7n]]),
            );

            const inputs = await circuits.inc_unshielded_inputs(
                ctx,
                tokenType,
                8n,
            );
            expect(effectsOf(inputs).unshieldedInputs).toEqual(
                new Map([[token, 8n]]),
            );
        }
    },
);
