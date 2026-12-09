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
    dummyContractAddress,
    encodeContractAddress,
} from '@midnightntwrk/compact-runtime-v1';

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

        const self = await circuits.self(ctx);
        expect(self.result).toEqual({
            bytes: encodeContractAddress(dummyContractAddress()),
        });

        const checkpoint = await circuits.checkpoint(ctx);
        const transcript =
            checkpoint.context.callProofDataTrace.at(-1)!.publicTranscript;
        expect(transcript.filter((op) => op === 'ckpt')).toHaveLength(1);

        const call = await circuits.claim_contract_call(
            ctx,
            bytes('peer'),
            bytes('circuit'),
            2n,
        );
        // The claim holds comm in the runtime's serialized field form, which is
        // [4] for 1 and [8] for 2.
        expect(effectsOf(call).claimedContractCalls).toEqual([
            [
                0n,
                hex(bytes('peer')),
                hex(bytes('circuit')),
                new Uint8Array([8]),
            ],
        ]);

        const receive = await circuits.claim_zswap_coin_receive(
            ctx,
            bytes('received'),
        );
        expect(effectsOf(receive).claimedShieldedReceives).toEqual([
            hex(bytes('received')),
        ]);

        const spend = await circuits.claim_zswap_coin_spend(
            ctx,
            bytes('spent'),
        );
        expect(effectsOf(spend).claimedShieldedSpends).toEqual([
            hex(bytes('spent')),
        ]);

        const nullifier = await circuits.claim_zswap_nullifier(
            ctx,
            bytes('nullifier'),
        );
        expect(effectsOf(nullifier).claimedNullifiers).toEqual([
            hex(bytes('nullifier')),
        ]);

        const mint = await circuits.mint_shielded(ctx, bytes('token'), 42n);
        expect(effectsOf(mint).shieldedMints).toEqual(
            new Map([[hex(bytes('token')), 42n]]),
        );
    },
);
