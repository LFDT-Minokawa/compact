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
import { InterfaceCircuitDeclaration, SignatureType, formatSignature, formatSignatureType } from '../src/index.js';

const POINT: SignatureType = {
  tag: 'Struct',
  name: 'Point',
  elements: [
    { name: 'x', type: { tag: 'Field' } },
    { name: 'y', type: { tag: 'Field' } },
  ],
};
const COLOR: SignatureType = { tag: 'Enum', name: 'Color', elements: ['red', 'green'] };
const METERS: SignatureType = { tag: 'Alias', name: 'Meters', type: { tag: 'Uint', maxval: '18446744073709551615' } };
const TOKEN: SignatureType = {
  tag: 'Contract',
  name: 'Token',
  circuits: { balanceOf: { argumentTypes: [{ tag: 'Bytes', length: 32 }], resultType: METERS } },
};

describe('formatSignatureType', () => {
  test.each<[string, SignatureType]>([
    ['Boolean', { tag: 'Boolean' }],
    ['Field', { tag: 'Field' }],
    ['JubjubPoint', { tag: 'JubjubPoint' }],
    ['Accumulator', { tag: 'Accumulator' }],
    ['Uint<8>', { tag: 'Uint', maxval: '255' }],
    ['Uint<128>', { tag: 'Uint', maxval: '340282366920938463463374607431768211455' }],
    ['Uint<0..11>', { tag: 'Uint', maxval: '10' }],
    ['Uint<0..1>', { tag: 'Uint', maxval: '0' }],
    ['Bytes<32>', { tag: 'Bytes', length: 32 }],
    ['Opaque<"string">', { tag: 'Opaque', tsType: 'string' }],
    ['Vector<3, Field>', { tag: 'Vector', length: 3, type: { tag: 'Field' } }],
    ['[Field, Boolean]', { tag: 'Tuple', types: [{ tag: 'Field' }, { tag: 'Boolean' }] }],
    ['[]', { tag: 'Tuple', types: [] }],
    ['Point', POINT],
    ['Color', COLOR],
    ['Meters', METERS],
    ['Token', TOKEN],
    ['Vector<2, Point>', { tag: 'Vector', length: 2, type: POINT }],
  ])('prints %s as source writes it', (expected, type) => {
    expect(formatSignatureType(type)).toEqual(expected);
  });

  test.each<[string, SignatureType]>([
    ['struct Point<x: Field, y: Field>', POINT],
    ['Enum<Color, red, green>', COLOR],
    ['Meters = Uint<64>', METERS],
    ['contract Token<balanceOf(Bytes<32>): Meters = Uint<64>>', TOKEN],
  ])('expands a named type to %s on request', (expected, type) => {
    expect(formatSignatureType(type, true)).toEqual(expected);
  });
});

describe('formatSignature', () => {
  test('prints the circuit as a contract type declares it', () => {
    const transfer: InterfaceCircuitDeclaration = {
      argumentTypes: [{ tag: 'Bytes', length: 32 }, POINT],
      resultType: { tag: 'Tuple', types: [] },
    };
    expect(formatSignature('transfer', transfer)).toEqual('transfer(Bytes<32>, Point): []');
    expect(formatSignature('now', { argumentTypes: [], resultType: { tag: 'Field' } })).toEqual('now(): Field');
  });
});

describe('printing what an untrusted module supplied', () => {
  const junk = (value: unknown): SignatureType => value as SignatureType;

  test.each<[string, unknown]>([
    ['<unreadable>', undefined],
    ['<unreadable>', null],
    ['<unreadable>', 'Field'],
    ['<unreadable>', { tag: 7 }],
    ['<BagTag>', { tag: 'BagTag' }],
    ['Uint<<unreadable>>', { tag: 'Uint', maxval: 255 }],
    ['Uint<<unreadable>>', { tag: 'Uint', maxval: '-1' }],
    ['Bytes<<unreadable>>', { tag: 'Bytes' }],
    ['Vector<<unreadable>, <unreadable>>', { tag: 'Vector' }],
    ['<unreadable>', { tag: 'Tuple', types: 3 }],
    ['<unreadable>', { tag: 'Struct' }],
    ['<unreadable>', { tag: 'Enum', name: 4 }],
  ])('prints %s without throwing', (expected, value) => {
    expect(formatSignatureType(junk(value))).toEqual(expected);
  });

  test('a signature that is not one prints placeholders', () => {
    expect(formatSignature('f', junk(undefined) as unknown as InterfaceCircuitDeclaration)).toEqual(
      'f(<unreadable>): <unreadable>',
    );
  });

  test('a vector is never built to be printed', () => {
    expect(formatSignatureType({ tag: 'Vector', length: 2 ** 30, type: { tag: 'Field' } })).toEqual('Vector<1073741824, Field>');
  });

  test('a long tuple is cut short', () => {
    const types = Array.from({ length: 40 }, (): SignatureType => ({ tag: 'Field' }));
    expect(formatSignatureType({ tag: 'Tuple', types })).toEqual(`[${Array(16).fill('Field').join(', ')}, …]`);
  });

  test('a type nested without end is cut short', () => {
    let nested: SignatureType = { tag: 'Field' };
    for (let i = 0; i < 10_000; i += 1) {
      nested = { tag: 'Vector', length: 1, type: nested };
    }
    expect(formatSignatureType(nested).length).toBeLessThan(400);
    expect(formatSignatureType(nested)).toContain('…');
  });
});
