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

import * as ocrt from '@midnightntwrk/onchain-runtime-v5';
import { CircuitId } from './circuit-context.js';
import { ConformanceViolation, UnreadableSignature } from './conformance.js';
import { CompactError } from './error.js';
import { InterfaceCircuitDeclaration } from './interface-descriptor.js';
import { Module } from './module.js';
import { formatSignature } from './signature-format.js';
import { VerifierKeyHash } from './verifier-key-hash.js';

/**
 * The reason a call could not be bound to an implementation. Raised by the runtime, never
 * constructed by an application. A payload rather than an error subclass, so it survives an
 * application re-throwing through its own error type.
 */
export type ModuleResolutionFailure =
  /** The circuit context carries no module provider. */
  | { readonly kind: 'ModuleProviderAbsent' }
  /** The contract deployed at the callee's address has no operation for this
   *  circuit, or its operation carries no verifier key. */
  | { readonly kind: 'OperationAbsent' }
  /** The provider returned `undefined`: the application has no binding for this
   *  address. */
  | { readonly kind: 'UnsupportedImplementation' }
  /** `resolve` threw, or returned something that is neither a thunk nor
   *  `undefined`. A defect in the provider. */
  | { readonly kind: 'ProviderThrew'; readonly cause: unknown }
  /** The resolved module does not implement the caller's contract type.
   *  `check` names the rule that failed. */
  | ({ readonly kind: 'NonconformantImplementation' } & ConformanceViolation & ConformanceEvidence)
  /** The module's signatures use a type constructor this runtime doesn't know, so it can't be
   *  compared. See {@link UnreadableSignature}. */
  | ({ readonly kind: 'UnreadableModule' } & UnreadableSignature)
  /** The module's recorded fingerprint for this circuit is not a verifier key hash. A defect in the
   *  module's build. */
  | {
      readonly kind: 'MalformedVerifierKeyHash';
      readonly circuitId: CircuitId;
      /** What the module recorded, verbatim. */
      readonly recorded: string;
    }
  /** The module's verifier key hash for this circuit disagrees with the deployed one. `expected` is
   *  absent when the module has no `expectedVk` entry for the circuit. */
  | {
      readonly kind: 'ImplementationMismatch';
      readonly circuitId: CircuitId;
      readonly expected?: VerifierKeyHash;
      readonly actual: VerifierKeyHash;
    }
  /** Awaiting the thunk rejected; `cause` is what it rejected with. */
  | { readonly kind: 'ModuleLoadRejected'; readonly cause: unknown }
  /** The thunk resolved to something without the exports resolution reads. A module built before
   *  dynamic resolution has a `Contract` and none of the tables. */
  | { readonly kind: 'IncompleteModule'; readonly missing: readonly (keyof Module)[] };

export type ConformanceEvidence = {
  readonly declared?: InterfaceCircuitDeclaration;
  readonly implemented?: InterfaceCircuitDeclaration;
  /** Set in place of `implemented` when the module has no such circuit: the circuits it does have. */
  readonly provided?: readonly CircuitId[];
};

/** Which call failed, and through which contract type. */
export type ModuleResolutionContext = {
  readonly calleeAddress: ocrt.ContractAddress;
  readonly calleeCircuitId: CircuitId;
  /** The caller's local name for the contract type. Nothing on the callee's side is matched against
   *  it, since it has no name to offer. */
  readonly interfaceName: string;
  /** Where the caller's source wrote that contract type. Two can share a name; this tells them apart. */
  readonly interfaceLocation?: string;
  readonly callerAddress: ocrt.ContractAddress;
};

// Messages count arguments from one; `argumentIndex` counts from zero.
const argumentNumber = (argumentIndex: number): number => argumentIndex + 1;

const describeConformance = (failure: ConformanceViolation): string => {
  switch (failure.check) {
    case 'Existence':
      return `circuit '${failure.circuitId}' is missing`;
    case 'Provability':
      return `circuit '${failure.circuitId}' is not among the module's provable circuits, so it has no proof to match the call`;
    case 'Arity':
      return `circuit '${failure.circuitId}' takes a different number of arguments`;
    case 'ArgumentType':
      return `argument ${argumentNumber(failure.argumentIndex ?? 0)} of circuit '${failure.circuitId}' has a different type`;
    case 'ResultType':
      return `circuit '${failure.circuitId}' returns a different type`;
    default: {
      const exhaustive: never = failure.check;
      throw new CompactError(`unhandled conformance check ${JSON.stringify(exhaustive)}`);
    }
  }
};

const table = (rows: readonly (readonly [string, string])[]): string => {
  const width = Math.max(...rows.map(([label]) => label.length)) + 1;
  return rows.map(([label, value]) => `  ${`${label}:`.padEnd(width)}  ${value}`).join('\n');
};

const MAX_LISTED_CIRCUITS = 8;

const listCircuits = (circuitIds: readonly CircuitId[]): string =>
  circuitIds.length <= MAX_LISTED_CIRCUITS
    ? circuitIds.join(', ')
    : `${circuitIds.slice(0, MAX_LISTED_CIRCUITS).join(', ')} and ${circuitIds.length - MAX_LISTED_CIRCUITS} more`;

const describeSignatures = (failure: ConformanceViolation & ConformanceEvidence): string | undefined => {
  if (failure.declared === undefined) {
    return undefined;
  }
  const { circuitId, declared, implemented } = failure;
  if (implemented === undefined) {
    const provided = failure.provided ?? [];
    return table([
      ['declared', formatSignature(circuitId, declared)],
      [
        'implemented',
        `no circuit named '${circuitId}' ` +
          (provided.length === 0 ? '(the module provides no circuits)' : `(the module provides: ${listCircuits(provided)})`),
      ],
    ]);
  }
  const suffix = failure.check === 'Provability' ? ' (not provable)' : '';
  const byName: readonly [string, string] = [formatSignature(circuitId, declared), formatSignature(circuitId, implemented)];
  // If the two read alike by name, the difference is inside a named type, so print both in full.
  const [declaredText, implementedText] =
    byName[0] === byName[1] && failure.check !== 'Provability'
      ? [formatSignature(circuitId, declared, true), formatSignature(circuitId, implemented, true)]
      : byName;
  return table([
    ['declared', declaredText],
    ['implemented', implementedText + suffix],
  ]);
};

const describeFailure = (context: ModuleResolutionContext, failure: ModuleResolutionFailure): string => {
  switch (failure.kind) {
    case 'ModuleProviderAbsent':
      return 'The circuit context carries no module provider.';
    case 'OperationAbsent':
      return (
        "The contract deployed at the callee's address has no operation for this circuit, or its " +
        'operation carries no verifier key.'
      );
    case 'UnsupportedImplementation':
      return "The module provider has no binding for the callee's address.";
    case 'ProviderThrew':
      return 'The module provider threw, or returned something that is neither a thunk nor undefined.';
    case 'NonconformantImplementation': {
      const signatures = describeSignatures(failure);
      return (
        `The module resolved for the callee does not implement contract type ${context.interfaceName}:\n` +
        `${describeConformance(failure)}.` +
        (signatures === undefined ? '' : `\n\n${signatures}`)
      );
    }
    case 'UnreadableModule':
      return (
        `The module resolved for the callee uses a type constructor this runtime does not know, ` +
        `'${failure.unreadableTag}', in ` +
        (failure.argumentIndex === undefined
          ? `the result type of circuit '${failure.circuitId}'`
          : `argument ${argumentNumber(failure.argumentIndex)} of circuit '${failure.circuitId}'`) +
        '.\nThe module was probably built by a newer compiler.'
      );
    case 'MalformedVerifierKeyHash':
      return (
        `The module resolved for the callee records '${failure.recorded}' as the verifier key ` +
        `fingerprint for circuit '${failure.circuitId}', which is not 64 lowercase hex digits.`
      );
    case 'ImplementationMismatch':
      return (
        `The module resolved for the callee is not the code deployed at the callee's address:\n` +
        `the verifier key fingerprints for circuit '${failure.circuitId}' differ.\n\n` +
        table([
          ['module', failure.expected ?? 'no verifier key fingerprint for this circuit'],
          ['on chain', failure.actual],
        ])
      );
    case 'ModuleLoadRejected':
      return 'Loading the module resolved for the callee rejected.';
    case 'IncompleteModule':
      return (
        `The module resolved for the callee does not export ${failure.missing.join(', ')}.\n` +
        'It was built before dynamic resolution.'
      );
    default: {
      const exhaustive: never = failure;
      throw new CompactError(`unhandled resolution failure ${JSON.stringify(exhaustive)}`);
    }
  }
};

const describeCall = (context: ModuleResolutionContext): string =>
  `Cross-contract call to circuit '${context.calleeCircuitId}' could not be bound to an implementation.\n\n` +
  table([
    ['caller', context.callerAddress],
    ['callee', context.calleeAddress],
    [
      'contract type',
      context.interfaceLocation === undefined ? context.interfaceName : `${context.interfaceName} (${context.interfaceLocation})`,
    ],
  ]);

/** A cross-contract call that could not be bound to an implementation. Switch on `failure.kind`. */
export class ModuleResolutionError extends CompactError {
  readonly isModuleResolutionError = true;

  constructor(
    readonly context: ModuleResolutionContext,
    readonly failure: ModuleResolutionFailure,
  ) {
    super(`${describeCall(context)}\n\n${describeFailure(context, failure)}`);
    this.name = 'ModuleResolutionError';
  }

  /** Recognizes instances across copies of the package; see {@link CompactError.is} for why. */
  static is(u: unknown): u is ModuleResolutionError {
    return typeof u === 'object' && u !== null && (u as { isModuleResolutionError?: unknown }).isModuleResolutionError === true;
  }
}
