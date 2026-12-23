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

// NOTE: this file is included as a test body inside a describe block by
// compiler/test.ss; it therefore has access to `contractCode`, `startContract`,
// `expect`, `test`, and `runtime` (= @midnightntwrk/compact-runtime-v1) without
// explicit imports.

const MSG_LEN = 3;
const msgType = new runtime.CompactTypeVector(MSG_LEN, runtime.CompactTypeField);
const sampleMsg = (): bigint[] => [1n, 2n, 3n];

test('TypeScript signature passes in-circuit verification', async () => {
  const sk = runtime.jubjubSampleScalar();
  const pk = runtime.jubjubSchnorrVerifyingKey(sk);
  const msg = sampleMsg();

  const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);

  const [c, Ctxt] = await startContract(contractCode, {}, 0);
  expect((await c.circuits.verifySchnorrN3(Ctxt, msg, sig, pk)).result).toBe(true);
});

test('Tampered signature fails in-circuit verification', async () => {
  const sk = runtime.jubjubSampleScalar();
  const pk = runtime.jubjubSchnorrVerifyingKey(sk);
  const msg = sampleMsg();

  const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);
  const badSig = { ...sig, response: (sig.response + 1n) % runtime.JUBJUB_SCALAR_MODULUS };

  const [c, Ctxt] = await startContract(contractCode, {}, 0);
  expect((await c.circuits.verifySchnorrN3(Ctxt, msg, badSig, pk)).result).toBe(false);
});

test('Response at or above the scalar order is not a signature', async () => {
  const sk = runtime.jubjubSampleScalar();
  const pk = runtime.jubjubSchnorrVerifyingKey(sk);
  const msg = sampleMsg();

  const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);

  // Every `response + k * order` below the native field modulus reduces to the same scalar.
  for (let k = 1n; k < 8n; k++) {
    const aliasSig = { ...sig, response: sig.response + k * runtime.JUBJUB_SCALAR_MODULUS };
    const [c, Ctxt] = await startContract(contractCode, {}, 0);
    await expect(c.circuits.verifySchnorrN3(Ctxt, msg, aliasSig, pk)).rejects.toThrow(runtime.CompactError);
    await expect(c.circuits.verifySchnorrN3(Ctxt, msg, aliasSig, pk)).rejects.toThrow('struct JubjubSchnorrSignature<announcement: JubjubPoint, response: JubjubScalar>');
  }
});

test('Cannot use identity point as a verification key', async () => {
  const sk = runtime.jubjubSampleScalar();
  const identity = {x: 0n, y: 1n};
  const msg = sampleMsg();
  const sig = runtime.jubjubSchnorrSign(msgType, msg, sk);

  const [c, Ctxt] = await startContract(contractCode, {}, 0);
  await expect(c.circuits.verifySchnorrN3(Ctxt, msg, sig, identity)).rejects.toThrow(runtime.CompactError);
  await expect(c.circuits.verifySchnorrN3(Ctxt, msg, sig, identity)).rejects.toThrow('failed assert: JubjubPoint identity is not a permitted jubjubSchnorrVerify verification key');
});
