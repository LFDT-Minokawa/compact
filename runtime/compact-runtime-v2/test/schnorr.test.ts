// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// 	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { describe, expect, test } from 'vitest';
import * as runtime from '../src/index.js';

const MSG_LEN = 3;
const msgType = new runtime.CompactTypeVector(MSG_LEN, runtime.CompactTypeField);
const sampleMsg = (): bigint[] => [1n, 2n, 3n];

describe('JubJub Schnorr (TypeScript)', () => {
  test('sign/verify roundtrip', () => {
    const sk = runtime.jubjubSampleScalar();
    const pk = runtime.jubjubSchnorrVerifyingKey(sk);
    const msg = sampleMsg();

    const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);

    expect(runtime.jubjubSchnorrVerify(msgType, msg, pk, sig)).toBe(true);
  });

  test('verify rejects a bad signature', () => {
    const sk = runtime.jubjubSampleScalar();
    const pk = runtime.jubjubSchnorrVerifyingKey(sk);
    const msg = sampleMsg();

    const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);
    const badSig = { ...sig, response: (sig.response + 1n) % runtime.JUBJUB_SCALAR_MODULUS };

    expect(runtime.jubjubSchnorrVerify(msgType, msg, pk, badSig)).toBe(false);
  });

  test('verify rejects the identity point as the verifying key', () => {
    const identity = { x: 0n, y: 1n };
    const r = runtime.jubjubSampleScalar();
    for (const msg of [sampleMsg(), [4n, 5n, 6n]]) {
      // Both signatures satisfy s·G == R + c·pk when pk is the identity, whatever the message.
      expect(runtime.jubjubSchnorrVerify(msgType, msg, identity, { announcement: identity, response: 0n })).toBe(false);
      expect(runtime.jubjubSchnorrVerify(msgType, msg, identity, { announcement: runtime.ecMulGenerator(r), response: r })).toBe(
        false,
      );
    }
  });

  test('verify rejects a verifying key whose coordinates are not bigints', () => {
    const identity = { x: 0n, y: 1n };
    const sig = { announcement: identity, response: 0n };
    // Each key is the identity point to the runtime functions that take a point, but not to a comparison with `0n` and `1n`.
    const keys = [{ x: 0, y: 1 }, { x: '0', y: '1' }, { x: 0n, y: 1 }, { x: 0, y: 1n }, JSON.parse('{"x":0,"y":1}')];
    for (const key of keys) {
      expect(() => runtime.jubjubSchnorrVerify(msgType, sampleMsg(), key as unknown as runtime.JubjubPoint, sig)).toThrow(
        'expected JubjubPoint',
      );
    }
  });

  test('verify rejects a response at or above the scalar order', () => {
    const sk = runtime.jubjubSampleScalar();
    const pk = runtime.jubjubSchnorrVerifyingKey(sk);
    const msg = sampleMsg();

    const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);

    // Every `response + k * order` below the native field modulus reduces to the same scalar.
    for (let k = 1n; k < 8n; k++) {
      const aliasSig = { ...sig, response: sig.response + k * runtime.JUBJUB_SCALAR_MODULUS };
      expect(runtime.jubjubSchnorrVerify(msgType, msg, pk, aliasSig)).toBe(false);
    }
  });

  test('verify rejects a negative response', () => {
    const sk = runtime.jubjubSampleScalar();
    const pk = runtime.jubjubSchnorrVerifyingKey(sk);
    const msg = sampleMsg();

    const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);

    // `response - order` is the same scalar, but not a Jubjub scalar.
    const aliasSig = { ...sig, response: sig.response - runtime.JUBJUB_SCALAR_MODULUS };
    expect(runtime.jubjubSchnorrVerify(msgType, msg, pk, aliasSig)).toBe(false);
  });
});
