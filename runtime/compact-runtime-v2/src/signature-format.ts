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

// Prints circuit signatures for error messages. Some of them come from a module this runtime didn't
// compile, so every field is read as `unknown` and nothing here may throw.

import { InterfaceCircuitDeclaration, SignatureType } from './interface-descriptor.js';

const UNREADABLE = '<unreadable>';

// Past these, an ellipsis: a hostile signature shouldn't overflow the stack or flood the message.
const MAX_DEPTH = 16;
const MAX_ELEMENTS = 16;

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined;

const asArray = (value: unknown): readonly unknown[] | undefined => (Array.isArray(value) ? value : undefined);

const asText = (value: unknown): string => (typeof value === 'string' ? value : UNREADABLE);

const listOf = (items: readonly unknown[], format: (item: unknown) => string): string => {
  const shown = items.slice(0, MAX_ELEMENTS).map(format);
  return (items.length > MAX_ELEMENTS ? [...shown, '…'] : shown).join(', ');
};

// As the compiler prints it: `Uint<n>` for a power-of-two bound, otherwise a range with an exclusive end.
const formatUint = (maxval: unknown): string => {
  if (typeof maxval !== 'string' || !/^\d+$/.test(maxval)) {
    return `Uint<${UNREADABLE}>`;
  }
  const bound = BigInt(maxval) + 1n;
  const bits = bound.toString(2).length - 1;
  return bits > 0 && bound === 1n << BigInt(bits) ? `Uint<${bits}>` : `Uint<0..${bound}>`;
};

const formatCircuits = (circuits: unknown, depth: number): string => {
  const byName = asRecord(circuits);
  return byName === undefined
    ? UNREADABLE
    : listOf(Object.keys(byName), (name) => formatCircuitSignature(asText(name), byName[name as string], true, depth + 1));
};

const formatType = (type: unknown, expanded: boolean, depth: number): string => {
  const t = asRecord(type);
  if (t === undefined || typeof t.tag !== 'string') {
    return UNREADABLE;
  }
  if (depth > MAX_DEPTH) {
    return '…';
  }
  const inner = (u: unknown): string => formatType(u, expanded, depth + 1);
  switch (t.tag as SignatureType['tag']) {
    case 'Boolean':
    case 'Field':
    case 'JubjubScalar':
    case 'JubjubPoint':
    case 'Secp256k1Base':
    case 'Secp256k1Scalar':
    case 'Secp256k1Point':
    case 'Secp256r1Base':
    case 'Secp256r1Scalar':
    case 'Secp256r1Point':
    case 'Curve25519Base':
    case 'Curve25519Scalar':
    case 'Curve25519Point':
    case 'Accumulator':
      return t.tag;
    case 'Uint':
      return formatUint(t.maxval);
    case 'Bytes':
      return `Bytes<${typeof t.length === 'number' ? t.length : UNREADABLE}>`;
    case 'Opaque':
      return `Opaque<${JSON.stringify(asText(t.tsType))}>`;
    case 'Vector':
      return `Vector<${typeof t.length === 'number' ? t.length : UNREADABLE}, ${inner(t.type)}>`;
    case 'Tuple': {
      const types = asArray(t.types);
      return types === undefined ? UNREADABLE : `[${listOf(types, inner)}]`;
    }
    case 'Enum': {
      const elements = asArray(t.elements);
      return expanded && elements !== undefined ? `Enum<${asText(t.name)}, ${listOf(elements, asText)}>` : asText(t.name);
    }
    case 'Struct': {
      const elements = asArray(t.elements);
      return expanded && elements !== undefined
        ? `struct ${asText(t.name)}<${listOf(elements, (e) => `${asText(asRecord(e)?.name)}: ${inner(asRecord(e)?.type)}`)}>`
        : asText(t.name);
    }
    case 'Alias':
      return expanded ? `${asText(t.name)} = ${inner(t.type)}` : asText(t.name);
    case 'Contract':
      return expanded ? `contract ${asText(t.name)}<${formatCircuits(t.circuits, depth)}>` : asText(t.name);
    default:
      // a tag from a newer compiler
      return `<${t.tag}>`;
  }
};

/** Named types (struct, enum, `new type`, contract) print as the name alone unless `expanded`. */
export const formatSignatureType = (type: SignatureType, expanded = false): string => formatType(type, expanded, 0);

function formatCircuitSignature(name: string, signature: unknown, expanded: boolean, depth: number): string {
  const s = asRecord(signature);
  const argumentTypes = asArray(s?.argumentTypes);
  const args = argumentTypes === undefined ? UNREADABLE : listOf(argumentTypes, (t) => formatType(t, expanded, depth));
  return `${name}(${args}): ${formatType(s?.resultType, expanded, depth)}`;
}

export const formatSignature = (circuitId: string, signature: InterfaceCircuitDeclaration, expanded = false): string =>
  formatCircuitSignature(circuitId, signature, expanded, 0);
