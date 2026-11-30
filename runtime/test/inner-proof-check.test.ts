// This file is part of Compact.
// Copyright (C) 2026 Midnight Foundation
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

import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import * as compactRuntime from '../src/index.js';

// prepareVerification against real proofs, with zkir's checkInnerProof unmocked; see
// fixtures/inner-proofs/README.md.
const fixture = (name: string) => {
  const read = (file: string) => readFileSync(new URL(`./fixtures/inner-proofs/${name}/${file}`, import.meta.url));
  return {
    // without the one-byte tag key files no longer carry
    vk: `0x${read('vk_ledger.bin').subarray(1).toString('hex')}`,
    // one field per line, as little-endian bytes
    instance: read('instance.hex')
      .toString()
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => BigInt(`0x${Buffer.from(line.trim().slice(2), 'hex').reverse().toString('hex')}`)),
    proof: new Uint8Array(read('proof.bin')),
  };
};

const emptyProofData = (): compactRuntime.PartialProofData => ({
  input: { value: [], alignment: [] },
  publicTranscript: [],
  privateTranscriptOutputs: [],
  innerProofs: [],
});

const field = (x: bigint): compactRuntime.Value => compactRuntime.CompactTypeField.toValue(x);

describe('prepareVerification with a real proof', () => {
  const { vk, instance, proof } = fixture('cred_ledger');

  test('accepts the proof and records it', async () => {
    const proofData = emptyProofData();
    await compactRuntime.prepareVerification(proofData, vk, instance.map(field), proof);
    expect(proofData.innerProofs).toEqual([proof]);
  });

  test('refuses it for other public inputs', async () => {
    const proofData = emptyProofData();
    const wrong = [instance[0] + 1n, ...instance.slice(1)];
    const call = compactRuntime.prepareVerification(proofData, vk, wrong.map(field), proof);
    await expect(call).rejects.toThrow(compactRuntime.CompactError);
    await expect(call).rejects.toThrow('does not hold for this verifying key and these 5 public inputs');
    expect(proofData.innerProofs).toEqual([]);
  });

  // the runtime tells these failures apart by zkir's wording, so each is pinned here
  test('refuses a corrupted proof', async () => {
    const corrupted = Uint8Array.from(proof);
    corrupted[corrupted.length - 1] ^= 0xff;
    const call = compactRuntime.prepareVerification(emptyProofData(), vk, instance.map(field), corrupted);
    await expect(call).rejects.toThrow(compactRuntime.CompactError);
    await expect(call).rejects.toThrow(
      'the inner proof is malformed or was made for a different circuit (Multi-opening proof was invalid',
    );
  });

  test('refuses a truncated proof', async () => {
    const call = compactRuntime.prepareVerification(emptyProofData(), vk, instance.map(field), proof.slice(0, 100));
    await expect(call).rejects.toThrow(compactRuntime.CompactError);
    await expect(call).rejects.toThrow('the inner proof is malformed or was made for a different circuit (Transcript error');
  });

  test('refuses a key it cannot read', async () => {
    const call = compactRuntime.prepareVerification(emptyProofData(), '0x01ff', instance.map(field), proof);
    await expect(call).rejects.toThrow(compactRuntime.CompactError);
    await expect(call).rejects.toThrow('the verifying key could not be read');
  });
});

describe('prepareVerification with a real proof that carries an accumulator', () => {
  const { vk, instance, proof } = fixture('ivc_ledger');
  const head = instance.slice(0, -compactRuntime.ACCUMULATOR_PUBLIC_INPUTS);
  const carried = compactRuntime.Accumulator.fromPublicInputs(instance.slice(-compactRuntime.ACCUMULATOR_PUBLIC_INPUTS));

  test('accepts the proof with the accumulator in its place in the instance', async () => {
    const proofData = emptyProofData();
    await compactRuntime.prepareVerification(proofData, vk, [...head.map(field), carried], proof);
    expect(proofData.innerProofs).toEqual([proof]);
  });

  test('refuses it with the accumulator elsewhere', async () => {
    await expect(compactRuntime.prepareVerification(emptyProofData(), vk, [carried, ...head.map(field)], proof)).rejects.toThrow(
      compactRuntime.CompactError,
    );
  });
});
