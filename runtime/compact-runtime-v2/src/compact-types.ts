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
import { CompactError } from './error.js';
import {
  ACCUMULATOR_PUBLIC_INPUTS,
  MAX_CURVE25519_BASE,
  MAX_CURVE25519_SCALAR,
  MAX_FIELD,
  MAX_JUBJUB_SCALAR,
  MAX_SECP256K1_BASE,
  MAX_SECP256K1_SCALAR,
  MAX_SECP256R1_BASE,
  MAX_SECP256R1_SCALAR,
} from './constants.js';

/**
 * A runtime representation of a type in Compact
 */
export interface CompactType<A> {
  /**
   * The field-aligned binary alignment of this type.
   */
  alignment(): ocrt.Alignment;

  /**
   * Converts this type's TypeScript representation to its field-aligned binary
   * representation
   */
  toValue(value: A): ocrt.Value;

  /**
   * Converts this type's field-aligned binary representation to its TypeScript
   * representation destructively; (partially) consuming the input, and
   * ignoring superflous data for chaining.
   */
  fromValue(value: ocrt.Value): A;

  /**
   * The size in bytes of this type's raw serialized representation (without
   *  version bytes).
   */
  readonly rawSerializedSize: number;

  /**
   * Writes the raw serialized representation of `value` into `buffer` starting
   * at `offset`.  Fails if there is not enough space in the buffer or if
   * `value` cannot be serialized.
   */
  serializeRaw(value: A, buffer: Uint8Array, offset: number): void;

  /**
   * Reads a raw serialized representation from `buffer` starting at `offset`.
   * Fails on an invalid encoding.
   */
  deserializeRaw(buffer: Uint8Array, offset: number): A;
}

/**
 * A point on the embedded elliptic curve. TypeScript representation of the
 * Compact type of the same name
 */
export interface JubjubPoint {
  readonly x: bigint;
  readonly y: bigint;
}

/**
 * A point on the foreign secp256k1 elliptic curve. TypeScript representation of the
 * Compact type of the same name. When identity = true, built-in operations
 * ignore x and y.
 */
export interface Secp256k1Point {
  readonly x: bigint;
  readonly y: bigint;
  readonly identity: boolean;
}

/**
 * A point on the foreign secp256r1 elliptic curve. TypeScript representation of the
 * Compact type of the same name. When identity = true, built-in operations
 * ignore x and y.
 */
export interface Secp256r1Point {
  readonly x: bigint;
  readonly y: bigint;
  readonly identity: boolean;
}

/**
 * A point on the foreign Curve25519 elliptic curve. TypeScript representation of the
 * Compact type of the same name.
 */
export interface Curve25519Point {
  readonly x: bigint;
  readonly y: bigint;
}

/**
 * Runtime type of {@link JubjubPoint}
 */
export const CompactTypeJubjubPoint: CompactType<JubjubPoint> = {
  alignment(): ocrt.Alignment {
    return [
      { tag: 'atom', value: { tag: 'field' } },
      { tag: 'atom', value: { tag: 'field' } },
    ];
  },
  fromValue(value: ocrt.Value): JubjubPoint {
    if (value.length < 2 || value[0] == undefined || value[1] == undefined) {
      throw new CompactError('expected JubjubPoint');
    }
    const coordinates = value.splice(0, 2);
    return {
      x: ocrt.valueToBigInt([coordinates[0]]),
      y: ocrt.valueToBigInt([coordinates[1]]),
    };
  },
  toValue(value: JubjubPoint): ocrt.Value {
    return ocrt.bigIntToValue(value.x).concat(ocrt.bigIntToValue(value.y));
  },

  get rawSerializedSize(): number {
    return notSerializable('JubjubPoint');
  },
  serializeRaw(value: JubjubPoint, buffer: Uint8Array, offset: number): void {
    notSerializable('JubjubPoint');
  },
  deserializeRaw(buffer: Uint8Array, offset: number): JubjubPoint {
    return notSerializable('JubjubPoint');
  },
};

/**
 * Runtime type of {@link Secp256k1Point}
 */
export const CompactTypeSecp256k1Point: CompactType<Secp256k1Point> = {
  // One base containing the x cordinate
  // One base containing the y cordinate
  // One native field containing the identity flag
  alignment(): ocrt.Alignment {
    return CompactTypeSecp256k1Base.alignment()
      .concat(CompactTypeSecp256k1Base.alignment())
      .concat([{ tag: 'atom', value: { tag: 'field' } }]);
  },
  fromValue(value: ocrt.Value): Secp256k1Point {
    if (value.length < 5) {
      throw new CompactError('expected Secp256k1Point');
    }
    // This might throw CompactError('expected Secp256k1Base').
    const x = CompactTypeSecp256k1Base.fromValue(value);
    const y = CompactTypeSecp256k1Base.fromValue(value);
    const identity = value.shift();
    if (identity == undefined) {
      throw new CompactError('expected Secp256k1Point');
    }
    const flag = ocrt.valueToBigInt([identity]);
    if (flag != 0n && flag != 1n) {
      throw new CompactError('expected Secp256k1Point');
    }
    return { x: x, y: y, identity: flag === 1n };
  },
  toValue(value: Secp256k1Point): ocrt.Value {
    const [x, y] = value.identity ? [0n, 0n] : [value.x, value.y];
    return CompactTypeSecp256k1Base.toValue(x)
      .concat(CompactTypeSecp256k1Base.toValue(y))
      .concat(ocrt.bigIntToValue(value.identity ? 1n : 0n));
  },

  get rawSerializedSize(): number {
    return notSerializable('Secp256k1Point');
  },
  serializeRaw(value: Secp256k1Point, buffer: Uint8Array, offset: number): void {
    notSerializable('Secp256k1Point');
  },
  deserializeRaw(buffer: Uint8Array, offset: number): Secp256k1Point {
    return notSerializable('Secp256k1Point');
  },
};

/**
 * Runtime type of {@link Secp256r1Point}
 */
export const CompactTypeSecp256r1Point: CompactType<Secp256r1Point> = {
  // One base containing the x cordinate
  // One base containing the y cordinate
  // One native field containing the identity flag
  alignment(): ocrt.Alignment {
    return CompactTypeSecp256r1Base.alignment()
      .concat(CompactTypeSecp256r1Base.alignment())
      .concat([{ tag: 'atom', value: { tag: 'field' } }]);
  },
  fromValue(value: ocrt.Value): Secp256r1Point {
    if (value.length < 5) {
      throw new CompactError('expected Secp256r1Point');
    }
    // This might throw CompactError('expected Secp256r1Base').
    const x = CompactTypeSecp256r1Base.fromValue(value);
    const y = CompactTypeSecp256r1Base.fromValue(value);
    const identity = value.shift();
    if (identity == undefined) {
      throw new CompactError('expected Secp256r1Point');
    }
    const flag = ocrt.valueToBigInt([identity]);
    if (flag != 0n && flag != 1n) {
      throw new CompactError('expected Secp256r1Point');
    }
    return { x: x, y: y, identity: flag === 1n };
  },
  toValue(value: Secp256r1Point): ocrt.Value {
    const [x, y] = value.identity ? [0n, 0n] : [value.x, value.y];
    return CompactTypeSecp256r1Base.toValue(x)
      .concat(CompactTypeSecp256r1Base.toValue(y))
      .concat(ocrt.bigIntToValue(value.identity ? 1n : 0n));
  },

  get rawSerializedSize(): number {
    return notSerializable('Secp256r1Point');
  },
  serializeRaw(value: Secp256r1Point, buffer: Uint8Array, offset: number): void {
    notSerializable('Secp256r1Point');
  },
  deserializeRaw(buffer: Uint8Array, offset: number): Secp256r1Point {
    return notSerializable('Secp256r1Point');
  },
};

/**
 * Runtime type of {@link Curve25519Point}
 */
export const CompactTypeCurve25519Point: CompactType<Curve25519Point> = {
  // One base containing the x cordinate
  // One base containing the y cordinate
  alignment(): ocrt.Alignment {
    return CompactTypeCurve25519Base.alignment().concat(CompactTypeCurve25519Base.alignment());
  },
  fromValue(value: ocrt.Value): Curve25519Point {
    if (value.length < 4) {
      throw new CompactError('expected Curve25519Point');
    }
    // This might throw CompactError('expected Curve25519Base').
    const x = CompactTypeCurve25519Base.fromValue(value);
    const y = CompactTypeCurve25519Base.fromValue(value);
    return { x: x, y: y };
  },
  toValue(value: Curve25519Point): ocrt.Value {
    return CompactTypeCurve25519Base.toValue(value.x).concat(CompactTypeCurve25519Base.toValue(value.y));
  },

  get rawSerializedSize(): number {
    return notSerializable('Curve25519Point');
  },
  serializeRaw(value: Curve25519Point, buffer: Uint8Array, offset: number): void {
    notSerializable('Curve25519Point');
  },
  deserializeRaw(buffer: Uint8Array, offset: number): Curve25519Point {
    return notSerializable('Curve25519Point');
  },
};

/**
 * Runtime type of the builtin `Field` type
 */
export const CompactTypeField: CompactType<bigint> = {
  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'field' } }];
  },
  fromValue(value: ocrt.Value): bigint {
    const val = value.shift();
    if (val == undefined) {
      throw new CompactError('expected Field');
    } else {
      return ocrt.valueToBigInt([val]);
    }
  },
  toValue(value: bigint): ocrt.Value {
    return ocrt.bigIntToValue(value);
  },

  rawSerializedSize: 32,

  serializeRaw(value: bigint, buffer: Uint8Array, offset: number): void {
    if (value < 0n || value > MAX_FIELD) {
      throw new CompactError('expected Field');
    }
    writeLittleEndian(value, buffer, offset, 32);
  },

  deserializeRaw(buffer: Uint8Array, offset: number): bigint {
    const val = readLittleEndian(buffer, offset, 32);
    if (val > MAX_FIELD) {
      throw new CompactError('expected Field');
    }
    return val;
  },
};

/**
 * Runtime type of the builtin `JubjubScalar` type.
 */
export const CompactTypeJubjubScalar: CompactType<bigint> = {
  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'field' } }];
  },
  fromValue(value: ocrt.Value): bigint {
    const val = CompactTypeField.fromValue(value);
    if (val > MAX_JUBJUB_SCALAR) {
      throw new CompactError('expected JubjubScalar');
    }
    return val;
  },
  toValue(value: bigint): ocrt.Value {
    if (value < 0n || value > MAX_JUBJUB_SCALAR) {
      throw new CompactError('expected JubjubScalar');
    }
    return CompactTypeField.toValue(value);
  },

  rawSerializedSize: 32,

  serializeRaw(value: bigint, buffer: Uint8Array, offset: number): void {
    if (value < 0n || value > MAX_JUBJUB_SCALAR) {
      throw new CompactError('expected JubjubScalar');
    }
    writeLittleEndian(value, buffer, offset, 32);
  },

  deserializeRaw(buffer: Uint8Array, offset: number): bigint {
    return readLittleEndian(buffer, offset, 32) % (MAX_JUBJUB_SCALAR + 1n);
  },
};

/**
 * The Compact builtin `Accumulator` type: the deferred final check of one or more
 * proofs verified in a circuit.
 *
 * An accumulator the circuit computes, with `prepareVerification` or `accumulate`, is
 * opaque here: only the circuit knows its value. An accumulator supplied to the circuit,
 * the one an inner proof carries, is built with {@link Accumulator.fromPublicInputs}
 * from its public-input encoding, which it keeps.
 */
export class Accumulator {
  /**
   * The public-input encoding of an accumulator supplied to the circuit, or `undefined`
   * for one the circuit computes.
   */
  readonly publicInputs: readonly bigint[] | undefined;

  private constructor(publicInputs: readonly bigint[] | undefined) {
    this.publicInputs = publicInputs;
  }

  /**
   * An accumulator the circuit computes.
   *
   * @internal
   */
  static computed(): Accumulator {
    return new Accumulator(undefined);
  }

  /**
   * The accumulator whose public-input encoding is `publicInputs`: the
   * {@link ACCUMULATOR_PUBLIC_INPUTS} field elements by which an inner proof that carries an
   * accumulator exposes it, wherever its instance places them.
   */
  static fromPublicInputs(publicInputs: readonly bigint[]): Accumulator {
    if (publicInputs.length !== ACCUMULATOR_PUBLIC_INPUTS) {
      throw new CompactError(
        `expected ${ACCUMULATOR_PUBLIC_INPUTS} public inputs for an Accumulator, received ${publicInputs.length}`,
      );
    }
    for (const field of publicInputs) {
      if (typeof field !== 'bigint' || field < 0n || field > MAX_FIELD) {
        throw new CompactError('expected a field element in the public inputs of an Accumulator');
      }
    }
    return new Accumulator([...publicInputs]);
  }
}

/**
 * Runtime type of {@link Accumulator}. Only an accumulator supplied to the circuit has a
 * value to convert.
 */
export const CompactTypeAccumulator: CompactType<Accumulator> = {
  alignment(): ocrt.Alignment {
    return Array.from({ length: ACCUMULATOR_PUBLIC_INPUTS }, () => ({
      tag: 'atom' as const,
      value: { tag: 'field' as const },
    }));
  },
  fromValue(value: ocrt.Value): Accumulator {
    if (value.length < ACCUMULATOR_PUBLIC_INPUTS) {
      throw new CompactError('expected Accumulator');
    }
    return Accumulator.fromPublicInputs(value.splice(0, ACCUMULATOR_PUBLIC_INPUTS).map((field) => ocrt.valueToBigInt([field])));
  },
  toValue(value: Accumulator): ocrt.Value {
    if (value.publicInputs === undefined) {
      throw new CompactError('an Accumulator the circuit computes has no value to convert');
    }
    return value.publicInputs.flatMap((field) => ocrt.bigIntToValue(field));
  },

  get rawSerializedSize(): number {
    return notSerializable('Accumulator');
  },
  serializeRaw(value: Accumulator, buffer: Uint8Array, offset: number): void {
    notSerializable('Accumulator');
  },
  deserializeRaw(buffer: Uint8Array, offset: number): Accumulator {
    return notSerializable('Accumulator');
  },
};

// Implementation of foreign field values up to 32 bytes, encoded as the low 24
// bytes (3 64-bit "limbs") and the high 8 bytes (one64-bit "limb"), and where
// the encoded value has had 1 subtracted (in the field).
class ForeignField8_24 implements CompactType<bigint> {
  readonly max: bigint;
  readonly name: string;

  constructor(max: bigint, name: string) {
    this.max = max;
    this.name = name;
  }

  alignment(): ocrt.Alignment {
    // One native field containing the low-order 192 bits.
    // One native field containing the high-order 64 bits.
    return [
      { tag: 'atom', value: { tag: 'bytes', length: 24 } },
      { tag: 'atom', value: { tag: 'bytes', length: 8 } },
    ];
  }

  fromValue(value: ocrt.Value): bigint {
    if (value.length < 2 || value[0] == undefined || value[1] == undefined) {
      throw new CompactError(`expected ${this.name}`);
    }
    const limbs = value.splice(0, 2);
    const low192 = ocrt.valueToBigInt([limbs[0]]);
    const high64 = ocrt.valueToBigInt([limbs[1]]);
    if (low192 >= 1n << 192n) {
      throw new CompactError(`expected ${this.name}`);
    }
    let res = (high64 << 192n) | low192;
    // The ZKIR representation subtracts 1 from the value.
    res = res == this.max ? 0n : res + 1n;
    if (res > this.max) {
      throw new CompactError(`expected ${this.name}`);
    }
    return res;
  }

  toValue(value: bigint): ocrt.Value {
    if (value < 0n || value > this.max) {
      throw new CompactError(`expected ${this.name}`);
    }
    // The ZKIR representation subtracts 1 from the value.
    value = value == 0n ? this.max : value - 1n;
    return ocrt.bigIntToValue(value & ((1n << 192n) - 1n)).concat(ocrt.bigIntToValue(value >> 192n));
  }

  readonly rawSerializedSize = 32;

  // Unlike the ledger representation, serialization format version 0.0 does not subtract 1.
  serializeRaw(value: bigint, buffer: Uint8Array, offset: number): void {
    if (value < 0n || value > this.max) {
      throw new CompactError(`expected ${this.name}`);
    }
    writeLittleEndian(value, buffer, offset, 32);
  }

  deserializeRaw(buffer: Uint8Array, offset: number): bigint {
    return readLittleEndian(buffer, offset, 32) % (this.max + 1n);
  }
}

/**
 * Runtime type of the standard library's `Secp256k1Base` type
 */
export const CompactTypeSecp256k1Base: CompactType<bigint> = new ForeignField8_24(MAX_SECP256K1_BASE, 'Secp256k1Base');

/**
 * Runtime type of the standard library's `Secp256k1Scalar` type
 */
export const CompactTypeSecp256k1Scalar: CompactType<bigint> = new ForeignField8_24(MAX_SECP256K1_SCALAR, 'Secp256k1Scalar');

/**
 * Runtime type of the standard library's `Secp256r1Base` type
 */
export const CompactTypeSecp256r1Base: CompactType<bigint> = new ForeignField8_24(MAX_SECP256R1_BASE, 'Secp256r1Base');

/**
 * Runtime type of the standard library's `Secp256r1Scalar` type
 */
export const CompactTypeSecp256r1Scalar: CompactType<bigint> = new ForeignField8_24(MAX_SECP256R1_SCALAR, 'Secp256r1Scalar');

/**
 * Runtime type of the standard library's `Curve25519Base` type
 */
export const CompactTypeCurve25519Base: CompactType<bigint> = new ForeignField8_24(MAX_CURVE25519_BASE, 'Curve25519Base');

// The Curve25519Scalar field is encoded as 5 51-bit limbs, packed into the low
// 4 limbs (204 bits) and the high limb (51 bits).  This implementation is like
// ForeignField8_24 with different size parameters.
export const CompactTypeCurve25519Scalar: CompactType<bigint> = {
  alignment(): ocrt.Alignment {
    // One native field containing the low-order 204 bits.
    // One native field containing the high-order 51 bits.
    return [
      { tag: 'atom', value: { tag: 'bytes', length: 26 } },
      { tag: 'atom', value: { tag: 'bytes', length: 7 } },
    ];
  },

  fromValue(value: ocrt.Value): bigint {
    if (value.length < 2 || value[0] == undefined || value[1] == undefined) {
      throw new CompactError('expected Curve25519Scalar');
    }
    const limbs = value.splice(0, 2);
    const low204 = ocrt.valueToBigInt([limbs[0]]);
    const high51 = ocrt.valueToBigInt([limbs[1]]);
    if (low204 >= 1n << 204n) {
      throw new CompactError('expected Curve25519Scalar');
    }
    let res = (high51 << 204n) | low204;
    // The ZKIR representation subtracts 1 from the value.
    res = res == MAX_CURVE25519_SCALAR ? 0n : res + 1n;
    if (res > MAX_CURVE25519_SCALAR) {
      throw new CompactError('expected Curve25519Scalar');
    }
    return res;
  },

  toValue(value: bigint): ocrt.Value {
    if (value < 0n || value > MAX_CURVE25519_SCALAR) {
      throw new CompactError('expected Curve25519Scalar');
    }
    // The ZKIR representation subtracts 1 from the value.
    value = value == 0n ? MAX_CURVE25519_SCALAR : value - 1n;
    return ocrt.bigIntToValue(value & ((1n << 204n) - 1n)).concat(ocrt.bigIntToValue(value >> 204n));
  },

  rawSerializedSize: 32,

  // Unlike the ledger representation, serialization format version 0.0 is
  // contiguous and does not subtract 1.
  serializeRaw(value: bigint, buffer: Uint8Array, offset: number): void {
    if (value < 0n || value > MAX_CURVE25519_SCALAR) {
      throw new CompactError('expected Curve25519Scalar');
    }
    writeLittleEndian(value, buffer, offset, 32);
  },

  deserializeRaw(buffer: Uint8Array, offset: number): bigint {
    return readLittleEndian(buffer, offset, 32) % (MAX_CURVE25519_SCALAR + 1n);
  },
};

/**
 * Runtime type of an enum with a given number of entries
 */
export class CompactTypeEnum implements CompactType<number> {
  readonly maxValue: number;
  readonly length: number;

  constructor(maxValue: number, length: number) {
    this.maxValue = maxValue;
    this.length = length;
    this.rawSerializedSize = unsignedSize(BigInt(maxValue));
  }

  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'bytes', length: this.length } }];
  }

  fromValue(value: ocrt.Value): number {
    const val = value.shift();
    if (val == undefined || val.length > this.length) {
      throw new CompactError(`expected Enum[<=${this.maxValue}]`);
    } else {
      let res = 0;
      for (let i = val.length - 1; i >= 0; --i) {
        res = res * 256 + val[i];
        // Check inside the loop so `res` never exceeds 2^53, where `number`
        // arithmetic loses precision.
        if (res > this.maxValue) {
          throw new CompactError(`expected Enum[<=${this.maxValue}]`);
        }
      }
      return res;
    }
  }

  toValue(value: number): ocrt.Value {
    if (!Number.isInteger(value) || value < 0 || value > this.maxValue) {
      throw new CompactError(`expected Enum[<=${this.maxValue}]`);
    }
    return CompactTypeField.toValue(BigInt(value));
  }

  readonly rawSerializedSize: number;

  serializeRaw(value: number, buffer: Uint8Array, offset: number): void {
    if (!Number.isInteger(value) || value < 0 || value > this.maxValue) {
      throw new CompactError(`expected Enum[<=${this.maxValue}]`);
    }
    writeLittleEndian(BigInt(value), buffer, offset, this.rawSerializedSize);
  }

  deserializeRaw(buffer: Uint8Array, offset: number): number {
    const val = readLittleEndian(buffer, offset, this.rawSerializedSize);
    if (val > BigInt(this.maxValue)) {
      throw new CompactError(`expected Enum[<=${this.maxValue}]`);
    }
    return Number(val);
  }
}

/**
 * Runtime type of the builtin `Unsigned Integer` types
 */
export class CompactTypeUnsignedInteger implements CompactType<bigint> {
  readonly maxValue: bigint;
  readonly length: number;

  constructor(maxValue: bigint, length: number) {
    this.maxValue = maxValue;
    this.length = length;
    this.rawSerializedSize = unsignedSize(maxValue);
  }

  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'bytes', length: this.length } }];
  }

  fromValue(value: ocrt.Value): bigint {
    const val = value.shift();
    if (val == undefined) {
      throw new CompactError(`expected UnsignedInteger[<=${this.maxValue}]`);
    } else {
      let res = 0n;
      for (let i = 0; i < val.length; i++) {
        res += (1n << (8n * BigInt(i))) * BigInt(val[i]);
      }
      if (res > this.maxValue) {
        throw new CompactError(`expected UnsignedInteger[<=${this.maxValue}]`);
      }
      return res;
    }
  }

  toValue(value: bigint): ocrt.Value {
    if (value < 0n || value > this.maxValue) {
      throw new CompactError(`expected UnsignedInteger[<=${this.maxValue}]`);
    }
    return CompactTypeField.toValue(value);
  }

  readonly rawSerializedSize: number;

  serializeRaw(value: bigint, buffer: Uint8Array, offset: number): void {
    if (value < 0n || value > this.maxValue) {
      throw new CompactError(`expected UnsignedInteger[<=${this.maxValue}]`);
    }
    writeLittleEndian(value, buffer, offset, this.rawSerializedSize);
  }

  deserializeRaw(buffer: Uint8Array, offset: number): bigint {
    const val = readLittleEndian(buffer, offset, this.rawSerializedSize);
    if (val > this.maxValue) {
      throw new CompactError(`expected UnsignedInteger[<=${this.maxValue}]`);
    }
    return val;
  }
}

/**
 * Runtime type of the builtin `Vector` types
 */
export class CompactTypeVector<A> implements CompactType<A[]> {
  readonly length: number;
  readonly type: CompactType<A>;
  #rawSerializedSize?: number;

  constructor(length: number, type: CompactType<A>) {
    this.length = length;
    this.type = type;
  }

  alignment(): ocrt.Alignment {
    const inner = this.type.alignment();
    let res: ocrt.Alignment = [];
    for (let i = 0; i < this.length; i++) {
      res = res.concat(inner);
    }
    return res;
  }

  fromValue(value: ocrt.Value): A[] {
    const res = [];
    for (let i = 0; i < this.length; i++) {
      res.push(this.type.fromValue(value));
    }
    return res;
  }

  toValue(value: A[]): ocrt.Value {
    if (value.length != this.length) {
      throw new CompactError(`expected ${this.length}-element array`);
    }
    let res: ocrt.Value = [];
    for (let i = 0; i < this.length; i++) {
      res = res.concat(this.type.toValue(value[i]));
    }
    return res;
  }

  get rawSerializedSize(): number {
    return (this.#rawSerializedSize ??= this.length * this.type.rawSerializedSize);
  }

  serializeRaw(value: A[], buffer: Uint8Array, offset: number): void {
    if (value.length != this.length) {
      throw new CompactError(`expected ${this.length}-element array`);
    }
    const size = this.type.rawSerializedSize;
    for (let i = 0; i < this.length; i++) {
      this.type.serializeRaw(value[i], buffer, offset + i * size);
    }
  }

  deserializeRaw(buffer: Uint8Array, offset: number): A[] {
    const size = this.type.rawSerializedSize;
    const result: A[] = [];
    for (let i = 0; i < this.length; i++) {
      result.push(this.type.deserializeRaw(buffer, offset + i * size));
    }
    return result;
  }
}

/**
 * Runtime type of the builtin `Boolean` type
 */
export const CompactTypeBoolean: CompactType<boolean> = {
  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'bytes', length: 1 } }];
  },
  fromValue(value: ocrt.Value): boolean {
    const val = value.shift();
    if (val == undefined || val.length > 1 || (val.length == 1 && val[0] != 1)) {
      throw new CompactError('expected Boolean');
    }
    return val.length == 1;
  },
  toValue(value: boolean): ocrt.Value {
    if (value) {
      return [new Uint8Array([1])];
    } else {
      return [new Uint8Array(0)];
    }
  },

  rawSerializedSize: 1,

  serializeRaw(value: boolean, buffer: Uint8Array, offset: number): void {
    checkSpace(buffer, offset, 1);
    buffer[offset] = value ? 1 : 0;
  },

  deserializeRaw(buffer: Uint8Array, offset: number): boolean {
    checkSpace(buffer, offset, 1);
    const val = buffer[offset];
    if (val > 1) {
      throw new CompactError('expected Boolean');
    }
    return val == 1;
  },
};

// These MerkleTree types and their descriptors are used by JS implementations
// of MerkleTree ledger operations.
/**
 * The hash value of a Merkle tree. TypeScript representation of the Compact
 * type of the same name
 */
export interface MerkleTreeDigest {
  readonly field: bigint;
}

/**
 * An entry in a Merkle path. TypeScript representation of the Compact type of
 * the same name.
 */
export interface MerkleTreePathEntry {
  readonly sibling: MerkleTreeDigest;
  readonly goes_left: boolean;
}

/**
 * A path demonstrating inclusion in a Merkle tree. TypeScript representation
 * of the Compact type of the same name.
 */
export interface MerkleTreePath<A> {
  readonly leaf: A;
  readonly path: MerkleTreePathEntry[];
}

/**
 * Runtime type of {@link MerkleTreeDigest}
 */
export const CompactTypeMerkleTreeDigest: CompactType<MerkleTreeDigest> = {
  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'field' } }];
  },
  fromValue(value: ocrt.Value): MerkleTreeDigest {
    const val = value.shift();
    if (val == undefined) {
      throw new CompactError('expected MerkleTreeDigest');
    } else {
      return { field: ocrt.valueToBigInt([val]) };
    }
  },
  toValue(value: MerkleTreeDigest): ocrt.Value {
    return ocrt.bigIntToValue(value.field);
  },

  rawSerializedSize: CompactTypeField.rawSerializedSize,

  serializeRaw(value: MerkleTreeDigest, buffer: Uint8Array, offset: number): void {
    CompactTypeField.serializeRaw(value.field, buffer, offset);
  },

  deserializeRaw(buffer: Uint8Array, offset: number): MerkleTreeDigest {
    return { field: CompactTypeField.deserializeRaw(buffer, offset) };
  },
};

/**
 * Runtime type of {@link MerkleTreePathEntry}
 */
export const CompactTypeMerkleTreePathEntry: CompactType<MerkleTreePathEntry> = {
  alignment(): ocrt.Alignment {
    return CompactTypeMerkleTreeDigest.alignment().concat(CompactTypeBoolean.alignment());
  },
  fromValue(value: ocrt.Value): MerkleTreePathEntry {
    const sibling = CompactTypeMerkleTreeDigest.fromValue(value);
    const goes_left = CompactTypeBoolean.fromValue(value);
    return {
      sibling: sibling,
      goes_left: goes_left,
    };
  },
  toValue(value: MerkleTreePathEntry): ocrt.Value {
    return CompactTypeMerkleTreeDigest.toValue(value.sibling).concat(CompactTypeBoolean.toValue(value.goes_left));
  },

  rawSerializedSize: CompactTypeMerkleTreeDigest.rawSerializedSize + CompactTypeBoolean.rawSerializedSize,

  serializeRaw(value: MerkleTreePathEntry, buffer: Uint8Array, offset: number): void {
    CompactTypeMerkleTreeDigest.serializeRaw(value.sibling, buffer, offset);
    CompactTypeBoolean.serializeRaw(value.goes_left, buffer, offset + CompactTypeMerkleTreeDigest.rawSerializedSize);
  },

  deserializeRaw(buffer: Uint8Array, offset: number): MerkleTreePathEntry {
    return {
      sibling: CompactTypeMerkleTreeDigest.deserializeRaw(buffer, offset),
      goes_left: CompactTypeBoolean.deserializeRaw(buffer, offset + CompactTypeMerkleTreeDigest.rawSerializedSize),
    };
  },
};

/**
 * Runtime type of {@link MerkleTreePath}
 */
export class CompactTypeMerkleTreePath<A> implements CompactType<MerkleTreePath<A>> {
  readonly leaf: CompactType<A>;
  readonly path: CompactTypeVector<MerkleTreePathEntry>;
  #rawSerializedSize?: number;

  constructor(n: number, leaf: CompactType<A>) {
    this.leaf = leaf;
    this.path = new CompactTypeVector(n, CompactTypeMerkleTreePathEntry);
  }

  alignment(): ocrt.Alignment {
    return this.leaf.alignment().concat(this.path.alignment());
  }

  fromValue(value: ocrt.Value): MerkleTreePath<A> {
    const leaf = this.leaf.fromValue(value);
    const path = this.path.fromValue(value);
    return {
      leaf: leaf,
      path: path,
    };
  }

  toValue(value: MerkleTreePath<A>): ocrt.Value {
    return this.leaf.toValue(value.leaf).concat(this.path.toValue(value.path));
  }

  get rawSerializedSize(): number {
    return (this.#rawSerializedSize ??= this.leaf.rawSerializedSize + this.path.rawSerializedSize);
  }

  serializeRaw(value: MerkleTreePath<A>, buffer: Uint8Array, offset: number): void {
    this.leaf.serializeRaw(value.leaf, buffer, offset);
    this.path.serializeRaw(value.path, buffer, offset + this.leaf.rawSerializedSize);
  }

  deserializeRaw(buffer: Uint8Array, offset: number): MerkleTreePath<A> {
    return {
      leaf: this.leaf.deserializeRaw(buffer, offset),
      path: this.path.deserializeRaw(buffer, offset + this.leaf.rawSerializedSize),
    };
  }
}

/**
 * Runtime type of the builtin `Bytes` types
 */
export class CompactTypeBytes implements CompactType<Uint8Array> {
  readonly length: number;

  constructor(length: number) {
    this.length = length;
  }

  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'bytes', length: this.length } }];
  }

  fromValue(value: ocrt.Value): Uint8Array {
    const val = value.shift();
    if (val == undefined || val.length > this.length) {
      throw new CompactError(`expected Bytes[${this.length}]`);
    }
    // The atom belongs to the value we were handed, so copy it.
    // Otherwise, mutating the decoded bytes mutates what they came from.
    const res = new Uint8Array(this.length);
    res.set(val, 0);
    return res;
  }

  toValue(value: Uint8Array): ocrt.Value {
    if (value.length > this.length) {
      throw new CompactError(`expected Bytes[${this.length}]`);
    }
    let end = value.length;
    while (end > 0 && value[end - 1] == 0) {
      end -= 1;
    }
    return [value.slice(0, end)];
  }

  get rawSerializedSize(): number {
    return this.length;
  }

  serializeRaw(value: Uint8Array, buffer: Uint8Array, offset: number): void {
    if (value.length > this.length) {
      throw new CompactError(`expected Bytes[${this.length}]`);
    }
    checkSpace(buffer, offset, this.length);
    buffer.set(value, offset);
    buffer.fill(0, offset + value.length, offset + this.length);
  }

  deserializeRaw(buffer: Uint8Array, offset: number): Uint8Array {
    checkSpace(buffer, offset, this.length);
    // slice copies, so the result does not alias the buffer.
    return buffer.slice(offset, offset + this.length);
  }
}

/**
 * Runtime type of `Opaque["Uint8Array"]`
 */
export const CompactTypeOpaqueUint8Array: CompactType<Uint8Array> = {
  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'compress' } }];
  },
  fromValue(value: ocrt.Value): Uint8Array {
    const val = value.shift();
    if (val == undefined) {
      throw new CompactError("expected Opaque<'Uint8Array'>");
    }
    return val;
  },
  toValue(value: Uint8Array): ocrt.Value {
    return [value];
  },

  get rawSerializedSize(): number {
    return notSerializable("Opaque<'Uint8Array'>");
  },
  serializeRaw(value: Uint8Array, buffer: Uint8Array, offset: number): void {
    notSerializable("Opaque<'Uint8Array'>");
  },
  deserializeRaw(buffer: Uint8Array, offset: number): Uint8Array {
    return notSerializable("Opaque<'Uint8Array'>");
  },
};

/**
 * Runtime type of `Opaque["string"]`
 */
export const CompactTypeOpaqueString: CompactType<string> = {
  alignment(): ocrt.Alignment {
    return [{ tag: 'atom', value: { tag: 'compress' } }];
  },
  fromValue(value: ocrt.Value): string {
    const val = value.shift();
    if (val == undefined) {
      throw new CompactError("expected Opaque<'string'>");
    }
    return new TextDecoder('utf-8', { ignoreBOM: true }).decode(val);
  },
  toValue(value: string): ocrt.Value {
    return [new TextEncoder().encode(value)];
  },

  get rawSerializedSize(): number {
    return notSerializable("Opaque<'string'>");
  },
  serializeRaw(value: string, buffer: Uint8Array, offset: number): void {
    notSerializable("Opaque<'string'>");
  },
  deserializeRaw(buffer: Uint8Array, offset: number): string {
    return notSerializable("Opaque<'string'>");
  },
};

export function toBinaryRepr<A>(rtType: CompactType<A>, value: A): Uint8Array {
  const ocrtValue = rtType.toValue(value);
  const alignment = rtType.alignment();

  // 1. Accumulate Uint8Array pieces.
  const arrays = [];
  let length = 0;
  for (let i = 0; i < alignment.length; ++i) {
    const segment = alignment[i];
    if (segment.tag != 'atom') {
      // We are decoding our own FAB representation and we only use 'atom'.
      throw new CompactError(`unexpected segment tag ${segment.tag} in toBinaryRepr`);
    }
    switch (segment.value.tag) {
      // Compress atoms will be represented differently on-chain (as a Poseidon hash) and off (as
      // the unhashed payload).  There's no correct way to encode them here.
      case 'compress':
        throw new CompactError('cannot convert JS opaque values in toBinaryRepr');
      case 'field': {
        arrays.push(ocrtValue[i]);
        const extra = 32 - ocrtValue[i].length;
        if (extra > 0) {
          arrays.push(new Uint8Array(extra));
        }
        length += 32;
        break;
      }
      case 'bytes': {
        if (ocrtValue[i].length > 0) {
          arrays.push(ocrtValue[i]);
        }
        const extra = segment.value.length - ocrtValue[i].length;
        if (extra > 0) {
          arrays.push(new Uint8Array(extra));
        }
        length += segment.value.length;
        break;
      }
    }
  }

  // 2. Concatenate them into a result.
  const result = new Uint8Array(length);
  let index = 0;
  for (const a of arrays) {
    result.set(a, index);
    index += a.length;
  }
  return result;
}

// ==== Serialization and deserialization utilities.

/**
 * Fails if `buffer` does not have `size` bytes starting at `offset`.
 *
 * Typed arrays ignore out-of-bounds writes and return `undefined` for
 * out-of-bounds reads.  Raw serialization and deserialization should fail if
 * there is not enough space in the buffer they are passed.
 */
function checkSpace(buffer: Uint8Array, offset: number, size: number): void {
  if (offset < 0 || offset > buffer.length - size) {
    throw new CompactError('internal error: serialization buffer overflow');
  }
}

function notSerializable(name: string): never {
  throw new CompactError(`${name} is not serializable`);
}

function unsignedSize(max: bigint): number {
  let size = 0;
  while (max > 0n) {
    max >>= 8n;
    ++size;
  }
  return size;
}

function writeLittleEndian(value: bigint, buffer: Uint8Array, offset: number, size: number): void {
  checkSpace(buffer, offset, size);
  const limit = offset + size;
  while (offset < limit) {
    buffer[offset++] = Number(value & 0xffn);
    value >>= 8n;
  }
}

function readLittleEndian(buffer: Uint8Array, offset: number, size: number): bigint {
  checkSpace(buffer, offset, size);
  let result = 0n;
  while (size > 0) {
    --size;
    result = (result << 8n) | BigInt(buffer[offset + size]);
  }
  return result;
}
