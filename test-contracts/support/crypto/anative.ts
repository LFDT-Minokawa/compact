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

/**
 * Values of every type with an anative component, for the fixtures that hash or
 * commit to them (`persistentCommit`, `transientCommit`, `transientHash`,
 * `hashToCurve`), and a check of how their circuits feed those values to the
 * hash gate.
 *
 * In ZKIR an anative value (a curve point, scalar or base field element other
 * than the native field) has to be encoded into native field values before a
 * hash gate can take it. The check reads the generated `.zkir` and requires the
 * gate's inputs to be exactly the opening (if any) followed by the value's
 * inputs, with each anative input replaced by the outputs of its `encode`.
 */

import { readFile } from 'node:fs/promises';

import {
    CompactTypeCurve25519Base,
    CompactTypeCurve25519Point,
    CompactTypeCurve25519Scalar,
    CompactTypeField,
    CompactTypeJubjubPoint,
    CompactTypeJubjubScalar,
    CompactTypeSecp256k1Base,
    CompactTypeSecp256k1Point,
    CompactTypeSecp256k1Scalar,
    CompactTypeSecp256r1Base,
    CompactTypeSecp256r1Point,
    CompactTypeSecp256r1Scalar,
    curve25519MulGenerator,
    ecMulGenerator,
    secp256k1MulGenerator,
    secp256r1MulGenerator,
    type CompactType,
} from '@midnightntwrk/compact-runtime-v1';
import { expect } from 'vitest';

/** The Compact struct `Mixed { a: Field, b: JubjubScalar, c: Secp256k1Point }`. */
export type Mixed = {
    a: bigint;
    b: bigint;
    c: ReturnType<typeof secp256k1MulGenerator>;
};

// The runtime has no struct descriptor to build on, and hashing reads only the
// alignment and the field-aligned value, which for a struct are its fields' in
// order.
const CompactTypeMixed = {
    alignment: () => [
        ...CompactTypeField.alignment(),
        ...CompactTypeJubjubScalar.alignment(),
        ...CompactTypeSecp256k1Point.alignment(),
    ],
    toValue: (x: Mixed) => [
        ...CompactTypeField.toValue(x.a),
        ...CompactTypeJubjubScalar.toValue(x.b),
        ...CompactTypeSecp256k1Point.toValue(x.c),
    ],
} as unknown as CompactType<Mixed>;

export type AnativeCase = {
    /** Suffix of the fixture's circuit for this type, e.g. `jubjub_point`. */
    name: string;
    descriptor: CompactType<any>;
    /** Two different values of the type. */
    values: readonly [unknown, unknown];
};

// Scalars and base field elements large enough to have bytes in every limb of
// their encoding, and below every modulus they are checked against.
const big = (bits: bigint) => 2n ** bits + 0x123456789abcdefn;

/** Field as the control, each anative type, and a struct mixing the two. */
export const ANATIVE_CASES: readonly AnativeCase[] = [
    { name: 'field', descriptor: CompactTypeField, values: [5n, 6n] },
    {
        name: 'jubjub_point',
        descriptor: CompactTypeJubjubPoint,
        values: [ecMulGenerator(7n), ecMulGenerator(8n)],
    },
    {
        name: 'jubjub_scalar',
        descriptor: CompactTypeJubjubScalar,
        values: [big(250n), big(250n) + 1n],
    },
    {
        name: 'secp256k1_point',
        descriptor: CompactTypeSecp256k1Point,
        values: [secp256k1MulGenerator(7n), secp256k1MulGenerator(8n)],
    },
    {
        name: 'secp256k1_scalar',
        descriptor: CompactTypeSecp256k1Scalar,
        values: [big(255n), big(255n) + 1n],
    },
    {
        name: 'secp256k1_base',
        descriptor: CompactTypeSecp256k1Base,
        values: [big(255n), big(255n) + 1n],
    },
    {
        name: 'secp256r1_point',
        descriptor: CompactTypeSecp256r1Point,
        values: [secp256r1MulGenerator(7n), secp256r1MulGenerator(8n)],
    },
    {
        name: 'secp256r1_scalar',
        descriptor: CompactTypeSecp256r1Scalar,
        values: [big(255n), big(255n) + 1n],
    },
    {
        name: 'secp256r1_base',
        descriptor: CompactTypeSecp256r1Base,
        values: [big(255n), big(255n) + 1n],
    },
    {
        name: 'curve25519_point',
        descriptor: CompactTypeCurve25519Point,
        values: [curve25519MulGenerator(7n), curve25519MulGenerator(8n)],
    },
    {
        name: 'curve25519_scalar',
        descriptor: CompactTypeCurve25519Scalar,
        values: [big(251n), big(251n) + 1n],
    },
    {
        name: 'curve25519_base',
        descriptor: CompactTypeCurve25519Base,
        values: [big(254n), big(254n) + 1n],
    },
    {
        name: 'mixed',
        descriptor: CompactTypeMixed,
        values: [
            { a: 1n, b: big(250n), c: secp256k1MulGenerator(7n) },
            { a: 1n, b: big(250n) + 1n, c: secp256k1MulGenerator(7n) },
        ] satisfies [Mixed, Mixed],
    },
];

type ZkirInstruction = {
    op: string;
    input?: string;
    inputs?: string[];
    outputs?: string[];
    alignment?: unknown[];
};
type Zkir = {
    inputs: { name: string; type: string }[];
    instructions: ZkirInstruction[];
};

/** Reads the `.zkir` generated for `circuit` by the fixture at `fixtureUrl`. */
export async function readZkir(
    fixtureUrl: string,
    circuit: string,
): Promise<Zkir> {
    return JSON.parse(
        await readFile(
            new URL(`./.build/zkir/${circuit}.zkir`, fixtureUrl),
            'utf8',
        ),
    );
}

const NATIVE = 'Scalar<BLS12-381>';
const BYTES_32 = { tag: 'atom', value: { tag: 'bytes', length: 32 } };

/**
 * Checks the one `op` gate of a circuit whose parameters are a value and then,
 * if `openingInputs` is not zero, an opening that takes that many inputs.
 *
 * The gate must take the opening first and then the value, every anative part
 * of the value through its `encode`. A `persistent_hash` gate's alignment must
 * also be the opening's, `Bytes<32>`, followed by the runtime's alignment for
 * the value's type, `valueDescriptor`.
 */
export function expectEncodedHashInputs(
    zkir: Zkir,
    op: string,
    openingInputs: number,
    valueDescriptor?: CompactType<any>,
): void {
    const split = zkir.inputs.length - openingInputs;
    const value = zkir.inputs.slice(0, split);
    const opening = zkir.inputs.slice(split);
    const encodings = new Map(
        zkir.instructions
            .filter((i) => i.op === 'encode')
            .map((i) => [i.input, i.outputs]),
    );
    const expected = [
        ...opening.map((i) => i.name),
        ...value.flatMap((i) =>
            i.type === NATIVE
                ? [i.name]
                : (encodings.get(i.name) ?? [`${i.name} (not encoded)`]),
        ),
    ];

    const gates = zkir.instructions.filter((i) => i.op === op);
    expect(gates).toHaveLength(1);
    expect(gates[0].inputs).toEqual(expected);
    if (valueDescriptor) {
        expect(gates[0].alignment).toEqual([
            BYTES_32,
            ...valueDescriptor.alignment(),
        ]);
    }
}
