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

import * as ocrt from '@midnightntwrk/onchain-runtime-v5';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { sha512 as nobleSha512 } from '@noble/hashes/sha2.js';
import { jubjub } from '@noble/curves/misc.js';
import { hexToBytes } from '@noble/hashes/utils.js';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { p256 } from '@noble/curves/nist.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import {
  CURVE25519_BASE_MODULUS,
  CURVE25519_SCALAR_MODULUS,
  FIELD_MODULUS,
  SECP256K1_BASE_MODULUS,
  SECP256K1_SCALAR_MODULUS,
  SECP256R1_BASE_MODULUS,
  SECP256R1_SCALAR_MODULUS,
} from './constants.js';
import { PartialProofData } from './proof-data.js';
import { innerProofParams } from './inner-proof-params.js';
import {
  Accumulator,
  CompactType,
  CompactTypeJubjubPoint,
  Curve25519Point,
  JubjubPoint,
  Secp256k1Point,
  Secp256r1Point,
  toBinaryRepr,
} from './compact-types.js';
import {
  curve25519FromProjective,
  curve25519ToProjective,
  secp256k1FromProjective,
  secp256k1ToProjective,
  secp256r1FromProjective,
  secp256r1ToProjective,
} from './utils.js';
import { CompactError } from './error.js';

/**
 * Field addition
 * returns the result of adding x and y, wrapping if necessary
 * x and y are assumed to be values in the range [0, FIELD_MODULUS)
 */
export function addField(x: bigint, y: bigint): bigint {
  const t = x + y;
  // effectively mod(x + y, FIELD_MODULUS) for x and y in the assumed range
  // (x + y) % FIELD_MODULUS would also work but would likely be more expensive
  return t < FIELD_MODULUS ? t : t - FIELD_MODULUS;
}

/**
 * Field subtraction
 * returns the result of subtracting y from x, wrapping if necessary
 * x and y are assumed to be values in the range [0, FIELD_MODULUS)
 */
export function subField(x: bigint, y: bigint): bigint {
  // effectively mod(x - y, FIELD_MODULUS) for x and y in the assumed range
  // NB: JavaScript % implements remainder rather than modulus, so
  // (x - y) % FIELD_MODULUS would return an incorrect value for negative values of x - y.
  // also, any implementation involving % would likely be more expensive
  const t = x - y;
  return t >= 0n ? t : t + FIELD_MODULUS;
}

/**
 * Field multiplication
 * returns the result of multipying x and y, wrapping if necessary
 * x and y are assumed to be values in the range [0, FIELD_MODULUS)
 */
export function mulField(x: bigint, y: bigint): bigint {
  // effectively mod(x * y, FIELD_MODULUS) for x and y in the assumed range
  // (although JavaScript % implements remainder rather than modulo, remainder
  // and modulo coincide for nonnegative inputs)
  return (x * y) % FIELD_MODULUS;
}

/**
 * The Compact builtin `transientHash` function
 *
 * This function is a circuit-efficient compression function from arbitrary
 * data to field elements, which is not guaranteed to persist between upgrades.
 * It should not be used to derive state data, but can be used for consistency
 * checks.
 */
export function transientHash<A>(rtType: CompactType<A>, value: A): bigint {
  return ocrt.valueToBigInt(ocrt.transientHash(rtType.alignment(), rtType.toValue(value)));
}

/**
 * The Compact builtin `transientCommit` function
 *
 * This function is a circuit-efficient commitment function from arbitrary
 * values representable in Compact, and a field element commitment opening, to
 * field elements, which is not guaranteed to persist between
 * upgrades. It should not be used to derive state data, but can be used for
 * consistency checks.
 *
 * @throws If `opening` is out of range for field elements
 */
export function transientCommit<A>(rtType: CompactType<A>, value: A, opening: bigint): bigint {
  return ocrt.valueToBigInt(ocrt.transientCommit(rtType.alignment(), rtType.toValue(value), ocrt.bigIntToValue(opening)));
}

/**
 * The Compact builtin `persistentHash` function
 *
 * This function is a non-circuit-optimised hash function for mostly arbitrary
 * data. It is guaranteed to persist between upgrades, with the exception of
 * devnet. It *should* be used to derive state data, and not for consistency
 * checks where avoidable.
 *
 * Note that data containing `Opaque` elements *may* throw runtime errors, and
 * cannot be relied upon as a consistent representation.
 *
 * @throws If `rtType` encodes a type containing Compact 'Opaque' types
 */
export function persistentHash<A>(rtType: CompactType<A>, value: A): Uint8Array {
  const wrapped = ocrt.persistentHash(rtType.alignment(), rtType.toValue(value))[0];
  const res = new Uint8Array(32);
  res.set(wrapped, 0);
  return res;
}

/**
 * The Compact builtin `persistentCommit` function
 *
 * This function is a non-circuit-optimised commitment function from arbitrary
 * values representable in Compact, and a 256-bit bytestring opening, to a
 * 256-bit bytestring. It is guaranteed to persist between upgrades. It
 * *should* be used to derive state data, and not for consistency checks where
 * avoidable.
 *
 * Note that data containing `Opaque` elements *may* throw runtime errors, and
 * cannot be relied upon as a consistent representation.
 *
 * @throws If `rtType` encodes a type containing Compact 'Opaque' types, or
 * `opening` is not 32 bytes long
 */
export function persistentCommit<A>(rtType: CompactType<A>, value: A, opening: Uint8Array): Uint8Array {
  if (opening.length != 32) {
    throw new CompactError('Expected 32-byte string');
  }
  const wrapped = ocrt.persistentCommit(rtType.alignment(), rtType.toValue(value), [opening])[0];
  const res = new Uint8Array(32);
  res.set(wrapped, 0);
  return res;
}

/**
 * The Compact builtin `degradeToTransient` function
 *
 * This function "degrades" the output of a {@link persistentHash} or
 * {@link persistentCommit} to a field element, which can then be used in
 * {@link transientHash} or {@link transientCommit}.
 *
 * @throws If `x` is not 32 bytes long
 */
export function degradeToTransient(x: Uint8Array): bigint {
  if (x.length != 32) {
    throw new CompactError('Expected 32-byte string');
  }
  return ocrt.valueToBigInt(ocrt.degradeToTransient([x]));
}

/**
 * The Compact builtin `upgradeFromTransient` function
 *
 * This function "upgrades" the output of a {@link transientHash} or
 * {@link transientCommit} to 256-bit byte string, which can then be used in
 * {@link persistentHash} or {@link persistentCommit}.
 *
 * @throws If `x` is not a valid field element
 */
export function upgradeFromTransient(x: bigint): Uint8Array {
  const wrapped = ocrt.upgradeFromTransient(ocrt.bigIntToValue(x))[0];
  const res = new Uint8Array(32);
  res.set(wrapped, 0);
  return res;
}

/**
 * The Compact builtin `keccak256` function
 *
 * Hashes `value` using Keccak-256 and returns the 32-byte digest.
 *
 * @throws If `rtType` encodes a type containing Compact 'Opaque' types
 */
export function keccak256<A>(rtType: CompactType<A>, value: A): Uint8Array {
  return keccak_256(toBinaryRepr(rtType, value));
}

/**
 * The Compact builtin `sha512` function
 *
 * Hashes `value` using sha-512 and returns the 64-byte digest.
 *
 * @throws If `rtType` encodes a type containing Compact `Opaque` types
 */
export function sha512<A>(rtType: CompactType<A>, value: A): Uint8Array {
  return nobleSha512(toBinaryRepr(rtType, value));
}

/**
 * The Compact builtin `jubjubPointX` function
 *
 * This function extracts the x-coordinate of a Compact `JubjubPoint`.
 */
export function jubjubPointX(pt: JubjubPoint): bigint {
  return pt.x;
}

/**
 * The Compact builtin `jubjubPointY` function
 *
 * This function extracts the y-coordinate of a Compact `JubjubPoint`.
 */
export function jubjubPointY(pt: JubjubPoint): bigint {
  return pt.y;
}

/**
 * The Compact builtin `constructJubjubPoint` function
 *
 * This function constructs a Compact `JubjubPoint` from the x- and
 * y-coordinates.  The coordinates must be a point on the curve and in the
 * Jubjub prime-order subgroup.
 */
export function constructJubjubPoint(x: bigint, y: bigint): JubjubPoint {
  // Before version 2.5.0, `fromAffine` allowed coordinates up to 2^256 without
  // reducing them, and we return x and y as given.
  if (x < 0n || x >= FIELD_MODULUS || y < 0n || y >= FIELD_MODULUS) {
    throw new CompactError('coordinates are not in the range of a Field');
  }
  let point;
  try {
    point = jubjub.Point.fromAffine({ x, y });
    // `assertValidity` rejects the identity (`default<JubjubPoint>`).
    if (!point.is0()) point.assertValidity();
  } catch {
    throw new CompactError('coordinates are not a point on the Jubjub curve');
  }
  if (!point.isTorsionFree()) {
    throw new CompactError('coordinates are not in the Jubjub prime-order subgroup');
  }
  return { x, y };
}

/**
 * The Compact builtin `hashToCurve` function
 *
 * This function maps arbitrary values representable in Compact to elliptic
 * curve points in the proof system's embedded curve.
 *
 * Outputs are guaranteed to have unknown discrete logarithm with respect to
 * the group base, and any other output, but are not guaranteed to be unique (a
 * given input can be proven correct for multiple outputs).
 *
 * Inputs of different types may have the same output, if they have the same
 * field-aligned binary representation.
 */
export function hashToCurve<A>(rtType: CompactType<A>, x: A): JubjubPoint {
  return CompactTypeJubjubPoint.fromValue(ocrt.hashToCurve(rtType.alignment(), rtType.toValue(x)));
}

/**
 * The Compact builtin `ecAdd` function
 *
 * This function add two elliptic curve points (in multiplicative notation)
 */
export function ecAdd(a: JubjubPoint, b: JubjubPoint): JubjubPoint {
  return CompactTypeJubjubPoint.fromValue(ocrt.ecAdd(CompactTypeJubjubPoint.toValue(a), CompactTypeJubjubPoint.toValue(b)));
}

/**
 * The Compact builtin `ecNeg` function
 *
 * This function negates an elliptic curve point. On the JubJub twisted
 * Edwards curve, the negation of (x, y) is (-x, y).
 */
export function ecNeg(a: JubjubPoint): JubjubPoint {
  return constructJubjubPoint(a.x === 0n ? 0n : FIELD_MODULUS - a.x, a.y);
}

/**
 * The Compact builtin `ecMul` function
 *
 * This function multiplies an elliptic curve point by a scalar (in
 * multiplicative notation)
 */
export function ecMul(a: JubjubPoint, b: bigint): JubjubPoint {
  return CompactTypeJubjubPoint.fromValue(ocrt.ecMul(CompactTypeJubjubPoint.toValue(a), ocrt.bigIntToValue(b)));
}

/**
 * The Compact builtin `ecMulGenerator` function
 *
 * This function multiplies the primary group generator of the embedded curve
 * by a scalar (in multiplicative notation)
 */
export function ecMulGenerator(b: bigint): JubjubPoint {
  return CompactTypeJubjubPoint.fromValue(ocrt.ecMulGenerator(ocrt.bigIntToValue(b)));
}

// ==== Foreign field arithmetic
// -- Secp256k1Base
/**
 * Secp256k1 base field addition
 *
 * This function returns x + y in the secp256k1 base field (modulo
 * SECP256K1_BASE_MODULUS).
 */
export function secp256k1BaseAdd(x: bigint, y: bigint): bigint {
  const t = x + y;
  return t < SECP256K1_BASE_MODULUS ? t : t - SECP256K1_BASE_MODULUS;
}

/**
 * Secp256k1 base field negation
 *
 * This function returns the negation of x in the secp256k1 base field.  That
 * is, a value y such that x + y = 0 (modulo SECP256K1_BASE_MODULUS).  x is
 * assumed to be in the range [0, SECP256K1_BASE_MODULUS).
 */
export function secp256k1BaseNeg(x: bigint): bigint {
  return x == 0n ? x : SECP256K1_BASE_MODULUS - x;
}

/**
 * Secp256k1 base field subtraction
 *
 * This function returns x - y in the secp256k1 base field (modulo
 * SECP256K1_BASE_MODULUS).
 */
export function secp256k1BaseSub(x: bigint, y: bigint): bigint {
  const t = x - y;
  return t >= 0n ? t : t + SECP256K1_BASE_MODULUS;
}

/**
 * Secp256k1 base field multiplication
 *
 * This function returns x * y in the secp256k1 base field (modulo
 * SECP256K1_BASE_MODULUS).
 */
export function secp256k1BaseMul(x: bigint, y: bigint): bigint {
  return (x * y) % SECP256K1_BASE_MODULUS;
}

/**
 * Secp256k1 base field inverse
 *
 * This function returns the multiplicative inverse of x in the secp256k1 base
 * field.  That is, a value y such that x * y = 1 (modulo SECP256K1_BASE_MODULUS).
 * x is assumed to be in the range (0, SECP256K1_BASE_MODULUS).
 */
export function secp256k1BaseInv(x: bigint): bigint {
  if (x === 0n) {
    throw new CompactError('secp256k1 base field has no inverse for 0');
  }
  return secp256k1.Point.Fp.inv(x);
}

// -- Secp256k1Scalar
/**
 * Secp256k1 scalar field addition
 *
 * This function returns x + y in the secp256k1 scalar field (modulo
 * SECP256K1_SCALAR_MODULUS).
 */
export function secp256k1ScalarAdd(x: bigint, y: bigint): bigint {
  const t = x + y;
  return t < SECP256K1_SCALAR_MODULUS ? t : t - SECP256K1_SCALAR_MODULUS;
}

/**
 * Secp256k1 scalar field negation
 *
 * This function returns the negation of x in the secp256k1 scalar field.  That
 * is, a value y such that x + y = 0 (modulo SECP256K1_SCALAR_MODULUS).  x is
 * assumed to be in the range [0, SECP256K1_SCALAR_MODULUS).
 */
export function secp256k1ScalarNeg(x: bigint): bigint {
  return x == 0n ? x : SECP256K1_SCALAR_MODULUS - x;
}

/**
 * Secp256k1 scalar field subtraction
 *
 * This function returns x - y in the secp256k1 scalar field (modulo
 * SECP256K1_SCALAR_MODULUS).
 */
export function secp256k1ScalarSub(x: bigint, y: bigint): bigint {
  const t = x - y;
  return t >= 0n ? t : t + SECP256K1_SCALAR_MODULUS;
}

/**
 * Secp256k1 scalar field multiplication
 *
 * This function returns x * y in the secp256k1 scalar field (modulo
 * SECP256K1_SCALAR_MODULUS).
 */
export function secp256k1ScalarMul(x: bigint, y: bigint): bigint {
  return (x * y) % SECP256K1_SCALAR_MODULUS;
}

/**
 * Secp256k1 scalar field inverse
 *
 * This function returns the multiplicative inverse of x in the secp256k1 scalar
 * field.  That is, a value y such that x * y = 1 (modulo
 * SECP256K1_SCALAR_MODULUS).  x is assumed to be in the range
 * (0, SECP256K1_SCALAR_MODULUS).
 */
export function secp256k1ScalarInv(x: bigint): bigint {
  if (x === 0n) {
    throw new CompactError('secp256k1 scalar field has no inverse for 0');
  }
  return secp256k1.Point.Fn.inv(x);
}

// -- Secp256r1Base
/**
 * Secp256r1 base field addition
 *
 * This function returns x + y in the secp256r1 base field (modulo
 * SECP256R1_BASE_MODULUS).
 */
export function secp256r1BaseAdd(x: bigint, y: bigint): bigint {
  const t = x + y;
  return t < SECP256R1_BASE_MODULUS ? t : t - SECP256R1_BASE_MODULUS;
}

/**
 * Secp256r1 base field negation
 *
 * This function returns the negation of x in the secp256r1 base field.  That
 * is, a value y such that x + y = 0 (modulo SECP256R1_BASE_MODULUS).  x is
 * assumed to be in the range [0, SECP256R1_BASE_MODULUS).
 */
export function secp256r1BaseNeg(x: bigint): bigint {
  return x == 0n ? x : SECP256R1_BASE_MODULUS - x;
}

/**
 * Secp256r1 base field subtraction
 *
 * This function returns x - y in the secp256r1 base field (modulo
 * SECP256R1_BASE_MODULUS).
 */
export function secp256r1BaseSub(x: bigint, y: bigint): bigint {
  const t = x - y;
  return t >= 0n ? t : t + SECP256R1_BASE_MODULUS;
}

/**
 * Secp256r1 base field multiplication
 *
 * This function returns x * y in the secp256r1 base field (modulo
 * SECP256R1_BASE_MODULUS).
 */
export function secp256r1BaseMul(x: bigint, y: bigint): bigint {
  return (x * y) % SECP256R1_BASE_MODULUS;
}

/**
 * Secp256r1 base field inverse
 *
 * This function returns the multiplicative inverse of x in the secp256r1 base
 * field.  That is, a value y such that x * y = 1 (modulo SECP256R1_BASE_MODULUS).
 * x is assumed to be in the range (0, SECP256R1_BASE_MODULUS).
 */
export function secp256r1BaseInv(x: bigint): bigint {
  if (x === 0n) {
    throw new CompactError('secp256r1 base field has no inverse for 0');
  }
  return p256.Point.Fp.inv(x);
}

// -- Secp256r1Scalar
/**
 * Secp256r1 scalar field addition
 *
 * This function returns x + y in the secp256r1 scalar field (modulo
 * SECP256R1_SCALAR_MODULUS).
 */
export function secp256r1ScalarAdd(x: bigint, y: bigint): bigint {
  const t = x + y;
  return t < SECP256R1_SCALAR_MODULUS ? t : t - SECP256R1_SCALAR_MODULUS;
}

/**
 * Secp256r1 scalar field negation
 *
 * This function returns the negation of x in the secp256r1 scalar field.  That
 * is, a value y such that x + y = 0 (modulo SECP256R1_SCALAR_MODULUS).  x is
 * assumed to be in the range [0, SECP256R1_SCALAR_MODULUS).
 */
export function secp256r1ScalarNeg(x: bigint): bigint {
  return x == 0n ? x : SECP256R1_SCALAR_MODULUS - x;
}

/**
 * Secp256r1 scalar field subtraction
 *
 * This function returns x - y in the secp256r1 scalar field (modulo
 * SECP256R1_SCALAR_MODULUS).
 */
export function secp256r1ScalarSub(x: bigint, y: bigint): bigint {
  const t = x - y;
  return t >= 0n ? t : t + SECP256R1_SCALAR_MODULUS;
}

/**
 * Secp256r1 scalar field multiplication
 *
 * This function returns x * y in the secp256r1 scalar field (modulo
 * SECP256R1_SCALAR_MODULUS).
 */
export function secp256r1ScalarMul(x: bigint, y: bigint): bigint {
  return (x * y) % SECP256R1_SCALAR_MODULUS;
}

/**
 * Secp256r1 scalar field inverse
 *
 * This function returns the multiplicative inverse of x in the secp256r1 scalar
 * field.  That is, a value y such that x * y = 1 (modulo
 * SECP256R1_SCALAR_MODULUS).  x is assumed to be in the range
 * (0, SECP256R1_SCALAR_MODULUS).
 */
export function secp256r1ScalarInv(x: bigint): bigint {
  if (x === 0n) {
    throw new CompactError('secp256r1 scalar field has no inverse for 0');
  }
  return p256.Point.Fn.inv(x);
}

// -- Curve25519Base
/**
 * Curve25519 base field addition
 *
 * This function returns x + y in the Curve25519 base field (modulo
 * CURVE25519_BASE_MODULUS).
 */
export function curve25519BaseAdd(x: bigint, y: bigint): bigint {
  const t = x + y;
  return t < CURVE25519_BASE_MODULUS ? t : t - CURVE25519_BASE_MODULUS;
}

/**
 * Curve25519 base field negation
 *
 * This function returns the negation of x in the Curve25519 base field.  That
 * is, a value y such that x + y = 0 (modulo CURVE25519_BASE_MODULUS).  x is
 * assumed to be in the range [0, CURVE25519_BASE_MODULUS).
 */
export function curve25519BaseNeg(x: bigint): bigint {
  return x == 0n ? x : CURVE25519_BASE_MODULUS - x;
}

/**
 * Curve25519 base field subtraction
 *
 * This function returns x - y in the Curve25519 base field (modulo
 * CURVE25519_BASE_MODULUS).
 */
export function curve25519BaseSub(x: bigint, y: bigint): bigint {
  const t = x - y;
  return t >= 0n ? t : t + CURVE25519_BASE_MODULUS;
}

/**
 * Curve25519 base field multiplication
 *
 * This function returns x * y in the Curve25519 base field (modulo
 * CURVE25519_BASE_MODULUS).
 */
export function curve25519BaseMul(x: bigint, y: bigint): bigint {
  return (x * y) % CURVE25519_BASE_MODULUS;
}

/**
 * Curve25519 base field inverse
 *
 * This function returns the multiplicative inverse of x in the Curve25519 base
 * field.  That is, a value y such that x * y = 1 (modulo CURVE25519_BASE_MODULUS).
 * x is assumed to be in the range (0, CURVE25519_BASE_MODULUS).
 */
export function curve25519BaseInv(x: bigint): bigint {
  if (x === 0n) {
    throw new CompactError('Curve25519 base field has no inverse for 0');
  }
  return ed25519.Point.Fp.inv(x);
}

// -- Curve25519Scalar
/**
 * Curve25519 scalar field addition
 *
 * This function returns x + y in the Curve25519 scalar field (modulo
 * CURVE25519_SCALAR_MODULUS).
 */
export function curve25519ScalarAdd(x: bigint, y: bigint): bigint {
  const t = x + y;
  return t < CURVE25519_SCALAR_MODULUS ? t : t - CURVE25519_SCALAR_MODULUS;
}

/**
 * Curve25519 scalar field negation
 *
 * This function returns the negation of x in the Curve25519 scalar field.  That
 * is, a value y such that x + y = 0 (modulo CURVE25519_SCALAR_MODULUS).  x is
 * assumed to be in the range [0, CURVE25519_SCALAR_MODULUS).
 */
export function curve25519ScalarNeg(x: bigint): bigint {
  return x == 0n ? x : CURVE25519_SCALAR_MODULUS - x;
}

/**
 * Curve25519 scalar field subtraction
 *
 * This function returns x - y in the Curve25519 scalar field (modulo
 * CURVE25519_SCALAR_MODULUS).
 */
export function curve25519ScalarSub(x: bigint, y: bigint): bigint {
  const t = x - y;
  return t >= 0n ? t : t + CURVE25519_SCALAR_MODULUS;
}

/**
 * Curve25519 scalar field multiplication
 *
 * This function returns x * y in the Curve25519 scalar field (modulo
 * CURVE25519_SCALAR_MODULUS).
 */
export function curve25519ScalarMul(x: bigint, y: bigint): bigint {
  return (x * y) % CURVE25519_SCALAR_MODULUS;
}

/**
 * Curve25519 scalar field inverse
 *
 * This function returns the multiplicative inverse of x in the Curve25519 scalar
 * field.  That is, a value y such that x * y = 1 (modulo CURVE25519_SCALAR_MODULUS).
 * x is assumed to be in the range (0, CURVE25519_SCALAR_MODULUS).
 */
export function curve25519ScalarInv(x: bigint): bigint {
  if (x === 0n) {
    throw new CompactError('Curve25519 scalar field has no inverse for 0');
  }
  return ed25519.Point.Fn.inv(x);
}

// ==== Foreign curve accessors and arithmetic
// -- Secp256k1Point
/**
 * The Compact builtin `secp256k1PointX` function
 *
 * This function extracts the affine x-coordinate of a Compact `Secp256k1Point`.
 */
export function secp256k1PointX(pt: Secp256k1Point): bigint {
  if (pt.identity) {
    throw new CompactError('cannot extract the x-coordinate of the secp256k1 identity point');
  }
  return pt.x;
}

/**
 * The Compact builtin `secp256k1PointY` function
 *
 * This function extracts the affine y-coordinate of a Compact `Secp256k1Point`.
 */
export function secp256k1PointY(pt: Secp256k1Point): bigint {
  if (pt.identity) {
    throw new CompactError('cannot extract the y-coordinate of the secp256k1 identity point');
  }
  return pt.y;
}

/**
 * The Compact builtin `ecAdd` function for secp256k1 points.
 *
 * This function adds two elliptic curve points. The points are assumed to be
 * valid, points passed from compiler-generated code are always valid ones.
 * @internal
 */
export function secp256k1Add(a: Secp256k1Point, b: Secp256k1Point): Secp256k1Point {
  return secp256k1FromProjective(secp256k1ToProjective(a).add(secp256k1ToProjective(b)));
}

/**
 * The Compact builtin `ecMul` function for secp256k1 points.
 *
 * The point is assumed to be valid, points passed from compiler-generated code
 * are always valid ones.
 * @internal
 */
export function secp256k1Mul(a: Secp256k1Point, b: bigint): Secp256k1Point {
  // `multiplyUnsafe` is used, instead of `multiply`, because the latter rejects
  // a zero scalar; the "unsafe" (variable-time) is due to non-constant time
  // operations, which we don't guarantee anyways.
  return secp256k1FromProjective(secp256k1ToProjective(a).multiplyUnsafe(b));
}

/**
 * The Compact builtin `ecMulGenerator` function for secp256k1 points.
 */
export function secp256k1MulGenerator(b: bigint): Secp256k1Point {
  // `multiplyUnsafe` is used, instead of `multiply`, because the latter rejects
  // a zero scalar; the "unsafe" (variable-time) is due to non-constant time
  // operations, which we don't guarantee anyways.
  return secp256k1FromProjective(secp256k1.Point.BASE.multiplyUnsafe(b));
}

// -- Secp256r1Point
/**
 * The Compact builtin `secp256r1PointX` function
 *
 * This function extracts the affine x-coordinate of a Compact `Secp256r1Point`.
 */
export function secp256r1PointX(pt: Secp256r1Point): bigint {
  if (pt.identity) {
    throw new CompactError('cannot extract the x-coordinate of the secp256r1 identity point');
  }
  return pt.x;
}

/**
 * The Compact builtin `secp256r1PointY` function
 *
 * This function extracts the affine y-coordinate of a Compact `Secp256r1Point`.
 */
export function secp256r1PointY(pt: Secp256r1Point): bigint {
  if (pt.identity) {
    throw new CompactError('cannot extract the y-coordinate of the secp256r1 identity point');
  }
  return pt.y;
}

/**
 * The Compact builtin `ecAdd` function for secp256r1 points.
 *
 * This function adds two elliptic curve points. The points are assumed to be
 * valid, points passed from compiler-generated code are always valid ones.
 * @internal
 */
export function secp256r1Add(a: Secp256r1Point, b: Secp256r1Point): Secp256r1Point {
  return secp256r1FromProjective(secp256r1ToProjective(a).add(secp256r1ToProjective(b)));
}

/**
 * The Compact builtin `ecMul` function for secp256r1 points.
 *
 * The point is assumed to be valid, points passed from compiler-generated code
 * are always valid ones.
 * @internal
 */
export function secp256r1Mul(a: Secp256r1Point, b: bigint): Secp256r1Point {
  // `multiplyUnsafe` is used, instead of `multiply`, because the latter rejects
  // a zero scalar; the "unsafe" is due to non-constant time operations, which
  // we don't guarantee anyways.
  return secp256r1FromProjective(secp256r1ToProjective(a).multiplyUnsafe(b));
}

/**
 * The Compact builtin `ecMulGenerator` function for secp256r1 points.
 */
export function secp256r1MulGenerator(b: bigint): Secp256r1Point {
  // `multiplyUnsafe` is used, instead of `multiply`, because the latter rejects
  // a zero scalar; the "unsafe" is due to non-constant time operations, which
  // we don't guarantee anyways.
  return secp256r1FromProjective(p256.Point.BASE.multiplyUnsafe(b));
}

// -- Curve25519Point
/**
 * The Compact builtin `curve25519PointX` function
 *
 * This function extracts the x-coordinate of a Compact `Curve25519Point`.
 */
export function curve25519PointX(pt: Curve25519Point): bigint {
  return pt.x;
}

/**
 * The Compact builtin `curve25519PointY` function
 *
 * This function extracts the y-coordinate of a Compact `Curve25519Point`.
 */
export function curve25519PointY(pt: Curve25519Point): bigint {
  return pt.y;
}

/**
 * The Compact builtin `ecAdd` function for Curve25519 points.
 *
 * This function adds two elliptic curve points. The points are assumed to be
 * valid, points passed from compiler-generated code are always valid ones.
 * @internal
 */
export function curve25519Add(a: Curve25519Point, b: Curve25519Point): Curve25519Point {
  return curve25519FromProjective(curve25519ToProjective(a).add(curve25519ToProjective(b)));
}

/**
 * The Compact builtin `ecMul` function for Curve25519 points.
 *
 * The points are assumed to be valid, points passed from
 * compiler-generated code are always valid ones.
 * @internal
 */
export function curve25519Mul(a: Curve25519Point, b: bigint): Curve25519Point {
  // `multiplyUnsafe` is used, instead of `multiply`, because the latter rejects
  // a zero scalar; the "unsafe" is due to non-constant time operations, which
  // we don't guarantee anyways.
  return curve25519FromProjective(curve25519ToProjective(a).multiplyUnsafe(b));
}

/**
 * The Compact builtin `ecMulGenerator` function for Curve25519 points.
 */
export function curve25519MulGenerator(b: bigint): Curve25519Point {
  // `multiplyUnsafe` is used, instead of `multiply`, because the latter rejects
  // a zero scalar; the "unsafe" is due to non-constant time operations, which
  // we don't guarantee anyways.
  return curve25519FromProjective(ed25519.Point.BASE.multiplyUnsafe(b));
}

/**
 * Serializes `value` into a byte vector of length `length`, padded with zeros.
 *
 * `major`.`minor` is the serialization version of the type.  This is the
 * implementation of the standard library's `serialize` circuit for type
 * `rtType`.
 */
export function serialize<A>(rtType: CompactType<A>, length: number, value: A,
                             major: number, minor: number): Uint8Array {
  const buffer = new Uint8Array(length);
  buffer[0] = major;
  buffer[1] = minor;
  rtType.serializeRaw(value, buffer, 2);
  return buffer;
}

/**
 * Deserializes a value from the start of `buffer`, ignoring any bytes beyond
 * the serialized size.
 *
 * `major`.`minor` is the serialization version of the type.  Deserialization
 * will fail if there is a version mismatch.  This is the implementation of the
 * standard library's `deserialize` circuit for type `rtType`.
 */
export function deserialize<A>(rtType: CompactType<A>, buffer: Uint8Array,
                               major: number, minor: number): A {
  if (buffer[0] !== major || buffer[1] !== minor) {
    throw new CompactError(`deserialization version mismatch, expected ${major}.${minor}`);
  }
  return rtType.deserializeRaw(buffer, 2);
}

/**
 * Returns the raw serialized representation of `value`, without version bytes,
 * in a buffer of exactly its size.
 *
 * This is the encoding of an event payload if `rtType` is the descriptor for an
 * event type.
 */
export function serializeRaw<A>(rtType: CompactType<A>, value: A): Uint8Array {
  const buffer = new Uint8Array(rtType.rawSerializedSize);
  rtType.serializeRaw(value, buffer, 0);
  return buffer;
}

/**
 * Concatenates multiple {@link AlignedValue}s
 * @internal
 */
export function alignedConcat(...values: ocrt.AlignedValue[]): ocrt.AlignedValue {
  const res: ocrt.AlignedValue = { value: [], alignment: [] };
  for (const value of values) {
    res.value = res.value.concat(value.value);
    res.alignment = res.alignment.concat(value.alignment);
  }
  return res;
}

function checkAccumulator(value: unknown, what: string): void {
  if (!(value instanceof Accumulator)) {
    throw new CompactError(`expected an Accumulator for ${what}`);
  }
}

// zkir's wasm is large, so it is loaded only when a contract first verifies a proof
let zkirModule: Promise<typeof import('@midnightntwrk/zkir-v4')> | undefined;
const loadZkir = () =>
  (zkirModule ??= import('@midnightntwrk/zkir-v4').catch((e) => {
    zkirModule = undefined;
    throw e;
  }));

/**
 * The instance an inner proof is checked against: each public input's fields, in order. An
 * accumulator contributes its encoding; every other public input arrives encoded by its type's
 * descriptor, one atom per field. Returns `undefined` if an accumulator among them was computed
 * by the circuit, whose encoding is known only to the circuit.
 */
function innerProofInstance(publicInputs: readonly unknown[]): bigint[] | undefined {
  const instance: bigint[] = [];
  for (const publicInput of publicInputs) {
    if (publicInput instanceof Accumulator) {
      if (publicInput.publicInputs === undefined) return undefined;
      instance.push(...publicInput.publicInputs);
    } else {
      for (const atom of publicInput as ocrt.Value) instance.push(ocrt.valueToBigInt([atom]));
    }
  }
  return instance;
}

/**
 * Describes why zkir's `verifyProof` refused an inner proof checked against `count` public inputs.
 * The final pairing cannot tell a wrong public input from a key for another circuit or a false
 * proof, since the key and the public inputs both feed the proof's transcript, so that failure
 * names all three. zkir's own reason is kept, and one it does not recognise is reported as is.
 */
function innerProofFailure(e: unknown, count: number): string {
  const reason = e instanceof Error ? e.message : String(e);
  const inputs = count === 1 ? 'this public input' : `these ${count} public inputs`;
  if (reason.includes('does not hold')) {
    return `the inner proof does not hold for this verifying key and ${inputs}: the public inputs are wrong, the key is for another circuit, or the proof is false`;
  }
  if (reason.startsWith('reading inner verifying key')) {
    return `the verifying key could not be read (${reason})`;
  }
  if (reason.startsWith('Transcript error') || reason.includes('Multi-opening proof was invalid')) {
    return `the inner proof is malformed or was made for a different circuit (${reason})`;
  }
  return `the inner proof was refused when checked against ${inputs} (${reason})`;
}

/**
 * The Compact builtin `prepareVerification` function.
 *
 * Checks `proof` against `vk` and `publicInputs`, pairing included, and records it as the next
 * inner proof the circuit consumes. `vk` is the inner verifying key the circuit commits to, as
 * `0x`-prefixed hex. `publicInputs` are the inner proof's public inputs, one element per element
 * of the tuple the circuit passes (or the one value it passes otherwise): an accumulator as is,
 * and anything else encoded by its type's descriptor. An accumulator among them comes from a
 * witness or an argument of the exported circuit, each checked where it enters the circuit, or
 * from `prepareVerification` or `accumulate`.
 *
 * A proof that is malformed, made for another key, or false for these public inputs is refused
 * here, before anything reaches a proof server. The check is skipped if an accumulator among the
 * public inputs was computed by the circuit, as its encoding is not known here; the proof server
 * still refuses such a proof when it proves the circuit.
 */
export async function prepareVerification(
  partialProofData: PartialProofData,
  vk: string,
  publicInputs: readonly unknown[],
  proof: Uint8Array,
): Promise<Accumulator> {
  if (!(proof instanceof Uint8Array)) {
    throw new CompactError('expected a Uint8Array for the proof of prepareVerification');
  }
  // a copy, so the bytes recorded for the proof server are the ones checked; a Buffer's
  // slice() would share its memory
  const recorded = Uint8Array.from(proof);
  const instance = innerProofInstance(publicInputs);
  if (instance !== undefined) {
    const zkir = await loadZkir();
    try {
      zkir.verifyProof(innerProofParams(), hexToBytes(vk.slice(2)), instance, recorded);
    } catch (e) {
      throw new CompactError(`prepareVerification: ${innerProofFailure(e, instance.length)}`);
    }
  }
  partialProofData.innerProofs.push(recorded);
  return Accumulator.computed();
}

/**
 * The binary form of the Compact builtin `accumulate` function, which the compiler nests to
 * accumulate any number of accumulators.
 */
export function accumulate(a: Accumulator, b: Accumulator): Accumulator {
  checkAccumulator(a, 'the first argument of accumulate');
  checkAccumulator(b, 'the second argument of accumulate');
  return Accumulator.computed();
}

/**
 * The Compact builtin `verifyAccumulator` function. The check itself happens when the outer
 * proof is verified.
 */
export function verifyAccumulator(acc: Accumulator): [] {
  checkAccumulator(acc, 'the argument of verifyAccumulator');
  return [];
}
