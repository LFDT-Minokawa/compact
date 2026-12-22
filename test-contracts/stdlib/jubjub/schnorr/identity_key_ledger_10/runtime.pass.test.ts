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

import {
    CompactTypeField,
    CompactTypeVector,
    JUBJUB_SCALAR_MODULUS,
    ecMulGenerator,
    jubjubSampleScalar,
    jubjubSchnorrSign,
    jubjubSchnorrVerify,
    jubjubSchnorrVerifyingKey,
    type JubjubPoint,
} from '@midnightntwrk/compact-runtime-v2';
import { expect } from 'vitest';

import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

const msgType = new CompactTypeVector(3, CompactTypeField);
const MESSAGES = [
    [1n, 2n, 3n],
    [4n, 5n, 6n],
];
const IDENTITY = { x: 0n, y: 1n };
const REJECTED =
    /JubjubPoint identity is not a permitted jubjubSchnorrVerify verification key/;

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    (_Contract, pure) => {
        const verify = pure.jubjub_schnorr_identity_key_ledger_10;

        // Controls: under a real key both accept a valid signature and reject a
        // changed response or message, so the cases below are not passing only
        // because everything is rejected.
        const sk = jubjubSampleScalar();
        const pk = jubjubSchnorrVerifyingKey(sk);
        const [msg, other] = MESSAGES;
        const sig = jubjubSchnorrSign(msgType, msg, sk);
        const badSig = {
            ...sig,
            response: (sig.response + 1n) % JUBJUB_SCALAR_MODULUS,
        };
        expect(jubjubSchnorrVerify(msgType, msg, pk, sig)).toBe(true);
        expect(verify(msg, sig, pk)).toBe(true);
        expect(jubjubSchnorrVerify(msgType, msg, pk, badSig)).toBe(false);
        expect(verify(msg, badSig, pk)).toBe(false);
        expect(jubjubSchnorrVerify(msgType, other, pk, sig)).toBe(false);
        expect(verify(other, sig, pk)).toBe(false);

        // Under the identity key s·G == R + c·pk holds for these signatures
        // whatever the message, so both would verify if the key were allowed.
        const r = jubjubSampleScalar();
        const forged = [
            { announcement: IDENTITY, response: 0n },
            { announcement: ecMulGenerator(r), response: r },
        ];
        for (const m of MESSAGES) {
            for (const f of forged) {
                expect(jubjubSchnorrVerify(msgType, m, IDENTITY, f)).toBe(
                    false,
                );
                expect(() => verify(m, f, IDENTITY)).toThrow(REJECTED);
            }
        }

        // The identity key spelled with numbers or strings: the functions that
        // take a point treat it as the identity, so the runtime refuses it
        // rather than let it past a comparison with 0n and 1n, and the
        // circuit's argument check refuses it too.
        const spellings = [
            { x: 0, y: 1 },
            { x: '0', y: '1' },
            { x: 0n, y: 1 },
            { x: 0, y: 1n },
        ] as unknown as JubjubPoint[];
        for (const key of spellings) {
            expect(() =>
                jubjubSchnorrVerify(msgType, msg, key, forged[1]),
            ).toThrow('expected JubjubPoint');
            expect(() => verify(msg, forged[1], key)).toThrow(
                /argument 3 .* expected value of type JubjubPoint/,
            );
        }
    },
);
