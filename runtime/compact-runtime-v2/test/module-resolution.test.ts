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

// Pins how each failure kind reads, and how the recognizer behaves.

import { describe, expect, test } from 'vitest';
import {
  CompactError,
  InterfaceCircuitDeclaration,
  ModuleResolutionContext,
  ModuleResolutionError,
  ModuleResolutionFailure,
  SignatureType,
  asVerifierKeyHash,
} from '../src/index.js';

const CALLER = `0200${'11'.repeat(30)}`;
const CALLEE = `0200${'22'.repeat(30)}`;

const CONTEXT: ModuleResolutionContext = {
  calleeAddress: CALLEE,
  calleeCircuitId: 'transfer',
  interfaceName: 'Token',
  callerAddress: CALLER,
};

const CALL = [
  "Cross-contract call to circuit 'transfer' could not be bound to an implementation.",
  '',
  `  caller:         ${CALLER}`,
  `  callee:         ${CALLEE}`,
  '  contract type:  Token',
].join('\n');

const VK_A = asVerifierKeyHash('a'.repeat(64));
const VK_B = asVerifierKeyHash('b'.repeat(64));

/** One value per kind, keyed by it, so adding a kind without a sample here does not compile. */
const ALL_FAILURES: { [K in ModuleResolutionFailure['kind']]: Extract<ModuleResolutionFailure, { kind: K }> } = {
  ModuleProviderAbsent: { kind: 'ModuleProviderAbsent' },
  OperationAbsent: { kind: 'OperationAbsent' },
  UnsupportedImplementation: { kind: 'UnsupportedImplementation' },
  ProviderThrew: { kind: 'ProviderThrew', cause: new Error('boom') },
  NonconformantImplementation: { kind: 'NonconformantImplementation', circuitId: 'transfer', check: 'Existence' },
  UnreadableModule: { kind: 'UnreadableModule', circuitId: 'transfer', unreadableTag: 'BagTag' },
  MalformedVerifierKeyHash: { kind: 'MalformedVerifierKeyHash', circuitId: 'transfer', recorded: 'not-a-hash' },
  ImplementationMismatch: { kind: 'ImplementationMismatch', circuitId: 'transfer', expected: VK_A, actual: VK_B },
  ModuleLoadRejected: { kind: 'ModuleLoadRejected', cause: new Error('boom') },
  IncompleteModule: { kind: 'IncompleteModule', missing: ['circuitSignatures', 'expectedVk'] },
};

describe('ModuleResolutionError message', () => {
  test('names the call it could not bind', () => {
    const err = new ModuleResolutionError(CONTEXT, { kind: 'UnsupportedImplementation' });
    expect(err.message).toContain(CALLER);
    expect(err.message).toContain(CALLEE);
    expect(err.message).toContain('transfer');
    expect(err.message).toContain('Token');
  });

  test('every kind produces a non-empty, kind-specific explanation', () => {
    const failures = Object.values(ALL_FAILURES);
    const explanations = new Set<string>();
    for (const failure of failures) {
      const message = new ModuleResolutionError(CONTEXT, failure).message;
      expect(message.startsWith(`${CALL}\n\n`)).toEqual(true);
      const explanation = message.slice(CALL.length + 2);
      expect(explanation.length).toBeGreaterThan(1);
      explanations.add(explanation);
    }
    expect(explanations.size).toEqual(failures.length);
  });

  test('a key mismatch reports both digests', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'ImplementationMismatch',
      circuitId: 'transfer',
      expected: VK_A,
      actual: VK_B,
    });
    expect(err.message).toContain(VK_A);
    expect(err.message).toContain(VK_B);
  });

  test('a key mismatch with no fingerprint on the module says so', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'ImplementationMismatch',
      circuitId: 'transfer',
      actual: VK_B,
    });
    expect(err.message).toContain('no verifier key fingerprint');
    expect(err.message).toContain(VK_B);
  });

  test('an unreadable module names the tag and where it was, not a type mismatch', () => {
    const inResult = new ModuleResolutionError(CONTEXT, {
      kind: 'UnreadableModule',
      circuitId: 'transfer',
      unreadableTag: 'BagTag',
    });
    expect(inResult.message).toContain('BagTag');
    expect(inResult.message).toContain('result type');
    expect(inResult.message).not.toContain('does not implement');

    const inArgument = new ModuleResolutionError(CONTEXT, {
      kind: 'UnreadableModule',
      circuitId: 'transfer',
      unreadableTag: 'BagTag',
      argumentIndex: 1,
    });
    // messages count arguments from one
    expect(inArgument.message).toContain("argument 2 of circuit 'transfer'");
  });

  test('a malformed fingerprint is reported as such, not as a mismatch', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'MalformedVerifierKeyHash',
      circuitId: 'transfer',
      recorded: 'NOTAHASH',
    });
    expect(err.message).toContain('NOTAHASH');
    expect(err.message).toContain('64 lowercase hex digits');
    expect(err.message).not.toContain('on chain');
  });

  test('an incomplete module names the exports it lacks, not a mismatch', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'IncompleteModule',
      missing: ['circuitSignatures', 'expectedVk'],
    });
    expect(err.message).toContain('circuitSignatures, expectedVk');
    expect(err.message).toContain('before dynamic resolution');
    expect(err.message).not.toContain('on chain');
  });

  test('a conformance failure names the rule and, for arguments, the index', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'ArgumentType',
      argumentIndex: 2,
    });
    expect(err.message).toContain("argument 3 of circuit 'transfer' has a different type");
  });
});

describe('ModuleResolutionError layout', () => {
  const TRANSFER: InterfaceCircuitDeclaration = {
    argumentTypes: [
      { tag: 'Bytes', length: 32 },
      { tag: 'Uint', maxval: '18446744073709551615' },
    ],
    resultType: { tag: 'Boolean' },
  };

  test('the call is described first, one fact to a line', () => {
    expect(new ModuleResolutionError(CONTEXT, { kind: 'UnsupportedImplementation' }).message).toEqual(
      [
        "Cross-contract call to circuit 'transfer' could not be bound to an implementation.",
        '',
        `  caller:         ${CALLER}`,
        `  callee:         ${CALLEE}`,
        '  contract type:  Token',
        '',
        "The module provider has no binding for the callee's address.",
      ].join('\n'),
    );
  });

  test('the contract type is followed by where it was written, when the call site says', () => {
    const located = { ...CONTEXT, interfaceLocation: 'Caller.compact line 3 char 13' };
    expect(new ModuleResolutionError(located, { kind: 'OperationAbsent' }).message).toContain(
      '\n  contract type:  Token (Caller.compact line 3 char 13)\n',
    );
  });

  test('a differing result type shows the declared signature above the implemented one', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'ResultType',
      declared: TRANSFER,
      implemented: { ...TRANSFER, resultType: { tag: 'Field' } },
    });
    expect(err.message).toEqual(
      [
        CALL,
        '',
        'The module resolved for the callee does not implement contract type Token:',
        "circuit 'transfer' returns a different type.",
        '',
        '  declared:     transfer(Bytes<32>, Uint<64>): Boolean',
        '  implemented:  transfer(Bytes<32>, Uint<64>): Field',
      ].join('\n'),
    );
  });

  test('a differing argument is named by its position, counted from one', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'ArgumentType',
      argumentIndex: 1,
      declared: TRANSFER,
      implemented: {
        ...TRANSFER,
        argumentTypes: [
          { tag: 'Bytes', length: 32 },
          { tag: 'Uint', maxval: '255' },
        ],
      },
    });
    expect(err.message.slice(CALL.length)).toEqual(
      [
        '',
        '',
        'The module resolved for the callee does not implement contract type Token:',
        "argument 2 of circuit 'transfer' has a different type.",
        '',
        '  declared:     transfer(Bytes<32>, Uint<64>): Boolean',
        '  implemented:  transfer(Bytes<32>, Uint<8>): Boolean',
      ].join('\n'),
    );
  });

  test('a differing argument count shows both signatures', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'Arity',
      declared: TRANSFER,
      implemented: { ...TRANSFER, argumentTypes: [{ tag: 'Bytes', length: 32 }] },
    });
    expect(err.message).toContain("circuit 'transfer' takes a different number of arguments.");
    expect(err.message).toContain(
      '\n  declared:     transfer(Bytes<32>, Uint<64>): Boolean\n  implemented:  transfer(Bytes<32>): Boolean',
    );
  });

  test('a missing circuit lists what the module does provide', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'Existence',
      declared: TRANSFER,
      provided: ['balanceOf', 'mint'],
    });
    expect(err.message.slice(CALL.length)).toEqual(
      [
        '',
        '',
        'The module resolved for the callee does not implement contract type Token:',
        "circuit 'transfer' is missing.",
        '',
        '  declared:     transfer(Bytes<32>, Uint<64>): Boolean',
        "  implemented:  no circuit named 'transfer' (the module provides: balanceOf, mint)",
      ].join('\n'),
    );
  });

  test('a long list of provided circuits is cut short, and an empty one is said to be empty', () => {
    const provided = Array.from({ length: 11 }, (_unused, i) => `c${i}`);
    const failure = {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'Existence',
      declared: TRANSFER,
    } as const;
    expect(new ModuleResolutionError(CONTEXT, { ...failure, provided }).message).toContain(
      '(the module provides: c0, c1, c2, c3, c4, c5, c6, c7 and 3 more)',
    );
    expect(new ModuleResolutionError(CONTEXT, { ...failure, provided: [] }).message).toContain(
      "no circuit named 'transfer' (the module provides no circuits)",
    );
  });

  test('a circuit without a proof is marked as such', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'Provability',
      declared: TRANSFER,
      implemented: TRANSFER,
    });
    expect(err.message).toContain('\n  implemented:  transfer(Bytes<32>, Uint<64>): Boolean (not provable)');
  });

  test('named types that differ only inside are printed in full', () => {
    const point = (y: SignatureType): SignatureType => ({
      tag: 'Struct',
      name: 'Point',
      elements: [
        { name: 'x', type: { tag: 'Field' } },
        { name: 'y', type: y },
      ],
    });
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'origin',
      check: 'ResultType',
      declared: { argumentTypes: [], resultType: point({ tag: 'Field' }) },
      implemented: { argumentTypes: [], resultType: point({ tag: 'Boolean' }) },
    });
    expect(err.message).toContain(
      '\n  declared:     origin(): struct Point<x: Field, y: Field>\n  implemented:  origin(): struct Point<x: Field, y: Boolean>',
    );
  });

  test('a failure that carries no signatures still reads as a sentence', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'NonconformantImplementation',
      circuitId: 'transfer',
      check: 'Existence',
    });
    expect(err.message.endsWith("does not implement contract type Token:\ncircuit 'transfer' is missing.")).toEqual(true);
  });

  test('a key mismatch shows the two fingerprints one above the other', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'ImplementationMismatch',
      circuitId: 'transfer',
      expected: VK_A,
      actual: VK_B,
    });
    expect(err.message.endsWith(`\n\n  module:    ${VK_A}\n  on chain:  ${VK_B}`)).toEqual(true);
  });

  test('no line carries trailing whitespace', () => {
    for (const failure of Object.values(ALL_FAILURES)) {
      for (const line of new ModuleResolutionError(CONTEXT, failure).message.split('\n')) {
        expect(line).toEqual(line.trimEnd());
      }
    }
  });
});

describe('ModuleResolutionError shape', () => {
  test('is a CompactError and carries context and failure', () => {
    const failure: ModuleResolutionFailure = { kind: 'OperationAbsent' };
    const err = new ModuleResolutionError(CONTEXT, failure);
    expect(err).toBeInstanceOf(CompactError);
    expect(err.name).toEqual('ModuleResolutionError');
    expect(err.context).toEqual(CONTEXT);
    expect(err.failure).toEqual(failure);
  });

  test('the failure narrows on kind', () => {
    const err = new ModuleResolutionError(CONTEXT, {
      kind: 'ImplementationMismatch',
      circuitId: 'transfer',
      expected: VK_A,
      actual: VK_B,
    });
    // The throw is what makes this a type guard. Without narrowing, `actual` isn't on the union.
    if (err.failure.kind !== 'ImplementationMismatch') {
      throw new Error(`expected ImplementationMismatch, got ${err.failure.kind}`);
    }
    expect(err.failure.actual).toEqual(VK_B);
    expect(err.failure.circuitId).toEqual('transfer');
  });

  test('the causes that carry one are preserved', () => {
    const cause = new Error('chunk 42 failed');
    const err = new ModuleResolutionError(CONTEXT, { kind: 'ModuleLoadRejected', cause });
    if (err.failure.kind !== 'ModuleLoadRejected') {
      throw new Error(`expected ModuleLoadRejected, got ${err.failure.kind}`);
    }
    expect(err.failure.cause).toBe(cause);
  });
});

describe('ModuleResolutionError.is', () => {
  test('recognizes its own instances', () => {
    expect(ModuleResolutionError.is(new ModuleResolutionError(CONTEXT, { kind: 'OperationAbsent' }))).toEqual(true);
  });

  test('does not recognize other errors or non-objects', () => {
    expect(ModuleResolutionError.is(new CompactError('nope'))).toEqual(false);
    expect(ModuleResolutionError.is(new Error('nope'))).toEqual(false);
    expect(ModuleResolutionError.is(null)).toEqual(false);
    expect(ModuleResolutionError.is(undefined)).toEqual(false);
    expect(ModuleResolutionError.is('ModuleResolutionError')).toEqual(false);
    expect(ModuleResolutionError.is({})).toEqual(false);
  });

  test('recognizes an instance from another copy of the package', () => {
    // `instanceof` fails across realms and duplicate installs, so the check is structural.
    expect(ModuleResolutionError.is({ isModuleResolutionError: true })).toEqual(true);
  });
});
