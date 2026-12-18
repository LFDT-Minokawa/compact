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

import { describe, expect, test } from 'vitest';
import * as runtime from '../src/index.js';
import * as ocrt from '@midnightntwrk/onchain-runtime-v5';

function push(alignment: ocrt.Alignment, value: ocrt.Value): ocrt.Op<null> {
  return {
    push: {
      storage: false,
      value: ocrt.StateValue.newCell({
        alignment: alignment,
        value: value }).encode(),
    }
  };
}

function popeq(): ocrt.Op<null> {
  return { popeq: { cached: true, result: null } };
}

function setup(): { context: runtime.CircuitContext<undefined>,
                    proofData: runtime.PartialProofData
                  } {
  return {
    context: runtime.createCircuitContext({
      circuitId: 'test',
      contractAddress: ocrt.sampleContractAddress(),
      coinPublicKeyOrZswapState: '0'.repeat(64),
      contractState: new ocrt.ContractState(),
      privateState: undefined,
    }),
    proofData: {
      input: { value: [], alignment: [] },
      publicTranscript: [],
      privateTranscriptOutputs: [],
      innerProofs: [],
    },
  };
}

describe('multiple popeqs', () => {
  const Bytes64 = new runtime.CompactTypeBytes(64);

  test('no popeqs', () => {
    const { context, proofData } = setup();
    // No `popeq`, return `undefined`.
    expect(runtime.queryLedgerState(context, proofData, [])).toBeUndefined();
    // The transcript contains no `popeq`.
    expect(proofData.publicTranscript.flatMap((op) =>
      typeof op == 'object' && 'popeq' in op ? [op.popeq.result] : []).length).toEqual(0);
  });

  test('one popeq', () => {
    const { context, proofData } = setup();
    const bytes = {
      alignment: Bytes64.alignment(),
      value: Bytes64.toValue(new Uint8Array(64).fill(0xab)),
    };
    // One `popeq`, return the popped value.
    expect(runtime.queryLedgerState(context, proofData, [
      push(bytes.alignment, bytes.value),
      popeq(),
    ])).toEqual(bytes);
    // The transcript contains one `popeq`.
    expect(proofData.publicTranscript.flatMap((op) =>
      typeof op == 'object' && 'popeq' in op ? [op.popeq.result] : []).length).toEqual(1);
  });

  test('two popeqs (a)', () => {
    const { context, proofData } = setup();
    const tag = {
      alignment: runtime.CompactTypeBoolean.alignment(),
      value: runtime.CompactTypeBoolean.toValue(true),
    };
    const bytes = {
      alignment: Bytes64.alignment(),
      value: Bytes64.toValue(new Uint8Array(64).fill(0xab)),
    };
    // Multiple `popeq`s, return their concatenation in order.
    expect(runtime.queryLedgerState(context, proofData, [
      push(bytes.alignment, bytes.value),
      push(tag.alignment, tag.value),
      popeq(),
      popeq(),
    ])).toEqual({
      alignment: [...tag.alignment, ...bytes.alignment],
      value: [...tag.value, ...bytes.value]
    });
    // The transcript contains two `popeq`s.
    expect(proofData.publicTranscript.flatMap((op) =>
      typeof op == 'object' && 'popeq' in op ? [op.popeq.result] : []).length).toEqual(2);
  });

  test('two popeqs (b)', () => {
    const { context, proofData } = setup();
    const tag = {
      alignment: runtime.CompactTypeBoolean.alignment(),
      value: runtime.CompactTypeBoolean.toValue(true),
    };
    const bytes = {
      alignment: Bytes64.alignment(),
      value: Bytes64.toValue(new Uint8Array(64).fill(0xab)),
    };
    // Multiple `popeq`s, return their concatenation in order.
    expect(runtime.queryLedgerState(context, proofData, [
      push(tag.alignment, tag.value),
      popeq(),
      push(bytes.alignment, bytes.value),
      popeq(),
    ])).toEqual({
      alignment: [...tag.alignment, ...bytes.alignment],
      value: [...tag.value, ...bytes.value]
    });
    // The transcript contains two `popeq`s.
    expect(proofData.publicTranscript.flatMap((op) =>
      typeof op == 'object' && 'popeq' in op ? [op.popeq.result] : []).length).toEqual(2);
  });
});
