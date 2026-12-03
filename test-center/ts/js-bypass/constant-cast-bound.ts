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

// The generated JavaScript refuses a cast of a constant above the target maximum. A caller can skip
// that JavaScript and send proof data straight to a prover, so the circuit must refuse the same
// call.

/** contractCode with the range checks of its casts removed from the generated JavaScript. */
const withoutCastChecks = () => loadEditedModule(contractCode, 'no-cast-checks', [
  // The inline checks of Field -> Uint and Field -> enum casts.
  {
    pattern: /throw new __compactRuntime\.CompactError\('[^']*: cast from Field or Uint value to [^']*failed: ' \+ t1 \+ '[^']*'\);/g,
    replacement: '',
    count: 5,
  },
  // A Bytes -> Uint cast checks against the bound given to the runtime: raise it to the 2-byte maximum.
  {
    pattern: '__compactRuntime.convertBytesToUint(255n,',
    replacement: '__compactRuntime.convertBytesToUint(65535n,',
    count: 1,
  },
]);

const start = (module: typeof contractCode) => startContract(module, {}, 0);
type Started = Awaited<ReturnType<typeof start>>;

/** Expects the JavaScript to refuse `call`, and the proof check to refuse it once the JavaScript allows it. */
const expectRefused = async (call: (started: Started) => Promise<unknown>, refusal: string | RegExp) => {
  await expect(call(await start(contractCode))).rejects.toThrow(runtime.CompactError);
  await call(await start(await withoutCastChecks()));
  await expect(flushProofChecks()).rejects.toThrow(refusal);
};

test('set_field_cast_over_max(true) is refused by the proof check', () =>
  expectRefused(([C, Ctxt]) => C.circuits.set_field_cast_over_max(Ctxt, true), 'Failed direct assertion'));

test('set_enum_cast_over_max() is refused by the proof check', () =>
  expectRefused(([C, Ctxt]) => C.circuits.set_enum_cast_over_max(Ctxt), 'Bit bound failed'));

test('set_bytes_cast_over_max() is refused by the proof check', () =>
  expectRefused(([C, Ctxt]) => C.circuits.set_bytes_cast_over_max(Ctxt), 'Bit bound failed'));

test('set_jubjub_enum_cast_over_max(true) is refused by the proof check', () =>
  expectRefused(([C, Ctxt]) => C.circuits.set_jubjub_enum_cast_over_max(Ctxt, true), 'Bit bound failed'));

test('set_jubjub_boolean_cast_over_max(true) is refused by the proof check', () =>
  expectRefused(([C, Ctxt]) => C.circuits.set_jubjub_boolean_cast_over_max(Ctxt, true), 'Bit bound failed'));

test('calls that run no out-of-range cast are accepted by the JavaScript and the proof check', async () => {
  const [C, Ctxt] = await start(contractCode);
  // With b false the over-max cast does not run, so the circuit must not refuse the call.
  await C.circuits.set_field_cast_over_max(Ctxt, false);
  await C.circuits.set_jubjub_enum_cast_over_max(Ctxt, false);
  await C.circuits.set_jubjub_boolean_cast_over_max(Ctxt, false);
  expect((await C.circuits.set_field_cast_at_max(Ctxt)).result).toEqual(255n);
  expect((await C.circuits.set_jubjub_cast_at_max(Ctxt)).result).toEqual(1n);
  await flushProofChecks();
});
