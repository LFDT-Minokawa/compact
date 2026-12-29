# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Toolchain 0.38.104, language 0.30.102, runtime-v1 0.23.101, runtime-v2 0.23.101]

### Fixed

- A cross-contract call could be checked at run time against the wrong contract
  type when a program contained two contract types with the same name, such as
  one declared in each of two modules, or one that is the least upper bound of
  two others.
  The generated code looked the type up by name, and of two types with one name
  only one was found.
  A callee that implemented the contract type its call was written against could
  be refused, and one that did not could be accepted and fail later, when the
  proof was generated.
  Each call is now checked against the contract type of the value it is made on,
  whatever that type is named.
  Callers must be recompiled to get the fix.

### Changed

- The error for a cross-contract call that cannot be bound to an implementation
  is now laid out over several lines.
  It gives the caller's and the callee's addresses and the name of the contract
  type with the source location where the program wrote it, which tells two
  contract types of the same name apart.
  When the callee's module does not implement the contract type, it shows the
  declared signature of the circuit at fault beside the implemented one, as in

  ```
  Cross-contract call to circuit 'a' could not be bound to an implementation.

    caller:         <caller address>
    callee:         <callee address>
    contract type:  C (Caller.compact line 3 char 13)

  The module resolved for the callee does not implement contract type C:
  circuit 'a' returns a different type.

    declared:     a(): Boolean
    implemented:  a(): Field
  ```

  Arguments are counted from one in these messages, where they were counted
  from zero.
  The `argumentIndex` of a `ModuleResolutionFailure` still counts from zero.
- A `NonconformantImplementation` failure carries the signatures that were
  compared, as `declared` and `implemented`, or `provided` (the names of the
  circuits the module does implement) when the circuit is missing.
- `ModuleResolutionContext` has an optional `interfaceLocation`, the source
  location of the contract type the call was made through.
- The Compact runtime exports `formatSignature` and `formatSignatureType`, which
  print a circuit signature and a type as Compact source writes them.

### Removed

- Generated contract modules no longer export a `declaredInterfaces` table, and
  the Compact runtime no longer has the `DeclaredInterfaces` type or the
  `declaredInterfaces` member of `Module`.
  The table was keyed by contract type name, so it could not hold two contract
  types of one name, and nothing reads it now that each call site carries the
  contract type it is checked against.
  The same information remains in the `contracts` list of `contract-info.json`.

## [Toolchain 0.38.103, language 0.30.102, runtime-v1 0.23.100, runtime-v2 0.23.100]

### Fixed

- The compiler's rule for computing the least upper bound of a set of types
  was too restrictive, requiring at least one of the types to be a supertype
  of the others.
  Specifically, this is incorrect for sets of tuple and vector types and for
  sets of contract types:
  A set of tuple and vector types more generally has a least upper bound if each
  set of corresponding element types has a least upper bound.
  A set of contract types has a least upper bound whenever they have the same name:
  the contract type of the shared name with the set of circuits common to all.
  For example, neither `[Uint<8>, Uint<16>]` nor `[Uint<32>, Uint<8>]` is a
  subtype of the other, but the set of the two types has the least upper bound
  `[Uint<32>, Uint<16>]`.
  One effect of this bug is that multiple uses of `return` in the same circuit to
  return values of different types sometimes resulted in a static type error even
  when the types have a least upper bound (and, if the return type is declared,
  even when the least upper bound is a subtype of the return type).
  For example,
  `circuit f(x: Boolean): [Uint<8>, Uint<8>] { if (x) return [5, 9]; return [17, 4]; }`
  was previously rejected even though both `[5, 9]` and `[17, 4]` have types that
  are subtypes of `[Uint<8>, Uint<8>]`.
  Another effect is that uses of tuples as vector values in `for`, `map`, `fold`,
  and `spread` forms sometimes resulted in a static type error even when the
  types of the tuple elements have a least upper bound.
  For example, `map` over `[[5, 9], [17, 4]]` was rejected but is now accepted.
- The type inferencer now treats `[]` as a proper (non-equivalent) subtype of
  `Vector<0, T>` for every `T`.
  It previously treated `Vector<0, T>` and `[]` as the same type for every `T`,
  ignoring the distinction that a vector type has an element type while `[]`
  does not.
  This turned out to be inappropriate for several reasons:
  - The distinction is evident elsewhere.
    For example, `map((x) => x + 1, v)` rightly type-checks if `v` has type
    `Vector<0, Field>` (because `x` is assigned type `Field`) but rightly
    fails to type-check if `v` has type `[]` (because the type of `x` is unknown).
  - It resulted in a lack of transitivity: `Vector<0, T>` and `Vector<0, U>`,
    `T` != `U`, were each treated as equivalent to `[]` but not to each other.
    Now, all three types are distinct.
  - It led indirectly to some inconsistent behavior.
    For example, where `v` has type `Vector<0, Field>`,
    `map((x) => x + 1, b ? [] : v)` was accepted but
    `map((x) => x + 1, b ? v : [])` was rejected.
    Both are now accepted.
  - It led indirectly to internal compiler errors when dealing with certain
    invalid programs.
    These errors no longer occur.

  A consequence of the new rule is that a value of type `Vector<0, T>` can no
  longer be used where a value of type `[]` is expected, e.g., as the return
  value of a circuit with return type `[]`, nor can it be cast to `[]`.
  This is a **breaking change**: use `[]` instead.

### Changed

- A conditional expression `e0 ? e1 : e2`, where the type of `e0` is `Boolean`,
  previously type-checked only when the type of `e1` or the type of `e2` is a
  subtype of the other.  It now type-checks more generally when the types of the
  branches have a least upper bound, using the corrected interpretation of least
  upper bounds for tuples described above.
  For example, the type of `b ? [5, 9] : [17, 4]`, where `b` has type `Boolean`,
  is `[Uint<0..18>, Uint<0..10>]`, whereas it previously failed to type-check.
- The equality operators `==` and `!=` likewise now type-check more generally
  when the types of the operands have a least upper bound using the corrected
  interpretation of least upper bounds for tuples above.
  For example, `[5, 9] == [17, 4]` now type-checks.
- Use of `map`, `fold`, or `for` over a value of type `[]` now results in a static
  error, as does a zero-length slice of `[]` with a non-constant index.
  This is a **breaking change**: use a value of type `Vector<0, T>` for some
  specific `T` instead, for example `[] as Vector<0, Uint<32>>`.
- The variable bound by a `for` loop over an empty range, such as `0..0`, now
  has a `Uint` type rather than an undefined type, which allows some `for` loop
  bodies to type-check that previously failed due to the undefined type.

## [Toolchain 0.38.102, language 0.30.101, runtime-v1 0.23.100, runtime-v2 0.23.100]

### Fixed

- A ledger update or an `emit` used as a value, such as
  `return counter.increment(1);`, now evaluates to `[]` in the generated
  JavaScript. It previously evaluated to `undefined`.
- The witness-protection program now properly treats `emit` as evaluating
  to `[]` rather than to the value of the emitted payload.

## [Toolchain 0.38.101, language 0.30.101, runtime-v1 0.23.100, runtime-v2 0.23.100]

### Fixed

- The standard library circuit `jubjubSchnorrVerify` and the Compact runtime
  function of the same name now accept one encoding of each signature, where
  they used to accept eight. `JubjubSchnorrSignature.response` was a `Field`,
  whose range is more than eight times the Jubjub scalar order, and the
  verifier reduced it modulo that order, so `response + k * order` verified
  for every `k` from 0 through 7. Anyone holding a valid signature could
  therefore produce seven more valid signatures over the same message without
  the signing key, and a contract that recorded a signature, or a hash of one,
  to refuse its reuse did not recognise them.

### Changed

- `JubjubSchnorrSignature.response` now has type `JubjubScalar`. Previously
  this type was `Field`. This is a **BREAKING CHANGE**: a contract that builds
  a `JubjubSchnorrSignature` from a `Field` needs an `as JubjubScalar` cast,
  and one that reads `response` as a `Field` needs an `as Field` cast. The
  TypeScript type of `response` is still `bigint`, and a circuit now rejects
  a `response` at or above the scalar order as a value that is not of its
  argument type.

- The Compact runtime function `jubjubSchnorrVerify` returns false for a
  `response` at or above the Jubjub scalar order.

- The circuit of `jubjubSchnorrVerify` has changed, so a contract that calls
  it has different ZKIR and different prover and verifier keys when it is
  recompiled.

## [Toolchain 0.38.100, language 0.30.100, runtime-v1 0.23.0, runtime-v2 0.23.0]

### Fixed

- The standard library circuits `secp256k1EcdsaVerify` and
  `secp256r1EcdsaVerify` now return false wherever the verification algorithm
  of FIPS 186-5 section 6.4.2 outputs "reject", where they used to fail in two
  of those cases. A zero `s` failed on its inverse, and a signature
  whose verification point `u1*G + u2*pk` is the identity, which the holder of
  the private key can construct, failed on that point's x-coordinate. A
  contract that branches on the result therefore could not reach its
  invalid-signature branch. A circuit computes a verification even on a branch
  that is not taken, where a signature read from a witness is all zeros, so a
  circuit that verified a witness signature on only one branch could not be
  proved when it took the other.

### Changed

- `secp256k1EcdsaVerify` and `secp256r1EcdsaVerify` reject a signature whose
  `r` is zero, as step 1 of FIPS 186-5 section 6.4.2 requires.

- A circuit that uses a constant of a secp256k1, secp256r1 or Curve25519 type,
  which includes every call of `secp256k1EcdsaVerify` and
  `secp256r1EcdsaVerify`, has different ZKIR and different prover and verifier
  keys when it is recompiled.

### Internal notes

- The compiler loads a constant of a foreign field or curve with the ZKIR
  `load_constant` instruction, where it used to compute the constant in the
  circuit. This covers a default value, a cast of constant bytes, and
  `ecMulGenerator` of a constant 0 or 1. ZKIR has had `load_constant` since
  3.2, which these types already required.

## [Toolchain 0.38.0, language 0.30.0, runtime-v1 0.23.0, runtime-v2 0.23.0]

This release includes all changes for compiler versions in the range between
0.37.100 and 0.38.0; language versions in the range between 0.29.100 and 0.30.0;
and Compact runtimes versions in the range between 0.22.100 and 0.23.0.

### Changed

- The Compact release workflow publishes the ledger 9 and ledger 10 runtimes to
  GitHub Packages as `@lfdt-minokawa/compact-runtime-v1` and
  `@lfdt-minokawa/compact-runtime-v2`. The release summary reports the public
  package version and tarball integrity for downstream publishers.

## [Toolchain 0.37.106, language 0.29.104, runtime-v1 0.22.103, runtime-v2 0.22.105]

Fixes for various issues.

## [Toolchain 0.37.105, language 0.29.103, runtime-v1 0.22.102, runtime-v2 0.22.104]

### Changed

- `serialize` and `deserialize` now produce and accept versioned serialization
  values.  A serialized value has two version bytes, `[0x0, 0x0]` for
  serialization format 0.0, followed by the raw serialized representation.
  `deserialize` fails if the version bytes are not those of the type being
  deserialized.  Serialized sizes are all two bytes larger, and a call to
  `serialize<T, N>` or `deserialize<T, N>` where `N` was exactly the old
  serialized size no longer compiles.  This is a **breaking change**.
- Event payloads are unchanged.  They remain the raw serialized representation,
  without version bytes.
- The runtime's `serialize` and `deserialize` functions take the version bytes
  as two additional required arguments (major and minor).

### Added

- The runtime exports `serializeRaw` which returns the raw serialized
  representation of a value in a buffer of exactly its size.  Generated JS code
  uses it for emitting event payloads.

## [Toolchain 0.37.104, language 0.29.102, runtime-v1 0.22.101, runtime-v2 0.22.103]

### Changed

- When compiling for ledger 10 (`--feature-ledger-10`), `sendShielded`,
  `mergeCoin` and `createZswapInput` take `ShieldedCoinInfo` where they took
  `QualifiedShieldedCoinInfo`, because a contract compiled for ledger 10 holds
  and spends its coins as `ShieldedCoinInfo`. A coin passed to them may have
  been created by an earlier transaction or by this one. This is a breaking
  change: a contract that passes them a `QualifiedShieldedCoinInfo` no longer
  compiles for ledger 10.
- `@midnightntwrk/compact-runtime-v2`: `createZswapInput` takes an
  `EncodedShieldedCoinInfo`, and `ZswapLocalState.inputs` holds
  `ShieldedCoinInfo`s.

### Removed

- When compiling for ledger 10 (`--feature-ledger-10`),
  `QualifiedShieldedCoinInfo`, `sendImmediateShielded`, `mergeCoinImmediate`,
  and the ledger operations `writeCoin` (`Cell`), `insertCoin` (`Set`,
  `NumberedSet`, `Map`) and `pushFrontCoin` (`List`) have been removed. These
  removals enable contract authors to treat coins like any other Compact values
  and allow essentially arbitrary send and receive patterns regardless of
  whether coins were created in the current transaction or previous
  transactions. The removed operations stored the coin's commitment-tree
  position in ledger state, but the client cannot know that position before the
  transaction lands, so reading such a cell in the transaction that wrote it
  failed transcript replay; the ledger never read the position, and on ledger 10
  the transaction builder finds a contract-owned coin's leaf by its commitment.
  Needs a `midnight-js` that resolves settled contract inputs by commitment.
  Compiling for ledger 9 is unchanged.

  To migrate a contract to ledger 10, hold its coins as `ShieldedCoinInfo`
  rather than `QualifiedShieldedCoinInfo`, and use `sendShielded` instead of
  `sendImmediateShielded`, `mergeCoin` instead of `mergeCoinImmediate`, and
  `write`, `insert` and `pushFront`, without the recipient argument, instead of
  the `*Coin` operations.
- `@midnightntwrk/compact-runtime-v2`: `EncodedQualifiedShieldedCoinInfo`, the
  `QualifiedShieldedCoinInfo` encode/decode re-exports,
  `ZswapLocalState.currentIndex` and `hasCoinCommitment` have been removed. The
  last two maintained the client's commitment-to-ordinal map for the removed
  ledger operations, and nothing reads it now.
  `@midnightntwrk/compact-runtime-v1` is unchanged.

### Internal notes

- In `compiler/test.ss`, a test whose source differs between the ledgers is
  written once for each inside `target-case`, and the tests of what only
  ledger 9 has are in a block of their own, run for ledger 9 only. The
  test-center contracts that differ have their ledger 10 form in a `ledger-10`
  directory beside the original.
- `test-center/compact/test.compact` no longer declares a
  `QualifiedShieldedCoinInfo` field, because CI and the e2e smoke tests compile
  that one file for both ledgers.

## [Toolchain 0.37.103, language 0.29.101, runtime-v1 0.22.101, runtime-v2 0.22.102]

### Added

- Two new operations on the `Counter` ledger ADT: `raiseTo(n)` and `lowerTo(n)`.
  `raiseTo(n)` increases the counter's value to `n` if it is not already `n` or
  more, and `lowerTo(n)` decreases the counter's value to `n` if it is not already
  `n` or less.
- A new ledger ADT: `NumberedSet<key_type>`, which is like a `Set` but numbers
  each element of the set with the value of an embedded counter at the time of
  its insertion.
  Inserting an element that is not already in the set via `insert` advances the
  counter by one and via `insertWithoutAdvancing` leaves the counter unchanged.
  The former should be used when keys should receive unique numbers, and the latter
  should be used to allow keys to receive the same numbers.
  Inserting an element that is already in the set changes neither its number
  nor the counter.
  The number associated with an element `x` of a `NumberedSet` value `numberedset`
  can be retrieved via `numberedset.lookup(x)`.
  In addition, `NumberedSet` supports all of the operations of the `Set` ADT
  as well as all of the operations of the `Counter` ADT.
  The `Counter` operations give access to the embedded counter.
  `NumberedSet`'s `insert`, `insertWithoutAdvancing`, `increment`, `decrement`,
  `raiseTo` and `lowerTo` operations are non-contentive: none of them
  interferes with another, so a circuit can, for example, insert an element, and thereby advance the counter,
  without conflicting with a concurrent transaction that does the same.
  In TypeScript, a `NumberedSet` field is an object with a `read()` method,
  rather than a getter as for `Counter`, and iterating over a `NumberedSet` value
  yields `[element, number]` pairs, rather than just elements as for `Set`.

## [Toolchain 0.37.102, language 0.29.100, runtime-v1 0.22.101, runtime-v2 0.22.102]

### Added

- Circuits compiled for ledger 10 (`--feature-ledger-10`) can verify other
  proofs.  Ledger 10's standard library has a new type `Accumulator` and new
  circuits `verifyProof`, `prepareVerification`, `accumulate`, and
  `verifyAccumulator`; ledger 9's does not, so without the flag these names are
  not defined.  `verifyProof(vk, publicInputs, proof)`
  verifies one inner proof.  To verify several with one accumulator,
  `prepareVerification(vk, publicInputs, proof)` partially verifies an inner
  proof against a verifying key read from a file at compile time and returns
  an `Accumulator` holding its final check;
  `accumulate` combines accumulators, and `verifyAccumulator` exposes one to be
  checked with the transaction's own proof.  An inner proof that carries an
  accumulator is verified by passing that accumulator, from a witness or an
  argument of the exported circuit, in its public inputs.  The standard library
  documentation gives the full rules; among them:
  - each accumulator is used exactly once, and a branch of an `if`, or the code
    after a `return` inside one, cannot use one bound outside it;
  - the key file is a regular `.verifier` file of at most 1 MiB, resolved
    first from the directory of the file containing the call;
  - a constructor cannot call `prepareVerification`;
  - public inputs and proofs derived from witness data must be wrapped in
    `disclose`, and calling `prepareVerification` under a witness-dependent
    condition discloses that condition.

  **Proving a circuit that verifies proofs needs a proof server built on zkir
  `4.0.0-rc.2` or later.**  The one in ledger `10.1.0.0-rc.0` is built on
  `4.0.0-rc.1`.

- `@midnightntwrk/compact-runtime-v2`, the runtime for ledger 10, has new
  functions `prepareVerification`, `accumulate`, and `verifyAccumulator`,
  records the inner proofs a circuit verifies in a new `innerProofs` field of
  `PartialProofData`, and checks each one when the circuit runs, with its new
  dependency `@midnightntwrk/zkir-v4`.  Code generated for ledger 10 sets
  `innerProofs` in each `partialProofData`.  `@midnightntwrk/compact-runtime-v1`
  and code generated for ledger 9 are unchanged.  Pass
  `innerProofs` as the last argument of `proofDataIntoSerializedPreimage`: the
  parameter is optional, so leaving it out type-checks but proving fails.

### Changed

- Ledger 10's standard library now exports `Accumulator`, `verifyProof`,
  `prepareVerification`, `accumulate`, and `verifyAccumulator`.  A contract that
  imports `CompactStandardLibrary` and also defines one of these names at its
  top level no longer compiles with `--feature-ledger-10`; rename its own
  definition.

## [Toolchain 0.37.101, language 0.29.0, runtime-v1 0.22.101, runtime-v2 0.22.101]

### Added

- The Compact runtime type descriptors now have support for serialization and
  deserialization.  There are three new required members in the `CompactType`
  interface: a readonly `rawSerializedSize` property and the methods
  `serializeRaw` and `deserializeRaw`.  They are implemented for the runtime's
  built-in descriptors.  Compiler-generated descriptors have implementations of
  the new methods.  This is a **breaking change** for DApps that use
  hand-written descriptors.

- The runtime exports `serialize` and `deserialize` functions built on the
  descriptor methods.

### Changed

- The JavaScript backend now implements serialization and deserialization using
  the type's descriptor.  **The serialization format is unchanged.**

- The ZKIR backend now uses ZKIR 3.1 byte vector instructions to build
  serialized representations.  Circuits that use `serialize`, `deserialize`, or
  `emit` will compile to different ZKIR output so their prover and verifier keys
  will change.

### Internal notes

- The `expand-serialize` pass and its `Lnoserialize` output language have been
  removed.  The static checks for `serialize`, `deserialize`, and `emit` are
  moved into `infer-types`.

- `serialize` and `deserialize` forms are carried through to the TypeScript and
  ZKIR backends.

- This is generally a code quality improvement for both JS (vectors are now
  serialized and deserialized in a loop instead of in unrolled code, for
  instance, see issues
  [#633](https://github.com/LFDT-Minokawa/compact/issues/633) and
  [#634](https://github.com/LFDT-Minokawa/compact/issues/634)) and ZKIR
  (resulting in smaller circuits except for some simple cases that could be
  further optimized).

- The runtime API is chosen to be a "streaming" one that writes into and reads
  from a `Uint8Array` buffer, rather than concatenating and slicing
  `Uint8Array`s.  It's intended for the compiler's implementation, but this
  choice does make hand-written descriptors more delicate.

## [Toolchain 0.37.100, language 0.29.0, runtime-v1 0.22.100, runtime-v2 0.22.100]

### Added

- The compiler flag `--feature-ledger-10` compiles a contract for ledger 10
  rather than ledger 9, which remains the default.  Under the flag the
  generated code imports `@midnightntwrk/compact-runtime-v2`, the circuits are
  ZKIR 4.0 rather than ZKIR 3.1, and the proving keys are generated by
  `zkir-v4` rather than `zkir-v3`.  The circuits themselves are the same for
  both ledgers; their keys are not.  `--ledger-version` and `--runtime-version`
  given with the flag print the ledger 10 versions.

  **Contracts compiled with the flag need a ledger 10 network and its proof
  server.**

- `fixup-compact` takes `--feature-ledger-10` as well, and treats the program
  as one written for ledger 10: it uses ledger 10's standard library, ledger
  operations and table of renamed identifiers.  `compact fixup` passes the flag
  on.  `format-compact` needs no flag, because it does not read the standard
  library.

- `@midnightntwrk/compact-runtime-v2` is the Compact runtime for ledger 10,
  built on `@midnightntwrk/onchain-runtime-v5`.  It has the API of
  `@midnightntwrk/compact-runtime-v1`.

- The compiler release includes the `zkir-v4` key-generation binary, from
  midnight-zkir `zkir-4.0.0-rc.2`, beside `zkir-v3`.

- `contract-manifest.json` records the versions of the on-chain runtime and of
  zkir that the contract was compiled for, as `onchain-runtime-version` and
  `zkir-version`.

### Changed

- The Compact runtime package `@midnight-ntwrk/compact-runtime` is renamed
  `@midnightntwrk/compact-runtime-v1`: the scope loses its hyphen and the name
  gains `-v1`.  This is a breaking change: generated code imports the new
  name, so an application must depend on `@midnightntwrk/compact-runtime-v1`
  and import from it.  The package is otherwise unchanged, and is still built
  on `@midnightntwrk/onchain-runtime-v4`, for ledger 9.

### Internal notes

- `compiler/target.ss` holds what differs between the two ledgers: the runtime
  package and its version, the on-chain runtime and zkir versions, the ZKIR
  version written into `.zkir` files, and the key-generation binary.  The
  passes read the current target rather than testing the flag.
- The runtime for ledger 9 moves from `runtime` to
  `runtime/compact-runtime-v1`, and its flake package from `runtime` to
  `runtime-v1`.  The runtime for ledger 10 is in `runtime/compact-runtime-v2`,
  a copy of it that imports `@midnightntwrk/onchain-runtime-v5`, and its flake
  package is `runtime-v2`.  Each package has its own version, and the header of
  a changelog entry names both, as `runtime-v1` and `runtime-v2`.
- `release-runtime.yml` publishes the runtime packages to GitHub Packages of
  the `midnightntwrk` organisation and then to npmjs.org by npm Trusted
  Publishing.  They no longer pass through `midnight-ntwrk/artifacts`, whose
  promotion workflow reads the `@midnight-ntwrk` scope only.
- `compiler/test.ss` runs its contract-info, ZKIR and JavaScript tests once for
  each target.
- The standard library, the ledger ADT definitions, the native declarations and
  the old-name aliases are in `compiler/ledger-9` and `compiler/ledger-10`, one
  copy for each ledger, and the compiler reads the current target's.  A source
  map therefore names the standard library as
  `compiler/ledger-9/standard-library.compact` or
  `compiler/ledger-10/standard-library.compact`.  `doc/ledger-adt.mdx` is
  generated from both sets of definitions and marks each ADT and operation that
  only one ledger has.
  Expected output is written for ledger 9, and the test driver rewrites the
  ZKIR version and the runtime package in it for ledger 10.
- For the devtool tests to pass, upon a final release of the toolchain,
  `tools/compact/output/compile/compact_help.txt` needs the paragraph for the
  `--feature-ledger-10` flag.

## [Toolchain 0.37.0, language 0.29.0, runtime 0.22.0]

This release includes all changes for compiler versions in the range between
0.36.100 and 0.37.0; language versions in the range between 0.28.100 and 0.29.0;
and Compact runtime versions in the range between 0.21.100 and 0.22.0.

## [Toolchain 0.36.113, language 0.28.102, runtime 0.21.105]

### Fixed

- A cast of a constant `Field` or `Bytes` value to a `Uint` or enum type are
  preserved when the constant is out-of-range.

### Changed

- Reporting of duplicate parameter names has been improved, specifically when
  a pattern name conflicts with one of the non-pattern formal parameters.
- Tracking of witness data through ledger calls involving ADTs is stricter
  with nested Map accesses.  This is a breaking change because it can identify
  additional undeclared disclosures.
- Checking of shielded coin claims is now stricter.  This is a breaking change
  because some calls that previously succeeded can now fail.
- The arguments to a structure construction form were previously evaluated
  in field order and are now evaluated in lexical order.  This is technically
  a breaking change but unlikely to affect any contracts in practice.

### Internal notes

- Simplified the cast of `Uint` to `Boolean`.
- Improved handling of certain constants in resolve-indices/simplify.
- The frontend renames block locals to avoid conflicts in future passes.
- Fixed a fab size computation error.

## [Toolchain 0.36.112, language 0.28.101, runtime 0.21.104]

### Changed

- Pulls in onchain-runtime 4.0.2 and updates `zkir-v3-wasm` input to match
  `zkir-v3`.

## [Toolchain 0.36.111, language 0.28.101, runtime 0.21.103]

### Changed

- The compiler now complains if the constructor attempts to call an operation
  that requires the contract's state to be already initialized. This includes some
  natives and some ledger operations as listed in Compact language reference.
  
### Internal notes

- There is now a single pass (`reject-constructor-forbidden-ops`) that
  rejects some operations in the constructor, including contract calls, event emits,
  and calls to forbidden ledger operations or natives.
- To determine if an operation is forbidden in the constructor,
  natives and ledgger operation now use
  `(allowed-in-constructor b)` where `b` is a boolean literal in
  `midnight-natives.ss` and `midnight-ledger.ss`, respectively
- The `ledger-adt.mdx` spells out which operations cannot be called in a constructor
  and is directly generated from `midnight-ledger.ss` upon running `./compiler/go`.
  However, for the natives, this is documented manually in
  `CompactStandardLibrary/exports.md`.

## [Toolchain 0.36.110, language 0.28.100, runtime 0.21.103]

### Fixed

There are fixes for three small issues.

- `sha512` now rejects inputs that contain opaque types.  This matches the other
  byte-oriented hashing functions in the standard library (`persistentHash`,
  `persistentCommit`, and `keccak256`).  `sha512` was inadvertently omitted from
  the list.

- The Compact runtime descriptor for `enum` types had a bug in `fromValue`
  (deserialization).  The JS left shift uses the right operand mod 32.  This
  function is hardened so that it (1) rejects encodings that are too long
  outright, and (2) multiplies instead of bit shifting.  This issue could not be
  triggered by a valid encoding of an enum unless it had more than 2^32
  elements.

- The Compact runtime used the `Field` descriptor for `JubjubScalar`.  This
  allows encoding and decoding values outside the `JubjubScalar` range.  The
  compiler is careful to avoid allowing such values but the runtime descriptor
  did not prevent them.  A proper descriptor is implemented that rejects invalid
  values on both encoding and decoding.

## [Toolchain 0.36.109, language 0.28.100, runtime 0.21.102]

### Added

- The Compact language now allows casts in both directions between
  `JubjubScalar` and `Bytes<32>`.  These follow the same rules as the foreign
  field casts: casts to `Bytes<32>` cannot fail because every `JubjubScalar`
  value is representable, and casts to `JubjubScalar` will reduce modulo the
  field order if the represented value is too big.

### Fixed

- Serialization and deserialization of `JubjubScalar` failed, because they tried
  to use `Bytes<32>` casts that were not supported in the language.  This change
  fixes GitHub [issue #938](https://github.com/LFDT-Minokawa/compact/issues/938)
  by adding the casts to the language rather than adding an internal-only
  conversion facility.  This fits with the longer-term plan to make the
  available casts more systematic and less ad hoc.

## [Toolchain 0.36.108, language 0.28.0, runtime 0.21.102]

### Fixed

- Fix for GitHub [issue #943](https://github.com/LFDT-Minokawa/compact/issues/943).
  A bug in `inline-circuits` could result in an internal error for calls to
  `serialize` with certain deeply nested structures.

## [Toolchain 0.36.107, language 0.28.0, runtime 0.21.102]

### Changed

- The standard library documentation for `serialize` and `deserialize` is
  expanded to actually describe what is implemented and what programmers can and
  should rely on.
- There is a cosmetic change to the parameter name `x` to be more informative:
  `value` for `serialize` and `bytes` for `deserialize`.  This was reflected in
  the implementation in `midnight-natives.ss` for clarity.  This actually causes
  a change in generated JS code so the compiler version is incremented.

## [Toolchain 0.36.106, language 0.28.0, runtime 0.21.102]

### Fixed

- The compiler's check that exported circuits cannot modify `sealed` ledger
  fields now looks inside tuple and vector literals and the arguments of `map`
  and `fold`, including `for` loops over a computed vector.  Fixes issue
  [#932](https://github.com/LFDT-Minokawa/compact/issues/932).

## [Toolchain 0.36.105, language 0.28.0, runtime 0.21.102]

### Fixed

- Compact JavaScript runtime now treats every hex spelling of a contract
  address as one contract. `createCircuitContext` and `crossContractCall` used
  to key per-contract state and the re-entrancy guard by the address as it was
  spelled, so a call into a contract that was already executing was not refused
  when the two spellings differed in case, and ran against a second copy of
  that contract's state. Both now use the lowercase spelling.

### Changed

- `createCircuitContext` rejects a `contractAddress` that is not a contract
  address with a `CompactError`.

### Added

- The Compact runtime exports `canonicalContractAddress`, which checks that a
  value is a contract address and returns its lowercase spelling.

## [Toolchain 0.36.104, language 0.28.0, runtime 0.21.101]

**This change was already released as 0.36.1.**

### Fixed

- Fix for [issue #616](https://github.com/LFDT-Minokawa/compact/issues/616).
  This was an upstream bug in the ZKIR key-generation binary, it is fixed by
  updating our ZKIR dependency version 3.2.1 which contains the fix.

- Fix for [issue #856](https://github.com/LFDT-Minokawa/compact/issues/856).
  A partial fix was made but it contained a bug that still triggered a typecheck
  failure.

## [Toolchain 0.36.103, language 0.28.0, runtime 0.21.101]

### Fixed

- Compact JavaScript runtime now accepts a shielded coin whose value does not
  fit in 64 bits. It used to reject one when it created or looked up the coin's
  commitment, although `ShieldedCoinInfo.value` is a `Uint<128>`, so a circuit
  that received, merged or sent such a coin through the standard library failed
  before it could be proven.

## [Toolchain 0.36.102, language 0.28.0, runtime 0.21.100]

### Fixed

- The compiler no longer fails with an internal error when a circuit calls
  `resetToDefault()` on a `MerkleTree` or `HistoricMerkleTree` of depth in
  `[16, 32]`, or stores a default tree of such a depth in a `Map` with
  `insertDefault()` or `insert()`.

## [Toolchain 0.36.101, language 0.28.0, runtime 0.21.100]

### Fixed

- Compact JavaScript runtime now keeps a leading U+FEFF when it reads an
  `Opaque<'string'>` value. It used to drop the character as a byte order
  mark, so the string no longer matched the bytes stored on the ledger, and a
  circuit that returned it, wrote it back, compared it with another string or
  used it as a map key could not be proven.

## [Toolchain 0.36.100, language 0.28.0, runtime 0.21.0]

### Changed

- `zkir-v3-natives.ss` and `zkir-v3-library.compact` and the mechanism to pull them
  within scope in `expand-modules-and-types` pass have been removed. They are now
  simply included in `midnight-natives.ss` and `standard-library.compact`. This
  changes the `sources` of generated sourcemap `contract/index.js.map` when a contract
  uses a functionality that was previously in `zkir-v3-library.compact`.

## [Toolchain 0.36.0, language 0.28.0, runtime 0.21.0]

This release includes all changes for compiler versions in the range between
0.35.100 and 0.36.0; language versions in the range between 0.27.100 and 0.28.0;
and Compact runtime versions in the range between 0.20.100 and 0.21.0.

## [Toolchain 0.35.114, language 0.27.100, runtime 0.20.104]

### Fixed

- The compiler no longer fails with an internal error when a circuit
  subtracts a foreign field value from itself, such as `k - k` for a
  `Secp256k1Scalar` `k`, including when the two operands become the same
  only after inlining.  Fixes issue
  [#866](https://github.com/LFDT-Minokawa/compact/issues/866).

## [Toolchain 0.35.113, language 0.27.100, runtime 0.20.104]

### Fixed

- The compiler no longer fails with an internal error on a cast to a foreign
  field type (`Secp256k1Base`, `Secp256k1Scalar`, `Secp256r1Base`,
  `Secp256r1Scalar`, `Curve25519Base` or `Curve25519Scalar`) when the cast is a
  constant, such as `(1 as Bytes<32>) as Secp256k1Base`, or when its result is
  never used, such as a struct field that is never read.

## [Toolchain 0.35.112, language 0.27.100, runtime 0.20.104]

### Fixed

- The compiler no longer fails with an internal error for `*` or `+` on
  operands of a nominal `Uint` type whose result range equals the type's own
  range, such as `x * y` where `x` and `y` have type `Bit` declared by
  `new type Bit = Uint<1>`.  Fixes issue
  [#881](https://github.com/LFDT-Minokawa/compact/issues/881).

## [Toolchain 0.35.111, language 0.27.100, runtime 0.20.104]

### Fixed

- Casting `Secp256k1Base`, `Secp256k1Scalar`, `Secp256r1Base`,
  `Secp256r1Scalar`, `Curve25519Base`, or `Curve25519Scalar` to a `Uint` type
  is now reported as a type error instead of failing with an internal error.
  Fixes issue [#880](https://github.com/LFDT-Minokawa/compact/issues/880).
- Casting any field type other than `Field`, including `JubjubScalar`, to an
  enum type is now reported as a type error instead of failing with an
  internal error.
- Casting any field type other than `Field` to `Boolean` is now always a type
  error. These casts used to be accepted in pure circuits, and failed when
  compiled to a ZK circuit.

## [Toolchain 0.35.110, language 0.27.100, runtime 0.20.104]

### Changed

- The `zkir-v3` binary shipped with the compiler now comes from the
  midnight-zkir release candidate `zkir-3.2.0-rc.2`.

## [Toolchain 0.35.109, language 0.27.100, runtime 0.20.104]

### Changed

- Every circuit declared in a contract type must have a proof, since a
  cross-contract call is matched by the ledger against the called circuit's
  proof. Marking a circuit declaration in a contract type `pure` is now a
  compile-time error, since a pure circuit has no proof.
  A `contract implements` declaration is likewise rejected when the
  implementing circuit is declared `pure`. The arguments of every cross-contract
  call must be disclosed and the exemption for calls declared `pure` is gone with
  the declarations.
- `compact-runtime`: conformance of a resolved module checks that every declared
  circuit is implemented by a provable circuit (the `Provability` check) and
  nothing about purity. The `PureInterfaceCircuit` failure kind and the `Purity`
  conformance check are removed, as are the `pure` field of
  `InterfaceCircuitDeclaration` and the never-read `pureCircuits` field of
  `Module` (with the `PureCircuit` and `PureCircuits` types); `CircuitSignature`
  keeps its `pure` field as information. The compiler no longer emits `pure` for
  the circuits of a contract type in `declaredInterfaces` or in
  `contract-info.json`.

### Fixed

- An exported circuit whose only public effect is a cross-contract call on an
  address that is not read from the ledger (for example, an argument) now gets
  a ZKIR and a verifier key. Previously the call's claim was emitted without a
  proof to cover it, so the circuit could not be submitted or called.
- A program that declares a contract type no longer has to import
  `CompactStandardLibrary` for its cross-contract calls to compile. The call's
  claim is made on the library's `kernel`, and without the import the compiler
  failed with an internal error once the calling circuit needed a proof.

## [Toolchain 0.35.108, language 0.27.0, runtime 0.20.103]

### Fixed

- The compiler no longer fails with an internal error when a circuit needs a
  default value of type `Curve25519Base`, `Curve25519Scalar`, or
  `Curve25519Point`, such as in `none<Curve25519Point>()` or the unused side
  of an `Either`.  Fixes issue
  [#868](https://github.com/LFDT-Minokawa/compact/issues/868).

## [Toolchain 0.35.107, language 0.27.0, runtime 0.20.103]

### Fixed

- A cross-contract call's proof now binds the callee circuit named at the call
  site. The compiler now emits the entry-point hash as a constant of the call
  site.  Contracts that make cross-contract calls must be recompiled to get the
  fix.

## [Toolchain 0.35.106, language 0.27.0, runtime 0.20.102]

- Fix issue [#847](https://github.com/LFDT-Minokawa/compact/issues/847).
  When the witness-protect program encountered a tuple used as an array,
  it used the first tuple value as a representative for all of the elements
  of the the array, which when an atomic element is recognized as a Boolean
  constant the actual value of which in some other elements might not have
  the same Boolean value.

## [Toolchain 0.35.105, language 0.27.0, runtime 0.20.102]

### Removed

- The ZKIR-v2 backend passes (`zkir-passes`) and the `--feature-zkir-v3` flag are
  removed. The compiler now defaults to ZKIR-v3. Passing
  `--feature-zkir-v3` is now an error. `--ledger-version` now always prints
  the version of the `zkir-v3` dependency.
  
### Internal notes

- For the devtool tests to pass, upon a final release of the toolchain,
  the `tools/compact/output/compile/compact_help.txt` 
  needs to be updated to drop `--feature-zkir-v3` flag.
  
## [Toolchain 0.35.104, language 0.27.0, runtime 0.20.102]

### Fixed

- Compact JavaScript runtime's conformance check for dynamically resolved
  contract calls now recognizes the types `Secp256r1Base`, `Secp256r1Scalar`,
  `Secp256r1Point`, `Curve25519Base`, `Curve25519Scalar` and
  `Curve25519Point`. A call to a contract type that declares a circuit with
  one of these types in its signature previously failed to resolve, reporting
  the callee's module as unreadable, as though a newer compiler had built it.

## [Toolchain 0.35.103, language 0.27.0, runtime 0.20.101]

### Fixed

- A circuit that returns a conditional expression whose else branch is `[]`,
  such as `return b ? f() : [];`, now returns `[]` from the generated
  JavaScript when the condition is false. It previously returned `undefined`.

## [Toolchain 0.35.102, language 0.27.0, runtime 0.20.101]

### Fixed

- Compact JavaScript runtime's `assert` now returns `[]`, so a successful
  `assert` produces the value `[]` in generated JavaScript, as the language
  reference specifies. Wherever an assert's value was used, such as
  `return assert(...)` or `[assert(...), x]`, it previously produced
  `undefined`.
- The compiler no longer fails with an internal error on a conditional
  expression with an `assert` in one branch and a `[]` literal in the
  other, such as `b ? assert(...) : []`.

## [Toolchain 0.35.101, language 0.27.0, runtime 0.20.100]

### Fixed

- `serialize` and `deserialize` now work for values whose types are or contain
  structural and nominal type aliases.

- `serialize` and `deserialize` now raise an appropriate not-yet-implemented
  exception when asked to operate on values whose types are or contain
  `Secp256k1Point`, `Secp256r1Point`, or `Curve25519Point`.

## [Toolchain 0.35.100, language 0.27.0, runtime 0.20.100]

### Fixed

- Compact JavaScript runtime now encodes every `Secp256k1Point` and
  `Secp256r1Point` identity point the same way, with both coordinates 0,
  whatever coordinates the JavaScript value carries.

## [Toolchain 0.35.0, language 0.27.0, runtime 0.20.0]

This release includes all changes for compiler versions in the range between
0.34.100 and 0.35.0; language versions in the range between 0.26.100 and 0.27.0;
and Compact runtime versions in the range between 0.19.100 and 0.20.0.

## [Toolchain 0.34.113, language 0.26.106, runtime 0.19.106]

### Changed

- The `zkir-v3` binary shipped with the compiler now comes from the
  midnight-zkir release candidate `zkir-3.1.0-rc.1`, whose binary encoding
  puts every ZKIR 3.0 instruction and type where compactc 0.34.0 did and
  appends the ZKIR 3.1 additions after them. The `zkir-v3` shipped since
  0.34.103 put those additions in the middle, so a ZKIR 3.0 reader could not
  decode the IR in its prover keys correctly. The release candidate also
  restores the ZKIR 3.0 circuit for `encode` on `Bytes<32>`. Instruction
  names and fields in `.zkir` files are unchanged.

  **This change applies only with the flag `--feature-zkir-v3`.**

### Fixed

- `compactc --feature-zkir-v3 --ledger-version` prints the version of the
  `zkir-v3` dependency, `zkir-3.1.0-rc.1`. Since 0.34.103 it printed the whole
  `flake.nix` line declaring that dependency, because the version was read
  from a `midnight-ledger/` URL and the dependency had moved to midnight-zkir.

### Internal notes

- `zkir-v3` and test-center's `zkir-v3-wasm` track the tag `zkir-3.1.0-rc.1`
  rather than a revision.

- The end-to-end smoke test also checks `--ledger-version` with
  `--feature-zkir-v3`, and `LEDGER_VERSION_REGEX` is anchored, so output that
  merely contains a version no longer passes.

## [Toolchain 0.34.112, language 0.26.106, runtime 0.19.106]

### Added

- Compact reference and API documentation updates for the various new and modified
  language features, including dynamic cross-contract calls and the new foreign
  fields and points, plus various other documentation updates, corrections, and
  clarifications.

### Fixed

- An issue in the type inferencer that could result in internal errors
  rather than appropriately descriptive error messages for casts of foreign
  field values to values of `Field` and `Uint` types.

## [Toolchain 0.34.111, language 0.26.106, runtime 0.19.106]

### Added

- The standard library has a new circuit `secp256r1EcdsaVerify` that verifies
  an ECDSA signature over the secp256r1 (also known as P256) curve and
  returns a boolean value telling whether the verification succeeded.  Like
  `secp256k1EcdsaVerify`, it asserts that the public key is not the identity.
  A public key recovered off-circuit with the runtime's `secp256r1EcdsaRecover`
  can now be verified in circuit.

  **This feature requires the flag `--feature-zkir-v3`.**

- The standard library has a new circuit `ed25519Verify<#n>` that verifies an
  Ed25519 signature (RFC 8032) over an `n`-byte message and returns a boolean
  value telling whether the verification succeeded.  The challenge is hashed
  in-circuit with `sha512`.  It asserts that the public key is not the
  identity.

  **This feature requires the flag `--feature-zkir-v3`.**

### Changed

- Compiled contracts now also reject a `Curve25519Point` passed in from
  JavaScript that is on the curve but outside the prime-order subgroup, that
  is, one with a small-order component.  Circuits can only hold subgroup
  points, so such a point used to be computed with off-circuit and then fail
  at proving time; it is now a type error.  `isValidCurve25519Point` checks
  subgroup membership as well.  secp256k1 and secp256r1 have cofactor 1, so
  they need no such check.

## [Toolchain 0.34.110, language 0.26.105, runtime 0.19.105]

### Added

- Add `secp256r1EcdsaRecover` to the Compact JavaScript runtime.  Given a
  32-byte message hash, an ECDSA signature and a recovery id,
  it returns the corresponding secp256r1 public key.

  Recovery runs off-circuit, as it does for secp256k1.  The standard library
  has no secp256r1 equivalent of `secp256k1EcdsaVerify` yet, so a recovered
  secp256r1 key cannot be constrained in circuit.

### Changed

- Compiled contracts now reject invalid `Secp256k1Point`, `Secp256r1Point` and
  `Curve25519Point` values passed in from JavaScript as circuit or constructor
  arguments or as witness results.  A point is invalid if a coordinate is
  outside the curve's base field, or if it is not on the curve. An
  invalid point is now a type error instead of being computed with.

## [Toolchain 0.34.109, language 0.26.105, runtime 0.19.104]

### Added

- `kernel.caller()` ledger operation returns the caller of a circuit invocation
  as `Maybe<PublicAddress>`:
  - `left(addr)` when called by contract `addr`;
  - `right(addr)` when this is a top-level call and every unshielded input of
    the containing intent is owned by user `addr` (their unshielded address);
  - `none` otherwise, and always in a constructor.

  The ledger derives the top-level value from the intent's unshielded inputs,
  which the wallet adds when it balances the transaction, after the transcript
  that read `caller` was fixed by proving. Off-chain execution records `none`
  for a top-level call, so such a call fails on chain with a read mismatch
  whenever the balanced intent's unshielded inputs all belong to one user.
  `left(addr)` is reliable: the runtime sets the calling contract for callees
  and the ledger gives a claiming contract precedence over the inputs. Until
  an intent can explicitly set the top-level caller, read `kernel.caller()` only where
  the call is known to come from a contract.
- `PublicAddress` standard library type alias for
  `Either<ContractAddress, UserAddress>`.

## [Toolchain 0.34.108, language 0.26.104, runtime 0.19.104]

### Added

- There is one new cast available, from `Bytes<64>` to `Curve25519Scalar`.  The
  semantics is the same as the other from-bytes casts for foreign fields---it
  performs modular reduction by the field modulus of the value represented by
  the byte vector.

  **This feature requires the flag `--feature-zkir-v3`.**

## [Toolchain 0.34.107, language 0.26.103, runtime 0.19.104]

### Fixed

- `compactc --version` now reports the release it was built from, including any
  prerelease identifier and the commit. It previously reported only the
  major.minor.bugfix triple, so every candidate for a release reported that release.

  The version a build reports is now a fact about the build.
  Builds that are not releases report `-dev`: the scheduled build
  and the on-demand dev publish have no release to name, and a dev publish is
  installable, so one reporting the same shape as a finished release could pass
  for it. `-dev` sorts below every release of the same triple, so a version
  check that wanted a release fails instead of passing. That is also the value
  committed in `compiler/version-config.ss`, so a build nothing stamped cannot
  pass for a release either.

  The commit is reported beside the version rather than inside it --
  `0.34.102-rc.2 (a1b2c3d4e 2026-09-10)` -- and is recorded in full in `contract-info.json` and
  `contract-manifest.json` as a new `compiler-commit` field, leaving
  `compiler-version` a valid semver string. That string is what gets pinned in
  CI and compared by tooling, and semver build metadata is not reliably ignored
  in comparison, so a version carrying it reads as a different version.

  `compactc --version --verbose` reports `release`, `commit-hash`,
  `commit-date`, `language-version` and `runtime-version` as separate fields,
  so a script need not parse one out of the other and a bug report needs one
  command rather than three. Fields the build did not record read `unknown`
  rather than being dropped, so the set of fields does not depend on how the
  compiler was built.

  Release candidates still satisfy the same `pragma compiler_version`
  constraints as the release they are candidates for.

- The first of `--help`, `--version`, `--language-version`, `--ledger-version`
  and `--runtime-version` on the command line is the one that acts. Flag
  actions used to run mid-parse, so `--ledger-version --feature-zkir-v3`
  reported the zkir-v2 ledger version -- the feature flag had not been seen
  yet -- while the reverse order reported v3. Both orders now report v3.

- `format-compact --version` and `fixup-compact --version` report the commit
  and its date the same way as `compactc --version`: the three tools share one
  version printer.

## [Toolchain 0.34.106, language 0.26.103, runtime 0.19.104]

### Added

- The standard library now has support for `sha512` hashing.  The signature is
  like `persistentHash` (that is, SHA-256) and `keccak256`, except that the
  return type is `Bytes<64>`.  There is a corresponding function `sha512`
  exported from the Compact runtime.

  **This feature requires the flag `--feature-zkir-v3`.**

## [Toolchain 0.34.105, language 0.26.102, runtime 0.19.103]

### Added

- The standard library now has support for the Curve25519 curve.  It exports two
  new field types `Curve25519Base` and `Curve25519Scalar` and a new point type
  `Curve25519Point`.  They are similer to the secp256k1 and secp256r1 foreign
  curves, with the exception that the JavaScript point type does not have an
  identity flag.  The curve is a twisted Edwards curve and the identity point is
  `{ x: 0, y: 1 }`.

  The fields and curve points support the same operations as the other foreign
  fields and curve points.  The Compact runtime exports types, constants, and
  functions analogous to the ones for the other foreign fields and curves.

  **This feature requires the flag `--feature-zkir-v3`.**

## [Toolchain 0.34.104, language 0.26.101, runtime 0.19.102]

- Any call to the Compact standard library implementations of `jubjubSchnorrVerify`
  and `secp256k1EcdsaVerify` that passes the identity point as the public key now
  results in a failed assertion, because doing so is inherently unsafe.
  This is a **breaking change**.

## [Toolchain 0.34.103, language 0.26.100, runtime 0.19.102]

### Added

- The standard library now has support for the secp256r1 (also known as P256)
  curve.  It exports two new field types, `Secp256r1Base` and `Secp256r1Scalar`,
  and a new point type `Secp256r1Point`.  These behave exactly as the similar
  secp256k1 curve.

  The fields support equals and not-equals comparisons (not relational
  comparisons) and the full set of arithmetic operations `+`, (binary) `-`, `*`,
  `neg`, and `inv`.  The point cannot be constructed in Compact code but it has
  accessors `secp256r1PointX` and `secp256r1PointY`.  The point type supports
  `ecAdd`, `ecMul`, and `ecMulGenerator`.

  The Compact runtime exports an interface `Secp256r1Point` for the point type.
  The interface is identical to `Secp256k1Point`, with a read-only `identity`
  boolean property to indicate the (additive) identity point.  There are also
  descriptors and implementations of the arithmetic operations in the Compact
  runtime.

  The runtime also exports constants for the field modulus and the maximum field
  values for the new field types.

  **This feature requires the flag `--feature-zkir-v3`.**

### Fixed

- Fixed a bug in `default` values for secp256k1 field types in ZKIR.  A literal
  0 was used, which has type `Scalar<BLS12-381>`, so the resulting ZKIR code was
  not well-typed.  Instead, we need to cast that value (indirectly through
  `Bytes<32>`) to the correct secp256k1 field type.

### Removed

- `SECP256K1_LOW_LIMB_BOUND` is removed.  It's purely an implementation detail that
  does not need to be exposed by the runtime.  This feature was introduced in
  Compact runtime 0.19.100, so it's not a breaking change with respect to the
  released 0.19.0.

## [Toolchain 0.34.102, language 0.26.0, runtime 0.19.101]

### Fixed

The `deserialize` operator now requires the byte representing a `Boolean`
value to be either 0 or 1.

## [Toolchain 0.34.101, language 0.26.0, runtime 0.19.101]

### Added

- Cross-contract calls now resolve their callee's implementation at run time
  rather than importing it at compile time.
  A caller no longer names the module implementing the contract deployed at the
  call target: the application supplies one, and the runtime checks it against
  both the caller's contract type and the chain before entering it. Deploying a
  new implementation at an address no longer means recompiling its callers.
- Every generated contract module gains two tables:
  * `declaredInterfaces` — for each contract type the contract calls through,
    the circuit signatures that type declares. Passed to `crossContractCall` at
    the call site, because the descriptor lives in the caller's module and the
    runtime is reached *from* it.
  * `circuitSignatures` — one entry per external circuit name, carrying `pure`,
    `provable`, `argumentTypes` and `resultType`. This is the callee side of
    that comparison.
    Both appear in the emitted `.d.ts`. The `expectedVk` table is unchanged, 
    but is now checked past the called circuit — see below.
- Adds the runtime machinery behind the above. New modules, all re-exported
  from the package index:
  * `providers.ts` — `ContractModuleProvider`, a user-supplied
    `resolve(address)` returning a `ModuleThunk` for the module deployed there,
    or `undefined` when the application has no binding for it. `resolve` is
    synchronous and total; loading is deferred into the thunk.
  * `module.ts` — `Module`, the exports the runtime needs from a callee, plus
    `ContractCtor`, `ContractInstance`, `ProvableCircuit(s)`, `PureCircuit(s)`.
  * `interface-descriptor.ts` — `SignatureType`, `InterfaceDescriptor`,
    `CircuitSignature(s)`, `DeclaredInterfaces` and friends: the type language
    the two emitted tables are written in.
  * `conformance.ts` — `checkConformance` and `signatureTypesEqual`, which
    compare a resolved module's signatures against the caller's contract type
    under six rules (`Existence`, `Purity`, `Provability`, `Arity`,
    `ArgumentType`, `ResultType`), plus `UnreadableSignature` for a type
    constructor this runtime does not know.
  * `verifier-key-hash.ts` — the branded `VerifierKeyHash` and
    `isVerifierKeyHash` / `asVerifierKeyHash` / `verifierKeyHashOf`.
  * `module-resolution.ts` — `ModuleResolutionError`, carrying a
    `ModuleResolutionFailure` discriminated union with eleven kinds:
    `ModuleProviderAbsent`, `PureInterfaceCircuit`, `OperationAbsent`,
    `UnsupportedImplementation`, `ProviderThrew`, `NonconformantImplementation`,
    `UnreadableModule`, `MalformedVerifierKeyHash`, `ImplementationMismatch`,
    `ModuleLoadRejected` and `IncompleteModule`. A payload rather than an error
    subclass, so it survives an application re-throwing through its own error
    type. The last of these covers a module built before dynamic resolution: the
    exports resolution reads are checked as the module loads, so a stale
    artifact names itself instead of failing later as a type error inside
    conformance checking.
- Adds `CompactError.is`, which recognizes runtime errors and their subclasses
  across duplicate installs of the package. A generated contract module resolves
  its own copy of the runtime, so the copy that throws is not the copy an
  application catches with, and `instanceof` fails.
- Key agreement extends past the called circuit: its fingerprint is mandatory
  and must match, and every other circuit present in both `expectedVk` and the
  deployed operations must agree. One circuit is too weak a check, since two
  versions of a contract agree on whatever they did not change; requiring the
  module's whole set is too strong, since removing an entry point would make the
  callee unusable for every other circuit.

### Changed

- **Breaking:** `createCircuitContext` takes a single `CircuitContextOptions`
  object rather than eleven positional parameters. The two providers are grouped
  under one optional `crossContract` member, so an execution either can make
  cross-contract calls or cannot, with no half-provisioned combination in
  between. `parentBlockHash` stays outside the group: it also reaches the VM's
  block context.
- **Breaking:** `crossContractCall` takes a `CrossContractCallOptions` object,
  with two new required fields — `interfaceName` and `declaration`.
- Conformance is checked before key agreement, so a module that does not
  implement the contract type is diagnosed as such rather than as a key
  mismatch.

### Fixed

- A coin commitment created before a cross-contract call is no longer lost when
  the call returns. `createZswapOutput` recorded the commitment only on the live
  call context, never on the per-address query-context map, so restoring the
  caller rewound it and a later `update-with-coin-check` ledger op on that coin
  failed with "Coin commitment not found". The same write-back also means a
  second call into a contract resumes from the commitments its first turn made.

### Removed

- **Breaking:** the static dependency crawler, `contract-dependencies.ts`, and
  its thirteen exports have been removed. These API elements have been used for
  a while.
- **Breaking:** generated contract modules no longer export
  `contractReferenceLocations`, which existed to feed the dependency crawler.
  It is gone from the emitted `.d.ts` as well.
- **Breaking:** `ContractInterfaceMismatchError`, replaced by
  `ModuleResolutionError` with an `ImplementationMismatch` failure.
- **Breaking:** `reentrancyGuard`, from both `CrossContractInputs` and
  `CircuitContext`. The guard is unconditional: the ledger can mis-apply a
  re-entrant transcript, so there is no execution it is correct to skip it for.
- **Breaking:** `isEncodedContractAddress`, which lost its last caller with the
  dependency crawler.
- The compiler no longer emits an import of the callee's module into a caller's
  generated code, since that is what the provider now supplies.

### Internal notes

- The compiler's `print-contract-header` no longer takes `contract-type*`, and
  `contract-import-binding`, `contract-import-path`, `get-self-contract-name`
  and `print-contract-name` went with the callee import.
- `test-center` gains a `TestChain` that implements `ContractModuleProvider`
  alongside `ContractStateProvider`, binding each deployed address to its
  module, plus an `overrideModule` hook so a test can hand the runtime a callee
  that disagrees with the chain. Verifier keys are installed from one real
  compiled key with its payload spliced per contract, committed under
  `test-center/fixtures/verifier-keys/`.
- `stage-javascript`'s `copy-file` now copies byte-for-byte. It read through a
  textual port, so Chez transcoded UTF-8 and every invalid byte became U+FFFD —
  harmless for the `.js` and `.zkir` files it had ever staged, and fatal the
  first time it staged a `.verifier`.
- The runtime's `tsconfig` `lib` moves to `es2022` for `Object.hasOwn`, and
  gains a `typecheck` script that the `test` script runs.
- `tests-e2e` type-checks for the first time: `moduleResolution` moves to
  `bundler`, which drops the deprecated `baseUrl` and resolves `vite`'s
  subpath imports without `skipLibCheck`, plus an explicit `rootDir`.

## [Toolchain 0.34.100, language 0.26.0, runtime 0.19.100]

### Fixed

- `CompactTypeOpaqueUint8Array.fromValue` and `CompactTypeOpaqueString.fromValue`
  now throw a `CompactError` on exhausted input. Previously they returned
  `undefined` (laundered through an `as Uint8Array` cast) and `""` respectively.
  These were the last two descriptors that did not fail loudly on a truncated
  field-aligned binary value.

- `CompactTypeEnum.fromValue` now reports an out-of-range value as
  `expected Enum[<=N]` rather than `expected UnsignedInteger[<=N]`.

- `CompactTypeBytes.fromValue` now returns a copy rather than aliasing the atom
  it decoded, so mutating a decoded value cannot mutate the field-aligned
  binary value it came from.

### Changed

- **Breaking.** Runtime type checks on curve point arguments to exported
  circuits now bound the coordinates rather than only checking their types. A
  `Secp256k1Point` whose `x` or `y` falls outside `[0, MAX_SECP256K1_BASE]`, or
  a `JubjubPoint` whose coordinates fall outside `[0, MAX_FIELD]`, is now
  rejected at the circuit boundary rather than failing later inside `toValue`.
  This makes the check consistent with the one already applied to a bare
  `Secp256k1Base` or `Field` argument.

- **Breaking.** `CompactTypeSecp256k1Point.fromValue` now rejects an identity
  flag that is neither 0 nor 1. Previously any value other than 1 was silently
  read as `false`.

- **Breaking.** `CompactTypeUnsignedInteger.toValue`, `CompactTypeEnum.toValue`
  and `CompactTypeBytes.toValue` now reject arguments they cannot faithfully
  encode: a value outside the type's range, a non-integer enum tag, or a byte
  string longer than the type's length. Previously these descriptors validated
  on decode but not on encode, so it was possible to write a value to the ledger
  that could not be read back.

### Added

- `SECP256K1_LOW_LIMB_BOUND`, the exclusive upper bound of the low-order limb
  of a secp256k1 field value in its field-aligned binary representation. This
  replaces an unnamed decimal literal in `CompactTypeSecp256k1Base` and an
  equivalent but differently spelled expression in `CompactTypeSecp256k1Scalar`.

- `runtime/test/compact-types.test.ts`, a conformance suite for the
  `CompactType` protocol. For every descriptor it asserts that `alignment()`
  declares as many atoms as `toValue` produces, that `fromValue` consumes
  exactly its own prefix, tolerates trailing atoms and fails loudly on truncated
  input, and that values round trip. It also decodes every ordered pair of
  descriptors from one shared array, the way the generated tuple and struct
  classes do, and compares the results element-wise, so a descriptor that
  decodes correctly only as the last member of a compound fails as the first
  half of every pair.

  Descriptors are discovered from the module's exports rather than listed, and a
  coverage test names any exported descriptor that has no sample, so a new
  descriptor cannot be added without conformance coverage. No runtime unit test
  previously called any descriptor's `fromValue` or `toValue`.

  End-to-end coverage of specific Compact constructs remains in
  `compiler/test.ss`; this suite does not duplicate it.

## [Toolchain 0.34.0, language 0.26.0, runtime 0.19.0]

This release includes all changes for compiler versions in the range between
0.33.100 and 0.34.0; language versions in the range between 0.25.100 and 0.26.0;
and Compact runtime versions in the range between 0.18.100 and 0.19.0.

## [Toolchain 0.33.122, language 0.25.107, runtime 0.18.107]

### Fixed

- Issue #704, where nested ZKIR v3 native-typed values did not have proper
  ledger conversions in-circuit.  The underlying issue was that we give these
  types a "pseudo-alignment" of `anative` in `flatten-datatypes`, and this
  alignment cannot appear in the ledger.  Consequently, we translate this into
  ledger alignments and ZKIR encoding instructions (essentially, flattening
  further) in the ZKIR v3 backend.
  
  There were three places that had near duplicates of this code: (1) for ZKIR
  hashing instructions that need an alignment, (2) for Impact `popeq`, (3) and
  for all other Impact instructions.  Only number (1) of those correctly handled
  nested ZKIR-typed values.
  
  The fix is to reuse the correct code everywhere.
  
  This revealed a different issue with the descriptors for secp256k1 points and
  field types, they did not properly nest inside Compact types because they did
  not consume the FAB encoding in `fromValue`.

## [Toolchain 0.33.121, language 0.25.107, runtime 0.18.106]

### Changed

- The compiler now hashes manifest files in-process using Common Crypto or
  OpenSSL when available.

## [Toolchain 0.33.120, language 0.25.107, runtime 0.18.106]

### Changed

- Pull in a version of the ledger with some ZKIR 3.1 features in it.

### Internal notes

- Update the ZKIR v3 ledger dependency (on `main`, the development branch) to
  pull in a version of the ledger that has the ZKIR 3.x features secp256r1 and
  Curve25519.  The `zkir-v3` and `zkir-v3-wasm` dependencies are changed to
  include the new features.  The `onchain-runtime-v4` dependency is kept to
  track the tag `ledger-9.1.0.0-rc.3`.

  The toolchain version is bumped (if nothing else, it reports a different
  string for `--feature-zkir-v3 --ledger-version`).

## [Toolchain 0.33.119, language 0.25.107, runtime 0.18.106]

### Changed

- Cross-contract callees may now perform shielded (Zswap) coin operations.
  Previously the runtime blanked a callee's Zswap local state before invoking
  it, so `receiveShielded`, `sendShielded`, `mergeCoin` and friends failed with
  "Zswap local state is undefined for contract". That blocked the pattern the
  ledger actually requires: a shielded coin addressed to a contract is only
  credited if that contract claims the receive in the same transaction, which
  for a callee means running `receiveShielded` during the call.

  `CircuitContext` now carries `zswapLocalStates`, a per-contract-address record
  alongside `queryContexts` and `gasCosts`. Each contract in the call tree keeps
  its own state — its own `currentIndex`, `inputs` and `outputs` — sharing only
  the transaction submitter's coin public key. A callee's state is created on
  first entry, threaded back to the caller on return, and recorded on the call's
  `CallProofData` as `zswapLocalState` so transaction assembly can attribute
  every contract-owned input and output to the contract that made it.

  This covers all three Zswap natives — `ownPublicKey`, `createZswapInput` and
  `createZswapOutput`. Note that `ownPublicKey()` always names the transaction submitter,
  never the calling contract. A callee meaning to pay back its caller wants that caller's
  `ContractAddress`, not `ownPublicKey()`.

  Addresses [#658](https://github.com/LFDT-Minokawa/compact/issues/658); the
  transaction-assembly half lives in `compact-js` and `midnight-js`.

## [Toolchain 0.33.118, language 0.25.107, runtime 0.18.105]

### Changed

- The types `JubjubPoint` and `Secp256k1Point` are no longer defined as
  nominal type aliases for opaque types but rather standard-library names for
  internally handled types.  They can no longer be exported from a contract's
  top level.  This is a **breaking** change.

- Similarly, the types `JubjubScalar`, `Secp256k1Base`, and `Secp256k1Scalar`
  are no longer built-in types but rather standard-library names for
  internally handled types.  This is a **breaking** change, since programs
  must now import these types from CompactStandardLibrary to use them.

### Internal notes

- Previously, there were builtin types `Opaque<'JubjubPoint'>` and
  `Opaque<'Secp256k1Point'>` and the standard library exported nominal type
  aliases `JubjuPoint` and `Secp256k1Point` for these.  The compiler now
  injects definitions for these points from midnight-natives.ss and
  zkir-v3-natives.ss into the standard library and expands them into built-in types.
  Similarly, it injects definitions for `JubjubScalar`, `Secp256k1Base`, and
  `Secp256k1Scalar` from midnight-natives.ss and zkir-v3-natives.ss into the
  standard lbirary and expands them into built-in types.

## [Toolchain 0.33.117, language 0.25.106, runtime 0.18.105]

### Changed

- The generated JS code now has circuit argument and witness return value type
  checks for the JS opaque types `Opaque<'string'>` and `Opaque<'Uint8Array'>`.
  Before, we allowed any value at all to be passed or returned.  This is a
  **breaking change** for programs that relied on being able to store any random
  JS value as, say, an `Opaque<'string'>`.

## [Toolchain 0.33.116, language 0.25.106, runtime 0.18.105]

### Changed

- Equality of `Opaque<'Uint8Array'>` is now (1) same length and (2) element-wise
  strict equality (`===`).  It was formerly simple strict equality, which for
  typed arrays is object reference equality.

  This is a breaking change in the language, because `Uint8Arrays` that were
  formerly not equal in Compact can now compare as equal.

  This change brings the JS semantics more in line with the ZKIR semantics,
  which uses equality of the Poseidon hash of the typed array's contents.

## [Toolchain 0.33.115, language 0.25.105, runtime 0.18.105]

### Changed

- The JS implementation of the accessors secp256k1PointX and secp256k1PointY now
  fail with a `CompactError` when passed the identity (`default`) point.  This
  matches the ZKIR behavior, where these operations fail.

  Before, these accessors returned whatever was stored in the x- or y-coordinate
  of the JS object.  This was not a valid coordinate for this point, and not
  even a sentinel value like 0 because we don't currently canonicalize identity
  points.

### Internal notes

- This is a **breaking change** in the language.  Though it's a bug fix, the
  language version is still correctly incremented.

## [Toolchain 0.33.114, language 0.25.104, runtime 0.18.104]

### Changed

- Clean up the Compact runtime to reflect the intended structure: types and
  descriptors needed by the generated code are in `compact-types.ts`, but not
  redundant and unnecessary implementations; functions used by emitted code are
  in `built-ins.ts`, but not helpful utility functions; those are in `utils.ts`.

### Internal notes

- This is a breaking change because some unused and unnecessary exported types
  and descriptors have been deleted.

## [Toolchain 0.33.113, language 0.25.104, runtime 0.18.103]

### Added/Changed

- The binary arithmetic operators `+`, `-`, and `*` now work for `Secp256k1Base`
  and `Secp256k1Scalar`.  The operands must have the same type and the result
  will have that type.  There is a new runtime function to perform subtraction
  for these types.  The standard library circuits `add` and `mul` have been
  removed.

## [Toolchain 0.33.112, language 0.25.103, runtime 0.18.102]

### Fixed

- The ZKIR v3 printer now respects the --no-communications-commitment flag.

## [Toolchain 0.33.111, language 0.25.103, runtime 0.18.102]

### Changed

- The type `Uint<0>` is allowed where previously it was a compiler error.  It's
  equivalent to `Uint<0..1>` by the rule and the fact that 2^0 equals 1.
  `Uint<0..1>` is allowed so there is no reason to prohibit `Uint<0>` even
  though it's not super useful.

## [Toolchain 0.33.110, language 0.25.102, runtime 0.18.102]

### Added

- Add `secp256k1EcdsaRecover` to the Compact JavaScript runtime. Given a
  32-byte message hash, an ECDSA signature and a recovery,
  it returns the corresponding secp256k1 public key.

  Recovery runs off-circuit: the intended pattern is to recover the key here,
  pass it into a circuit as a witness or an argument, and
  constrain it there with the standard library's `secp256k1EcdsaVerify`.

  `secp256k1EcdsaVerify` accepts both low-s and high-s signatures, as
  [FIPS 186-5](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.186-5.pdf)
  section 6.4.2 constrains `s` only to `[1, n - 1]`.

## [Toolchain 0.33.109, language 0.25.102, runtime 0.18.101]

### Internal notes

- Each of the compiler passes now resides in its own file.  For example,
  infer-types used to reside in analysis-passes.ss along with the other
  analysis passes.  It now resides in analysis-passes/infer-types.ss, which
  analysis-passes.ss now includes.

## [Toolchain 0.33.108, language 0.25.102, runtime 0.18.101]

- Fix issue [#588](https://github.com/LFDT-Minokawa/compact/issues/588).  For
  the type `Uint<0..1>` (and enums with a single variant, which get lowered to
  `Uint<0..1>`), we used an alignment of `bytes:0`.  The ledger and ZKIR expects
  **no** values for such an alignment, but we provided one (always zero) value
  in the transcripts.
  
### Internal notes

- The fix is to use an alignment of `bytes:1` for the type `Uint<0..1>`, so that
  the ZKIR code will expect the value provided by JS.

## [Toolchain 0.33.107, language 0.25.102, runtime 0.18.101]

### Fixed

- Modify the standard library's `secp256k1EthereumAddress` circuit to `assert`
  that the input is not the secp256k1 identity point, because it does not have a
  corresponding Ethereum address.  This required two other fixes:
  - ZKIR code generation for `default<Secp256k1Point>` was not yet implemented
    and is needed, and
  - `persistentHash` and `keccak256` hashing functions need to properly handle
    alignment for `JubjubScalar`, `Secp256k1Base`, and `Secp256k1Scalar` in the
    ZKIR v3 backend.

### Internal notes

- The standard library behavior is changed (to reject the secp256k1 identity
  point) but this is deemed a bug fix and not a language version change.

## [Toolchain 0.33.106, language 0.25.102, runtime 0.18.101]

### Fixed

- Fix issue [#609](https://github.com/LFDT-Minokawa/compact/issues/609).
  Successive calls to `secp256k1EcdsaVerify` triggered a failure in the circuit
  optimizer where the secp256k1 base and scalar fields were not handled in a
  comparison predicate.

## [Toolchain 0.33.105, language 0.25.102, runtime 0.18.101]

### Fixed

- Fix issue [#608](https://github.com/LFDT-Minokawa/compact/issues/608).  The
  ZKIR v3 backend did not properly handle alignment for JubjubPoint and
  Secp256k1Point when passed to the hashing function `persistentHash`,
  `persistentCommit`, or `keccak256`.

## [Toolchain 0.33.104, language 0.25.102, runtime 0.18.101]

### Fixed

- Implement proper equality comparison for `Secp256k1Point`.  Identity points
  are equal to identity points, and non-identity points are equal if they have
  the same affine X- and Y- coordinates.

### Internal notes

- JS code for `JubjubPoint` equality is simplified, and `Uint` types now use
  direct `===` comparisons, rather than a helper that performs only `===`
  comparison.

## [Toolchain 0.33.103, language 0.25.101, runtime 0.18.101]

### Changed

- Pulls in ledger-9.1.0.0-rc.3

## [Toolchain 0.33.102, language 0.25.101, runtime 0.18.100]

### Fixed

- Add a `toBinaryRepr` to the Compact runtime that replicates the effect of the
  on-chain Rust `binary_repr`.  Use it in the runtime for the argument to the
  Noble hashes `keccak_256` function, to correctly replicate the in-circuit
  implementation.  This ensures that trailing zero bytes from byte vectors are
  preserved and hashed in JS as well as in circuit.

- Change casting of byte vectors to foreign fields so that they perform modular
  reduction by the field modulus rather than failing for byte vectors encoding
  values out of range.  The failure is kept for native fields to avoid a
  breaking change at this time.

### Internal notes

- There is a Compact runtime change, so when this change is cherry-picked to the
  0.33 release, there should be another Compact runtime release candidate
  release.

## [Toolchain 0.33.101, language 0.25.100, runtime 0.18.0]

### Changed

- The compiler now tries sha256sum first, then shasum -a 256 when looking
  for a program to compute a sha256 hash.

## [Toolchain 0.33.100, language 0.25.100, runtime 0.18.0]

### Fixed

- The `ShieldedReceive` standard event now serializes its fields in the order
  specified by CoIP-442 and MIP-0002: `commitment`, `ciphertext`,
  `contractAddress` (previously `contractAddress` preceded `ciphertext`).
  Serialized size is unchanged (578). Fixes #590.

### Changed

- The standard library ECDSA circuits `secp256k1EcdsaVerify` and
  `secp256k1EcdsaRecover` deserialize the message hash as a big endian
  secp256k1 scalar `z` internally, following the ECDSA convention (RFC 6979).

- The circuit `secp256k1EcdsaRecover` and struct
  `Secp256k1EcdsaSignatureWithRecovery` have been removed from the standard
  library.

## [Toolchain 0.33.0, language 0.25.0, runtime 0.18.0]

This release includes all changes for compiler versions in the range between
0.32.100 and 0.33.0; language versions in the range between 0.24.100 and 0.25.0;
and Compact runtime versions in the range between 0.17.100 and 0.18.0.

## [Toolchain 0.32.111, language 0.24.103, runtime 0.17.106]

### Changed

- `zkir` and `onchain-runtime-v4` use `ledger-9-rc.2`.

## [Toolchain 0.32.110, language 0.24.103, runtime 0.17.105]

### Added

- New Compact types for Jubjub and secp256k1 curves: builtin field types
  `JubjubScalar`, `Secp256k1Base`, and `Secp256k1Scalar` (the Jubjub base field
  is the native BLS12-381 Compact `Field` type), and the point type
  `Secp256k1Point`.
- The secp256k1 fields and curve points are **ONLY** supported by using the new
  ZKIR v3 backend at compile time.  This is enabled by passing the flag
  `--feature-zkir-v3` to the Compiler.  Using them with the default ZKIR v2
  backend is a compile-time error.
- The standard library has new circuits for verifying ECDSA signatures in
  Compact.

#### `JubjubScalar`
- There is a cast from `Field` to `JubjubScalar` and from `JubjubScalar` to
  `Field`.  The cast from `Field` to `JubjubScalar` will reduce the `Field`
  value modulo the Jubjub scalar modulus.  It will not fail, but do note that
  round tripping from `Field` to `JubjubScalar` and back will possibly give a
  different `Field` value.  The cast from `JubjubScalar` to `Field` will always
  succeed and give the same value (as a `Field`), because the maximum
  `JubjubScalar` value is less than the maximum `Field` value.
- There is a cast from all `Uint` types to `JubjubScalar`.  This cast behaves
  the same as the cast from `Field` to `JubjubScalar`, namely never failing but
  reducing values larger than the maximum Jubjub scalar by the Jubjub scalar
  modulus.  There is also a cast from `JubjubScalar` to all `Uint` types.  This
  cast will fail at runtime if the actual Jubjub scalar value is too large for
  the target `Uint` type.
- `default<JubjubScalar>` is zero.
- Arithmetic is not supported for the `JubjubScalar` type.  Equals and
  not-equals comparisons are supported, but other relational comparisons are not
  supported.
- The Compact runtime exports new `bigint` constants `JUBJUB_SCALAR_MODULUS` and
  `MAX_JUBJUB_SCALAR`.

#### secp256k1 fields
- There are casts to and from both `secp256k1` field types and `Bytes<32>`.  The
  `Bytes<32>` representation is little-endian.  The casts targeting `Bytes<32>`
  cannot fail (both fields' maximum values fit in 32 bytes).  The casts from
  `Bytes<32>` will fail if the resulting value would exceed the respective
  target type's maximum value.  Therefore, round tripping through `Bytes<32>`
  always succeeds and gives the same value; round-tripping through a secp256k1
  field type will only work if the original `Bytes<32>` is a valid value for
  that field.
- There are **NO** other casts to or from the secp256k1 field type from any
  other type.  Specifically, because there are no `Uint` casts and literals have
  `Uint` type, there is no way to use a literal as a secp256k1 field value (you
  can obtain one from a witness, though).
- `default<Secp256k1Base>` and `default<Secp256k1Scalar>` are zero.
- Arithmetic is supported via standard library circuits: `add` takes a pair of
  secp256k1 field values of the same type and returns a value of that type,
  `mul` takes a pair of secp256k1 field values of the same type and returns a
  value of that type, `neg` negates a secp256k1 field value and returns a value
  of the same type, `inv` returns the multiplicative inverse (for a value `x`,
  this is the value `y` such that `mul(x, y) == 1`).  All of these operations
  are performed modulo the respective field's modulus.
- Equals and not equals comparisons are supported for these same-typed values of
  these types, but other relational comparisons are not supported.
- The Compact runtime exports new functions to perform arithmetic operations in
  the respective field.  It exports constants for the field modulus and the
  maximum value.

#### secp256k1 points
- The standard library has circuits `secp256k1PointX` and `secp256k1PointY` to
  extract the affine X- and Y-coordinates of a value of type `Secp256k1Point`.
  These coordinates both have type `Secp256k1Base`.  There is no way in Compact
  to explicitly construct `Secp256k1Point`s from their coordinates (but note
  that they can be obtained from witnesses).
- `default<Secp256k1Point>` is the additive identity point (a point `y` such
  that `ecAdd(x, y) == x` for any point `x`.
- The elliptic curve operations `ecAdd`, `ecMul`, and `ecMulGenerator` are
  overloaded to work for secp256k1 types.  If `ecAdd` is given a pair of
  `Secp256k1Point`s it will return a `Secp256k1Point`.  If `ecMul` is given a
  `Secp256k1Point` and a `Secp256k1Scalar` it will return a `Secp256k1Point`.
  If `ecMulGenerator` is given a `Secp256k1Scalar` it will return a
  `Secp256k1Point`.
- Equals and not-equals comparisons between these points do not work reliably.
- The compact runtime exports new functions to perform these operations.  In the
  Compact runtime, `Secp256k1Point` is represented as an object with affine X-
  and Y-coordinates.  The additive identity point (this is the value of
  `default<Secp256k1Point>` is not representable with `x` and `y` coordinates;
  there is a property `identity` on the Compact runtime representation.  If
  `pt.identity` is true then the point is the identity point and the X- and
  Y-coordinates should be ignored.

#### ECDSA verification in Compact

- The standard library has a new circuit `secp256k1EcdsaVerify` that attempts to
  verify an ECDSA signature and returns a boolean value telling whether the
  verification succeeded.  If you want to ensure a signature verifies in
  Compact, you should `assert` that the value of `secp256k1EcdsaVerify` is true.
  This circuit takes (1) a message hash as Compact `Bytes<32>`, which must be
  produced by either `persistentHash` (SHA-256) or `keccak256` **in Compact**,
  (2) a signature as a value of a new standard library structure type
  `Secp256k1EcdsaSignature` containing a pair of `Secp256k1Scalar` values, and
  (3) the public key as a `Secp256k1Point`.
- The standard library has a new circuit `secp256k1EcdsaRecover` that recovers
  the public key from an ECDSA signature.  It returns the public key as a
  `Secp256k1Point`.  This circuit takes (1) a message hash as Compact
  `Bytes<32>`, which must be produced by either `persistentHash` (SHA-256) or
  `keccak256` **in Compact**, and (2) a signature value of a new standard
  library structure type `Secp256k1EcdsaSignatureWithRecovery`.  This has a pair
  of `Secp256k1Scalar` values (the signature) and the signing nonce point as a
  `Secp256k1Point` computed outside of Compact (e.g. as a witness return value
  or a circuit argument).  This is computed outside Compact to avoid an
  expensive square root computation in the secp256k1 base field,
  `secp256k1EcdsaRecover` asserts in circuit that the X-coordinate of this point
  matches the signature's `r` (when cast to Compact `Bytes<32>`, that is as
  32-byte little-endian representations).
- **NOTE:** these circuits use the secp256k1 curve and field types, and
  consequently they are unavailabe with the default ZKIR v2 backend.  Pass the
  flag `--feature-zkir-v3` at compile time to enable them.

### Changed

- The standard library circuit `ecMul` now requires the second argument to have
  type `JubjubScalar` when the first argument has type `JubjubPoint`.
  Previously this type was `Field`.  The standard library circuit
  `ecMulGenerator` requires its argument to have type `JubjubScalar`.
  Previously this type was `Field`.
- `Field` is no longer a supertype of `Uint` types.  This is a major **BREAKING
  CHANGE**.  `Uint` values will no longer be implicitly cast to `Field` types in
  many contexts, and an explicit `as Field` cast will be required.  This
  **specifically** affects numeric literals.  The literal `n` has exact type
  `Uint<0..n+1>`, which is no longer implicitly cast to `Field` type.
  Effectively, there are no longer any `Field` literals in Compact, and you must
  write, e.g., `7 as Field`.  **NOTE:** we might later change this behavior by
  allowing `Field` literals in some way.
- An exception is in arithmetic.  The rules for binary arithmetic operations
  (addition, subtraction, multiplication) are **unchanged**: if one operand has
  type `Field` and the other has a `Uint` type, then the `Uint` value is cast to
  a `Field` value and `Field` arithmetic is used.  Where formerly this inserted
  cast was an upcast (from a subtype to a supertype), it is no longer an upcast
  (`Field` and `Uint` types are unrelated by subtyping), but it is still
  implicit.  **NOTE:** we might later change this behavior.

## [Toolchain 0.32.109, language 0.24.102, runtime 0.17.104]

### Added

- The compiler usage page now introduces `--feature-zkir-v3`.

## [Toolchain 0.32.108, language 0.24.102, runtime 0.17.104]

### Fixed

- a bug that prevented `contract-manifest.json` from including some file hashes

## [Toolchain 0.32.107, language 0.24.102, runtime 0.17.104]

### Changed

- The generated zkir reverted back to having separate impact instructions.

## [Toolchain 0.32.106, language 0.24.102, runtime 0.17.104]

### Changed

- Adds `domainSep` to `UnshieldedSpend` and `UnshieldedReceive` events.
- Renames event fields to follow camelCase.

## [Toolchain 0.32.105, language 0.24.102, runtime 0.17.104]

### Added

- Multi-contract systems: contract types, contract references, and
  cross-contract calls (see [CoIP-2](coips/coip-0002.md)). This is the first
  stage of support for multiple contracts that work together as a system. The
  new language constructs are:
  - `contract` type declarations, naming a collection of circuit
    signatures (parameter types, return type, and purity) that another
    contract may depend on.
  - The `contract implements C;` assertion. A contract implements a contract type
    whenever it exports a matching circuit for each one the contract type declares
    -- but when the assertion is present the compiler verifies it and rejects
    the contract at compile time if any required circuit is missing or has a
    non-matching signature.
  - Contract references: a contract type is an ordinary
    program-defined type and may be used as a circuit or witness parameter, a
    struct field, or the element/value type of a ledger collection (e.g.
    `List<C>`, `Map<Field, C>`). A reference is introduced
    from application code by passing a deployed contract's address where a
    value of the contract type is expected.
  - Cross-contract calls: `reference.circuit(args...)` invokes a circuit
    named in the reference's type.
- Adds runtime support for cross-contract calls (CCC), the execution machinery
  behind contract interfaces, contract references, and one contract's circuit
  calling another's (see CoIP-2). Two new modules are added and re-exported from
  the package index:
  * `contract.ts`, exporting `crossContractCall` — invokes a circuit on
    another contract from within the executing circuit, threading the callee's
    ledger state, gas, and proof data back into the caller's context and
    emitting the `Kernel.claimContractCall` transcript that links the two.
  * `providers.ts`, exporting the `ContractStateProvider` interface — a
    user-supplied `getContractState(blockHash, address)` used to fetch a
    cross-contract callee's deployed public state at runtime. The
    `parentBlockHash` recorded on the context is passed as the `blockHash`.
- **Breaking:** `CircuitContext` is restructured to model a whole call tree
  rather than a single contract execution.
  * Per-call state moves into a new `callContext: CallContext<PS>` member
    (`circuitId`, `contractAddress`, `initialQueryContext`,
    `currentQueryContext`, `currentGasCost`, `currentPrivateState`,
    `currentZswapLocalState`, `parentBlockHash`, `time`). Fields previously at
    the top level — `currentPrivateState`, `currentZswapLocalState`, and
    `currentQueryContext` — are now reached through `callContext`.
  * New top-level members: `queryContexts` and `gasCosts` (per-contract-address
    maps spanning the call tree), `contractStates` (retained deployed states of
    resolved callees, so the verifier-key guard can run on every call),
    `callProofDataTrace` (depth-first sequence of `CallProofData` for the root
    circuit and every sub-call), `stateProvider`, `reentrancyGuard`, and
    `activeContracts`.
- **Breaking:** `createCircuitContext` gains a leading `circuitId` argument and
  new trailing `stateProvider`, `parentBlockHash`, and `reentrancyGuard`
  arguments. Its full signature is now `(circuitId, contractAddress,
  coinPublicKeyOrZswapState, contractState, privateState, stateProvider?,
  gasLimit?, costModel?, time?, parentBlockHash?, reentrancyGuard?)`. The
  `stateProvider`, `parentBlockHash`, and `reentrancyGuard` arguments are only
  needed by circuits that make cross-contract calls.
- **Breaking:** `CircuitResults` no longer carries a `proofData` field. The
  proof data for each circuit run (root and sub-calls) is now collected in
  `callProofDataTrace` on the context.
- Adds dynamic safety guards on every cross-contract call:
  * Re-entrancy guard — entering a contract already executing on the call
    stack (`A -> A`, or `A -> B -> A`) throws a `CompactError`. Enabled by
    default; pass `reentrancyGuard: false` to `createCircuitContext` to opt
    out (e.g. tests that deliberately exercise recursion).
  * Implementation-binding guard — hashes the deployed verifier key for the
    called circuit (SHA-256) and compares it to the `expectedVk` fingerprint
    the compiler emits onto the contract module; a mismatch throws the new
    `ContractInterfaceMismatchError`, rejecting a call whose target address
    points at a different contract than the interface resolves to.
  * Purity guard — a callee whose actual purity disagrees with the interface's
    `pure` declaration is rejected.
  * Witness guard — a cross-contract callee that invokes a witness throws a
    `CompactError`; called contracts must have no private state.
  * Calling the default (dummy) contract address throws a `CompactError`.
- Error module (`error.ts`):
  * `CompactError` now carries a readonly `isCompactError` brand so consumers
    can reliably distinguish compiler-originated errors from other failures.
  * Adds `ContractInterfaceMismatchError` (extends `CompactError`).
  * Adds internal `assertDefined` / `assertUndefined` assertion helpers.
- Utilities (`utils.ts`): adds `assertIsContractAddress`, which throws a
  `CompactError` for values that are not contract addresses.
- Zswap (`zswap.ts`): `createZswapInput`, `createZswapOutput`, `ownPublicKey`,
  and `hasCoinCommitment` now read and write Zswap local state and the query
  context through `circuitContext.callContext`, following the context
  restructure. A new `assertHasCurrentZswapLocalState` check makes these
  operations throw a `CompactError` when there is no Zswap local state — for
  example inside a cross-contract callee, which has none.
- Adds new exported types and helpers used by the above: `CircuitId`,
  `CallContext`, `CallProofData`, `CallProofDataTrace`,
  `CommunicationCommitmentData`, `createCallContext`, `copyCircuitContext`,
  `finalizeCallProofData`, and a now-exported `createInitialQueryContext` (which
  gains `parentBlockHash` and `caller` parameters and a required `time`).

## [Toolchain 0.32.104, language 0.24.101, runtime 0.17.103]

### Added

- The new language form `emit(expr)` emits a an event.  `expr` must have a
  standard event type.  Constructors cannot emit an event, either directly
  or indirectly via calls to circuits that use `emit`.  Calling `emit` makes
  a circuit impure.
- The onchain-runtime requires the argument passed to `emit` to be serialized.
  Compact's standard library provides a generic `serialize<T,n>` and
  `deserialize<T,n>`.  The end user cannot see their definition,
  but they can see their type signature in Compact's standard library. 

### Changed

- The generic `serialize` and `deserialize` are defined in `midnight-inlines.ss`
  and the macro expansion is defined in `inlines.ss` and they are inserted during
  `expand-modules-and-types`.
- The TypeScript wrapper for each impure exported circuit now exposes an
  `events` field on the wrapped return value, and a corresponding `events`
  field on `CircuitContext`.  Both refer to the same array; events emitted
  by `emit` expressions during the circuit's execution are appended in order
  of evaluation.  Pure circuits' wrapped return values are unaffected.
- Updates the compact-runtime: adds the required `events` field
  to `CircuitContext` and `CircuitResults`.  This is a **breaking** change
  for TypeScript code that constructs these types by hand; code that uses
  the runtime's `createCircuitContext` helper is unaffected.

### Internal notes

- The standard event types are defined in `compiler/midnight-events.ss` in
  a DSL that is defined in `compiler/events.ss`.  Events are injected into
  CompactStandardLibrary during `expand-modules-and-types`.
- Some of the downstream type checkers did not handle `let*` forms with
  multiple bindings properly but now do.  This was not previously a problem
  because the upstream passes did not produce such `let*` forms.

## [Toolchain 0.32.103, language 0.24.0, runtime 0.17.102]

### Changed

- Pulls in ledger-9.1.0.0-rc.3

## [Toolchain 0.32.102, language 0.24.0, runtime 0.17.101]

### Fixed

- Code generation for certain casts.

## [Toolchain 0.32.101, language 0.24.0, runtime 0.17.101]

### Changed

- Pulls in ledger-9.1.0.0-rc.2. Note for pulling in alpha versions of the ledger:
  in `runtime/package.json` remove the onchain-runtime dependency and update the
  onchain-runtime nixDependency, in `runtime` run
  `npm install --package-lock-only --ignore-scripts`, in `compact` run `nix build`
- The runtime pulls in onchain-runtime-v4.

## [Toolchain 0.32.0, language 0.24.0, runtime 0.17.0]

This release includes all changes for compiler versions in the range between
0.31.100 and 0.32.0; language versions in the range between 0.23.100 and 0.24.0;
and Compact runtime versions in the range between 0.16.100 and 0.17.0.

## [Toolchain 0.31.108, language 0.23.105, runtime 0.16.101]

### Added

- Add `ecNeg` to the standard library for JubJub point negation.

## [Toolchain 0.31.107, language 0.23.104, runtime 0.16.101]

### Fixed

- Fix [issue #456](https://github.com/LFDT-Minokawa/compact/issues/456), a ZKIR
  v2 bug in Schnorr signature verification.  This change also fixes a bug in
  Schnorr signature verification for the experimental ZKIR v3 backend.

### Internal notes

- The Schnorr signature verification feature is unreleased (added in toolchain
  0.31.104).

## [Toolchain 0.31.106, language 0.23.104, runtime 0.16.101]

### Added

- The compiler now writes a manifest to the file `contract-manifest.json` in the
  `compiler` subdirectory of the target directory.  The manifest contains sizes
  and sha256 sums for each of the generated files except `contract-manifest.json`
  itself.

### Changed

- The compiler now removes and recreates the `contract` subdirectory of target
  directory.  While previous versions removed and recreated the `compiler`, `zkir`,
  and `keys` directory they left the `contract` subdirectory _and its contents_
  in place and instead replaced only the target files `index.dts`, `index.js`,
  and `index.js.map`.

- The compiler now always creates the `keys` subdirectory of the target
  directory.  The `keys` directory will be empty, however, if the --skip-zk
  flag is used, the zkir binary isn't found, or none of the contracts circuits
  require proofs.

## [Toolchain 0.31.105, language 0.23.104, runtime 0.16.101]

- The ZKIR v3 format, behind the feature flag `--feature-zkir-v3`, has changed
  so that:
    - it contains an `outputs` field that is a list containing the type of each
      output of the circuit
    - it contains a single `output` instruction that specifies a list of output
      operands and is the last instruction

## [Toolchain 0.31.104, language 0.23.104, runtime 0.16.101]

### Added

- Schnorr signature verification over the JubJub embedded curve, via the new
  `JubjubSchnorrSignature` struct and `jubjubSchnorrVerify` circuit in the
  standard library.

## [Toolchain 0.31.103, language 0.23.103, runtime 0.16.100]

### Added

- Adds `keccak256` to the standard library, with the same signature as
  `persistentHash`.  Adds `keccak256` to the Compact runtime with the same
  signature as `persistentHash`.  `keccak256` requires the experimental feature
  flag `--feature-zkir-v3` to work in a circuit that directly or indirectly uses
  the public ledger state.  It is a compiler error to use it in a such a circuit
  using the ZKIR v2 backend.

## [Toolchain 0.31.102, language 0.23.102, runtime 0.16.0]

### Added

- `eval` and `arguments` which are reserved words in strict mode of JavaScript are now
  added as future reserved words in Compact. Previously Compact accepted a contract using
  these as an identifier, resulting in producing an invalid JavaScript output.

### Fixed

- Lexer matches the convention used by
  ECMAScript (https://tc39.es/ecma262/#sec-names-and-keywords) and
  UAX #31 (https://www.unicode.org/reports/tr31/#Table_Lexical_Classes_for_Identifiers):
  the lexer accepts Unicode `ID_Start` (`Lu Ll Lt Lm Lo Nl`) plus `_` and `$`.
  Previously it accepted all alphabetic charactes which includes some non-`ID-Start`
  characters which are invalid in JavaScript.
  `identifier-subsequent?` now follows Unicode `ID_Continue` (`Lu Ll Lt Lm Lo Nl Mn Mc Nd Pc`).
  Previously it included som non-`ID-Continue` characters.

## [Toolchain 0.31.101, language 0.23.101, runtime 0.16.0]

### Added

Adds `event` and `log` as future keywords that are reserved.

## [Toolchain 0.31.0, language 0.23.0, runtime 0.16.0]

This release includes all changes for compiler versions in the range between
0.30.100 and 0.31.0; language versions in the range between 0.22.100 and 0.23.0;
and Compact runtime versions in the range between 0.15.100 and 0.16.0.

## [Toolchain 0.30.107, language 0.22.101, runtime 0.15.101]

### Fixed

Various zkir operators that can result in assertion failures and thus should
be executed conditionally do not have guards are thus actually executed
unconditionally.  This can result in proof failures for correct transactions.
For example, casting an unsigned integer value to a smaller unsigned type will
always cause the proof to fail when the value is too big for that type, even if
the cast occurs in a branch that is not taken in the Compact code.

The intent is to add guards to these operators in the next version of zkir.
In the meantime, the compiler implements workarounds that arrange to invoke
these operators with inputs that cannot cause assertion failures when the
guard would be false.

The downside of these workarounds is that they can increase the size of the
generated circuit.
The size increase arises from conditional use (i.e., use in the `then` or
`else` part of an `if` statement or expression) of:

- downcasts from Uint types to smaller Uint types,
- downcasts of Field to Uint types,
- conversions of byte vectors to and from fields or unsigned integers,
- conversions of vectors to byte vectors, and
- uses of relational comparison expressions (<, <=, >=, and >) with inputs
  that might be unknown.

If the increase in circuit size is problematic for a particular contract, developers
should consider moving downcasts, conversions, and relational comparisons outside
of `if` expressions where possible until zkir supports the required guards and the
compiler workarounds have been removed.

## [Toolchain 0.30.106, language 0.22.101, runtime 0.15.101]

### Added

- Adds a `ledger` key to `contract-info.json` listing the contract's
  ledger fields. Each entry contains the field name, path index,
  export status, storage kind (Cell, Counter, Map, Set, List,
  MerkleTree, HistoricMerkleTree), and fully-resolved type tree.
  This enables language-agnostic tooling to discover a contract's
  ledger layout from the compiler output alone. Both exported and
  non-exported fields are included since the full layout is required
  to navigate the on-chain state tree and construct initial states.

## [Toolchain 0.30.105, language 0.22.101, runtime 0.15.101]

### Added

- Adds `--line-length` flag to fixup.

### Fixed

- JubjubPoint equality is now component-wise; it previously was reference
  equality.

## [Toolchain 0.30.104, language 0.22.101, runtime 0.15.101]

### Changed

- Renames `doc/lang-ref.mdx` and `compiler/lang-ref-proto.mdx` to
  `doc/compact-reference.mdx` and `compiler/compact-reference-proto.mdx`,
  respectively.  It also adopts some changes from midnight-docs PR changes
  for lang-ref 1.0.

## [Toolchain 0.30.103, language 0.22.101, runtime 0.15.101]

### Changed

- The language reference `doc/lang-ref.mdx` is now been fully revised and
  is completely up-to-date with the Compact Version 1.0 language.  Grammar
  snippets are automatically inserted into the document directly from parser.ss,
  and several changes have been made to the presentation of the grammar to
  make it more readable.

## [Toolchain 0.30.102, language 0.22.101, runtime 0.15.101]

### Changed

- Extends the `for (const i of start..end) stmt` syntax to allow `start` and
  `end` to be references to generic parameters.

## [Toolchain 0.30.101, language 0.22.0, runtime 0.15.101]

- Changes the format of the first argument passed to `convertBytesToUint` in `print-typescript` 
- Improves format of error messages for `convertBytesToUint` and `convertBytesToField`
- Changes the type of `maxval` to `bigint` to avoid JavaScript silently losing precision
  when comparing `x > maxval` for larg `Uint`s

## [Toolchain 0.30.0, language 0.22.0, runtime 0.15.0]

This release includes all changes for compiler versions in the range between
0.29.100 and 0.30.0; language versions in the range between 0.21.100 and 0.22.0;
and Compact runtime versions in the range between 0.14.100 and 0.15.0.

## [Unreleased toolchain 0.29.114, language 0.21.101, runtime 0.14.102]

### Changed

- The language reference `doc/lang-ref.mdx` is now largely up-to-date with
  the Compact 0.21.0 language.
- The HTML version of the formal grammar in `doc/Compact.html` has been
  replaced with a markdown (mdx) version in `doc/compact-grammar.mdx`.

### Added

- A list of Compact's keywords and reserved words, including those reserved
  for future use, is given in `doc/compact-keywords.mdx`.

## [Unreleased toolchain 0.29.113, language 0.21.101, runtime 0.14.102]

### Changed

- It is now a compiler error to pass Compact values containing opaque JS values
  (`Opaque<'string'>` or `Opaque<'Uint8Array'>`) to the standard library
  circuits `persistentHash` and `persistentCommit`.  Hashing such values does
  not work in circuit due to the representation of these types.  Previously,
  such code would crash the `zkir` process if it tried to generate prover and
  verifier keys.  Now it is a compiler error instead.
  
  This also affects the standard library operation `merkleTreePathRoot` (because
  it calls `persistentHash` in its implementation), and ledger `MerkleTree`
  insertion operations, because they implicitly use `persistentHash`.
  
  This is a **breaking** change because the error is signaled early, and so it
  is now an error to use any of these circuits or ADT operations, even for
  circuits that don't need prover and verifier key generation which would
  compile successfully before.

## [Unreleased toolchain 0.29.112, language 0.21.101, runtime 0.14.102]

### Changed

- The fixup tool now replaces references to the old standard-library type names
  `CurvePoint` and `NativePoint` with `JubJubPoint`.  It also does a better job
  of renaming standard-library circuits when it is safe to do so and explaining
  why when it is not safe to do so.

### Internal notes

- The expand-modules-and-types code for function lookup is more modular and
  easier to read.

## [Unreleased toolchain 0.29.111, language 0.21.101, runtime 0.14.102]

### Fixed

- The `<=` and `>` operand evaluation order in the proof circuit is incorrect
  (right-to-left rather than left-to-right).  It also differs from the evaluation
  order in the generated JavaScript code, which can result in proof failures
  when the operands are non-trivial.  This fix modifies the common upstream path
  `infer-types` to enforce the correct evaluation order.

## [Unreleased toolchain 0.29.110, language 0.21.101, runtime 0.14.102]

### Fixed

- There was an unreleased bug in ZKIR circuits (not in JS) where the
  representation of the default `JubjubPoint` was wrong.  Fixing this entailed
  allowing `default` in compiler IR from `Lflattened` and downstream in both
  ZKIR v2 and v3 backends.

## [Unreleased toolchain 0.29.109, language 0.21.101, runtime 0.14.102]

### Changed

- The compiler binary can now report `--ledger-version` (and
  `--feature-zkir-v3 --ledger-version`).  This is the version of the ledger that
  is targeted by the generated code and used to produce the generated prover and
  verifier keys.

## [Unreleased toolchain 0.29.108, language 0.21.101, runtime 0.14.102]

### Fixed

- Type declarations of `Uint<n>` and `Uint<0..n>` where `n` is a free type variable
  are now accepted by the compiler.

## [Unreleased toolchain 0.29.107, language 0.21.101, runtime 0.14.102]

### Changed

- The ZKIR v3 format, behind the feature flag `--feature-zkir-v3`, has changed
  so that:
  - circuit inputs are correctly typed as either `Scalar<BLS12-381>` or
    `Point<Jubjub>` (before they were always scalars, with `encode` instructions
    for curve points), and
  - `private_input` and `public_input` instructions are typed (before they
    always read scalars, with `encode` instructions for curve points)

## [Unreleased toolchain 0.29.106, language 0.21.101, runtime 0.14.102]

### Changed

- The Compact compiler now targets `midnight-ledger` version 8.0.0.  The Compact
  runtime now imports `onchain-runtime-v3` (instead of `-v2`) at version
  compatible with 3.0.0-rc.2.

## [Unreleased toolchain 0.29.105, language 0.21.101, runtime 0.14.101]

### Fixed

- [Breaking Change] The search order for include and external module files
  specified with non-absolute paths has been fixed so that (a) the compiler looks
  first relative to the directory of the including or importing file, and (b)
  the compiler does not automatically look in the directory where the compiler
  was invoked.

### Added

- compactc and fixup-compact support two new options: --compact-path to
  set the compact path and --trace-search to cause the compiler to say where
  it looks for include and external module files.  If the `--compact-path`
  command-line option is present, the environment variable `COMPACT_PATH`
  is ignored.

## [Unreleased toolchain 0.29.104, language 0.21.101, runtime 0.14.101]

### Added

- The generated TypeScript now includes a `ProvableCircuits<PS>` type and a
  `provableCircuits` field on the `Contract` class.  `ProvableCircuits` contains
  only the circuits that have verifier keys (i.e., circuits that appear in the
  flattened circuit IR and produce ZKIR files).  This distinguishes them from
  impure circuits that only call witnesses without touching the ledger.

### Fixed

- `setOperation` is now emitted only for provable circuits (those in
  `proof-circuit-name*`) rather than for all impure circuits.  Previously,
  witness-only impure circuits caused the runtime to look
  for a verifier key that does not exist.

## [Unreleased toolchain 0.29.103, language 0.21.101, runtime 0.14.101]

### Changed

- The standard library type `NativePoint` has been removed.  The standard
  library type `JubjubPoint` is now a `new type` alias for
  `Opaque<'JubjubPoint'>`.  This way `Opaque<'JubjubPoint'>` isn't really
  hidden, but it's not shown in error messages.
- `NativePoint` circuits in the standard library and the corresponding
  same-named functions in the Compact runtime have been renamed, and they now
  take or produce `JubjubPoint` values.
  - `nativePointX` -> `jubjubPointX`
  - `nativePointY` -> `jubjubPointY`
  - `constructNativePoint` -> `constructJubjubPoint`
- Signatures of elliptic curve operations in the standard library now use
  `JubjubPoint` in place of `NativePoint`.

### Internal notes

- The `compact fixup` tool can do these renamings except it cannot currently
  rename types (e.g. `NativePoint` to `JubjubPoint`).

## [Unreleased toolchain 0.29.102, language 0.21.100, runtime 0.14.100]

### Added

- There is a new builtin type `Opaque<'JubjubPoint'>`.  Unlike the other opaque
  types, this is intended to be a crypto backend (ZKIR) native type (not a JS
  type).  The standard library exports the type `JubjubPoint` which is a
  (transparent) `type` alias for the opaque type.

### Changed

- The standard library's (opaque) `new type` alias `NativePoint` now has
  underlying type `Opaque<'JubjubPoint'>`.
- The Compact runtime's types `CompactTypeNativePoint` and `NativePoint` are
  renamed to `CompactTypeJubjubPoint` and `JubjubPoint`.
- The runtime has TS (instead of Compact) implementations of the now-builtin
  `NativePointX` and `NativePointY` circuits.
- The feature flag `--zkir-v3` is changed to `--feature-zkir-v3` to fit a
  proposed standard naming convention, and to make crystal clear that it is
  still an experimental feature.

### Internal notes

- When the flag `--feature-zkir-v3` is enabled, `Opaque<'JubjubPoint'>` is
  represented natively in ZKIR v3.  Without the flag, it is still represented as
  a pair of field elements in ZKIR v2.
- This is implemented as a "pseudo"-alignment tag after flattening.  The tag
  looks like `(anative "JubjubPoint")` and it's interpreted as a `midnight-zk`
  JubjubPoint for ZKIR operations, converted to a pair of field values for
  the Impact code embedded in the ZKIR circuit.
- ZKIR v3 has new `encode` and `decode` gates for converting from ZKIR
  representations to Impact representations and back.
- ZKIR v3's `ec_add` has been eliminated; regular `add` is polymorphic,
  operating on either a pair of scalars or a pair of Jubjub curve points.
- ZKIR v3 has type annotations on circuit inputs and on `decode` instructions.
- ZKIR v3 has two types: `Scalar<BLS12-381>` and `Point<Jubjub>`.
- For both ZKIR v3 and ZKIR v2 modes, the JS representation of is still as a pair
  of field elements.

## [Unreleased toolchain version 0.29.101, language version 0.21.0]

### Changed

- In the formal grammar, the `stmt0` grammar production for one-armed
  `if` expressions has been removed.  It was unnecessary and made the grammar
  ambiguous.

## [Unreleased toolchain 0.29.100, language 0.21.0]

### Changed

The compiler binary can now report `--runtime-version`, the version of the
Compact runtime JS package that it will import in generated contract code.

## [Toolchain version 0.29.0, language version 0.21.0]

This release includes all changes for compiler versions in the range
0.28.100 and 0.29.0; and language versions in the range 0.20.100 and
0.21.0.  It uses Compact runtime 0.14.0 and on-chain runtime
compatible with 2.0.0.

## [Unreleased compiler 0.28.109, language 0.20.102]

### Fixed

- The fixup tool fixup-compact.ss failed to look for include files and modules
  relative to the directory of the source pathname.

## [Unreleased compiler 0.28.108, language 0.20.102]

### Removed

- The syntax for external circuits, i.e., circuit definitions with no body,
  has been removed.  This syntax was used exclusively for declaring built-in
  natives and was not useful outside of the compiler.

### Internal notes

- The compiler now injects natives directly into the standard library module.
  This is simpler and gives us a single source of truth for natives.

## [Unreleased compiler 0.28.107, language 0.20.101]

### Fixed

- An issue that caused transactions involving `mintShieldedToken`, `sendShielded`, `mintUnshieldedToken`, or
  `sendUnshielded` to fail validation with `RealUnshieldedSpendsSubsetCheckFailure` when the caller was also the 
  recipient of the newly minted token.

## [Unreleased compiler 0.28.106, language 0.20.100]

### Fixed

- An issue that caused the compiler to take an excessive amount of time to compile
  certain `for` loops, `fold` expression, and `map` expressions.

- An bug that caused the compiler to miss some of certain repeated disclosures
  of a witness value and to overstate the nature of certain other disclosures.

### Changed

- Messages about undeclared witness-value disclosures are now produced in an order
  that attempts, for each disclosure point and witness value, to put the most severe
  disclosures along the shortest paths first, since understanding these is easier
  and properly declaring them often addresses the others.

### Internal notes

- The underlying issue was the representation and maintenance of paths in the
  witness-protection program, and this has been replaced by a simpler mechanism
  with some careful crafting of the code to reduce computational complexity and
  generally make the compiler more efficient.

## [Unreleased compiler 0.28.105, language 0.20.100]

### Added

- The file compiler/contract-info.json that compactc generates in the output
  directory now includes some extra information: (1) version strings for the
  compiler, language, and runtime, and (2) for each circuit, a flag saying whether
  the circuit requires a proof (and therefore whether compactc has produced zkir
  code and prooving keys for it in the zkir and keys subdirectories of the output
  directory).

- ARM Linux artifact is added.

### Internal notes

- Adding the proof flag involved moving the pass that saves the contract-info file
  later in the compiler.  This in turn uncovered a couple of bugs in the preliminary
  handling of (as yet unsupported) cross-contract calls.  These have been fixed,
  though the code remains largely untested.  The zkir passes now recognize
  cross-contract calls and explicitly reject them as unsupported.

## [Unreleased compiler 0.28.104, language 0.20.100]

### Fixed

- A bug reported in issue [#34](https://github.com/LFDT-Minokawa/compact/issues/34) in which 
  `ChargedState` was not properly copied resulting in junk metadata being passed to contract deployments.

## [Unreleased compiler 0.28.103, language 0.20.100]

### Fixed

- A bug in the experimental `--zkir-v3` feature.  The on-chain representation of
  coin commitments changed between ledger version 6.1 and 6.2.  The domain
  separator string is changed, and the inputs to `persistentHash` are in a
  different order.

  This was already implemented for the default ZKIR v2, but the corresponding
  change was not implemented in the ZKIR v3 compiler passes.

## [Unreleased compiler 0.28.102, language 0.20.100]

### Changed

- For any circuit that returns something other than `[]` and for which some path through
  the circuit does not end in `return` form or ends in a `return` form without
  a return-value expression, the resulting error message now clearly states that
  this is the problem.

## [Unreleased compiler 0.28.101, language 0.20.100]

### Added

- Added a constructor, `constructNativePoint`, for `NativePoint` values

### Changed

- Renamed the existing accessors `NativePointX` and `NativePointY` to `nativePointX`
  and `nativePointY` for consistency with our conventions for circuit names.

## [Unreleased compiler 0.28.100, language 0.20.0]

There are no user-visible changes.

### Internal notes

- Instead of pulling test contracts from the separate (private) repository
  `midnight-contracts`, they are added to this repository under
  `test-center/test-contracts`.
  
## [Unreleased compiler 0.28.100, language 0.20.0]

### Changed

- The informal parser rule that "else" clauses belong to the innermost "if"
  expression is now explicit in the grammar.  Previously, we were relying on a
  shaky assumption about how the parser generator treats grammar ambiguities.
  This change is reflected in the formal grammar specification in doc/Compact.html
  but has no impact on how programs are compiled.

## [Compiler version 0.28.0, language version 0.20.0]

This release includes all changes for compiler versions in the range 0.27.100
(inclusive) and 0.28.0 (exclusive); and language versions in the range 0.19.100
(inclusive) and 0.20.0.  It uses compact-runtime 0.14.0-rc.0 and 
on-chain runtime 2.0.0-alpha.1.

## [Unreleased compiler version 0.27.113, language version 0.19.103]

### Changed

- The formatter's handling of several forms has been improved:
  - When the signature of a function needs to be broken up into multiple lines,
    the parameter list is also broken up into multiple lines (even if it would itself
    fit on one line), and the return-type declaration appears on a line following
    the last parameter declaration. This change applies to circuit definitions,
    external declarations, witness declarations, the constructor, and anonymous
    circuit definitions.
  - When a call expression needs to be broken up into multiple lines, the argument
    list is also broken up into multiple lines (even if it would itself
    fit on one line), and the closing parenthesis of the call appears on a line
    following the last argument expression.
  - When an anonymous circuit needs to be broken up into multiple lines, the body
    of the circuit is indented a few spaces in from the start of the parameter
    list rather than all the way out beyond the circuit's signature.
  - When the "else" expression of an "if" expression is itself an "if" expression,
    the inner "if" expression begins on the same line as the "else" and appears at
    at the same level of indentation as the outer "if" expression, in a case-like
    structure.  This special treatment is inhibited by end-of-line comments between
    the outer "else" keyword and the inner "if" keyword.

- The formatter now accepts a --line-length <n> parameter that sets the target line
  length to <n>.  The default line length currently defaults to 100.  The target line
  length can be exceeded in cases where the formatter considers the portion of input
  to be fit on a line to be unbreakable.

### Internal notes

- Configuration parameters have been collected into a single new library, (config-params)

- The formatter line length is now a configuration parameter, set to 100 by default.

- compiler/go now catches keyboard interrupts while running the tests and aborts the tests.

- compiler.md now more accurately describes the composition of the token stream.

- The formatter improvements are supported by the following changes:
  - add-block (appropriately renamed make-Qblock, since it returns a block)
    has been simplified to take a header rather than a proc that produces a header
  - make-Qsep has been split into two routines, one that expects a closer and one
    that doesn't.
  - make-Qsep and make-Qconcat now take an inherit-break? flag whose value is
    recorded in the resulting Qconcat record.  Processing a Qconcat with this
    flag set in the context in which lines are being broken causes the contents
    of the Qconcat itself to be broken into multiple lines.  The contents of a
    Qconcat q with this flag set are still indented relative to q.
  - The code for handling function signatures is now commonized into a single
    constructor make-Qsignature.

## [Unreleased compiler version 0.27.112, language version 0.19.103]

### Changed

- The Compact standard library structure type NativePoint (nee CurvePoint)
  is now a nominal type alias for an unexported internal type.  The standard
  library also now exports two new circuits, NativePointX and NativePointY,
  that can be used to access the x and y coordinates of a native point as Fields.
  This is a breaking change because the internal representation of NativePoint
  is no longer exposed.

- In type errors produced by the Compact compiler, Nominal type aliases are
  now shown simply as TypeName rather than as TypeName=Type.

## [Unreleased compiler version 0.27.111, language version 0.19.102]

### Changed

- Changes `CurvePoint` to `NativePoint`

## [Unreleased compiler version 0.27.110, language version 0.19.101]

### Changed

- Fixes PM-19299 by having `createZswapInput` and `createZswapOutput` return
  an empty array to represent the `[]` type in Compact.

## [Unreleased compiler version 0.27.109, language version 0.19.101]

### Changed

- The compiler now targets ledger version 7.0 instead of 6.2.  There are no API
  changes between 6.2 and 7.0 so it is only necessary to pull in a new
  implementation of the on-chain runtime and bump version numbers.  This is
  **not** a breaking change.

## [Unreleased compiler version 0.27.108, language version 0.19.101]

### Added

- The reserved words from TypeScript and JavaScript are now included in our
  future reserved words.

## [Unreleased compiler version 0.27.107, language version 0.19.100]

### Changed

- The compiler now targets ledger version 6.2 instead of 6.1.  This ledger
  version has changes to Zswap hashing made in response to ledger audit
  feedback.

- There are standard library changes to **non-exported** structs and circuits,
  so this is **not** a breaking change.

## [Unreleased compiler version 0.27.106, language version 0.19.100]

### Fixed

- Bugs in unreleased code preventing proper behavior of type aliases for certain
  uses of ADT types, including ledger operations that treat parameters of type
  QualifiedCoinInfo differently and the += and -= operators for incrementing
  Counters.

## [Unreleased compiler version 0.27.105, language version 0.19.100]

### Changed

- The compiler no longer generates zkir code or proving keys for circuits that
  do not directly touch the ledger.  Previously, it generated zkir code and
  proving keys for all impure circuits, so merely calling a witness or invoking
  one of the witness-like external circuits (`ownPublicKey`, `createZswapInput`,
  `createZswapOutput`) would also trigger zkir and proving-key generation.

## [Unreleased compiler version 0.27.104, language version 0.19.100]

### Fixed

- The compiler now rejects programs whose constructors contain array-reference,
  and bytes-reference, and slice expressions with out-of-bounds indices.
  Previously, such errors could lead to these expressions producing undefined
  values at run time.

## [Unreleased compiler version 0.27.103 language version 0.19.100]

### Added

- Compact now supports the definition of type aliases:
  Structually typed aliases:
    `type Name = Type;` defines `Name` to be an alias for `Type`.  For example,
    `type U32 = Uint<32>` defines `U32` to be the equivalent of and interchangeable
    with `Uint<32>`.

  Nominally typed aliases:
    `new type Name = Type;` is similar, but `Name` is defined as a distinct type
    compatible with `Type` but neither a subtype of nor a supertype of `Type` or
    any other type.  It is compatible in the senses that (a) values of type `Name`
    can be used by primitive operations that require a value of type `Type`, and
    (b) values of type `Name` can be explicitly cast to and from type `Type`.
    For example, within the scope of `type V3U16 = Vector<3, Uint<16>>`, a value
    of type `V3U16` can be referenced or sliced just like a vector of type
    `Vector<3, Uint<16>>`, but it cannot, for example, be passed to a function
    that expects a value of type `Vector<3, Uint<16>>` without an explicit cast.

    When one operand of an arithmetic operations (e.g., `+`) receives a value
    of some nominally typed alias T, the other operand must also be of type T,
    and the result is cast to type T, which might cause a run-time error if the
    result cannot be represented by type T.

    Values of some nominally typed alias T cannot be directly compared (using,
    e.g., `<`, or `==`) with values of any other type without an explicit cast.

  Both types of aliases can take type parameters, e.g.:
  `type V3<T> = Vector<3, T>`
  `new type VField<#N> = Vector<N, Field>`

  This is a breaking change due to the reservation of the `new` and `type` keywords.

### Changed

- Out-of-range constant Bytes value indices are now detected earlier in the
  compiler, which means that additional such errors might be caught, specifically
  those in code that is later discarded.  This is a breaking change.

- Upward casts no longer prevent tuple references and slices from recognizing
  constant indices, which allows more programs with references to non-vector tuple
  types to pass type checking.

### Fixed

- A bug that caused a misleading source location to be reported for some type
  errors, e.g., for invalid arguments to some calls to `map` and `fold`.

### Internal notes

- The Public-ledger ADT (`public-adt`) form, which describes the type of a
  public-ledger ADT, has been replaced by a new Type `tadt` throughout the compiler.
  This simplifies and regularizes the representation of types and allows type
  aliases to be used for ADT types as well as for non-ADT types.

- Equality testing in the unit-test framework has been tightened up to avoid
  false positives when the expected output uses different symbols to represent
  what turns out to be the same id or gensym in the actual output.  This can
  occur when the expected output is wrong or the compiler actually generates
  code that uses the same id or gensym for different purposes.  Several instances
  of the first have been fixed in the unit tests.

- A new checker, `pass-returns`, as been added to the unit-test framework.  It
  is like `returns` but checks the output of a specific pass.  This is intended
  to allow us to move toward having a single occurrence with checks for multiple
  passes rather than having to put multiple copies of the same test in different
  test groups.

- A new form `(assertf expr format-string arg ...)` has been added to utils.ss.
  Like `(assert expr)`, it returns the value of `expr` if `expr` evaluates to a
  true value and raises an exception if `expr` evaluates to #f.  Its error message
  includes the source location of the `assertf` form, as with `assert`, and also
  the result of applying `format` to `format-string` and `arg ...`.  `assertf`
  is useful in preference to `assert` when the assertion expression does not
  already indicate the problem and the problem is not otherwise obvious from the
  context.

- internal-errorf now also includes the source location in the error message.

## [Unreleased compiler version 0.27.102, language version 0.19.0]

### Changed

- The unique variable names in the ZKIR v3 output are now produced in such a way
  that they are stable in the face of changes in the order or set of circuits
  generated.  That is, if the generated zkir for a circuit doesn't otherwise
  change, the variable names should also be identical.

### Internal notes

- Running the unit tests in test.ss now produces the file replacement-results.ss
  containing one entry for each result that differs from the expected result,
  e.g., each returns form when the returned result is different, each oops
  form when the condition is different, each output-file result with the
  output is different, etc.  No entry is included for unexpected exceptions,
  e.g., no entry is included for a return form if an exception occurs instead.
  If replacement-results.ss would be empty, it is deleted and not created.
  The new program compiler/update-test.ss takes as input the pathname of the
  test file (usually compiler/test.ss), the pathname of the replacements file
  (usually replacement-results.ss), and the pathname of an output file (e.g.,
  /tmp/test.ss).  Bad things will happen if the output pathname identifies that
  same file as the input pathname.  update-test.ss applies the replacements in
  the replacements file to the input file and puts the result in the output file.
  The output file can then be manually copied over the input file.  This is useful
  primarily when making cosmetic changes that affect a large number of tests and
  only after spot-checking to make sure that the cosmetic change is doing no harm.

## [Unreleased compiler version 0.27.101, language version 0.19.0]

### Changed

- The ZKIR v3 format (behind the feature flag --zkir-v3) is changed to coalesce
  an Impact instructions encoding into a guarded array.  Previously they were
  multiple unguarded instructions followed by a guarded "skip" instruction.

## [Unreleased compiler version 0.27.100, language version 0.19.0]

### Fixed

- Use of `return` statements among the statements comprising the body of a `for`
  loop are not supported.  Previously, such uses resulted in strange run-time
  behavior or confusing compile-time error messages.  The compiler now explicitly
  flags such uses as static errors with an appropriate error message.

## [Compiler version 0.27.0, language version 0.19.0] - Branched 2025-11-19

This release includes all changes for compiler versions in the range 0.26.100
(inclusive) and 0.27.0 (exclusive); and language versions in the range 0.18.100
(inclusive) and 0.19.0.

## [Unreleased compiler version 0.26.121 language version 0.18.103]

### Changed

- Changed the intermediate languages leading up to Lexpr to reflect that circuit
  and constructor bodies must be blocks rather than arbitrary statements.  reworked
  hoist-local-variables to avoid a dependency on a fluid variable.  These are not
  user-visible changes.

## [Unreleased compiler version 0.26.120 language version 0.18.103]

### Changed

- Changed the (experimental, not yet announced) ZKIR v3 format to use symbolic
  names instead of indexes for instruction inputs and ouputs.

## [Unreleased compiler version 0.26.119 language version 0.18.103]

### Fixed

- The type checker was not raising an exception for casts from Bytes<0> values
  to Field or Uint values and vice versa, which led to confusing downstream errors
  in some cases.

## [Unreleased compiler version 0.26.118 language version 0.18.103]

### Added

- Four new kernel operations, `mintUnshielded`, `claimUnshieldedCoinSpend`, `incUnshieldedOutputs`, and
  `incUnshieldedInputs`.
- Eight new standard library functions, `mintUnshieldedToken`, `sendUnshielded`, `receiveUnshielded`,
  `unshieldedBalance`, `unshieldedBalanceLt`, `unshieldedBalanceGte`, `unshieldedBalanceGt`, `unshieldedBalanceLte`.

### Changed

- Updates the repository to use ledger `6.1.0-alpha.5`, i.e., `@midnight-ntwrk/onchain-runtime-v1` version `1.0.0-alpha.5`.
- Changes names like `QualifiedCoinInfo` and `CoinInfo` to be `QualifiedShieldedCoinInfo` and `ShieldedCoinInfo` to
  match the names in the new on-chain runtime.
- Renames standard library functions to distinguish between shielded and unshielded token utilities.

## [Unreleased compiler version 0.26.117 language version 0.18.102]

### Fixed

- A bug in which types other than tuple, vector, and bytes do not result in an internal
  error when checking the bounds of an index.  This was an unreleased bug, that is,
  the bug was created in an unreleased version of the compiler.

## [Unreleased compiler version 0.26.116 language version 0.18.102]

### Fixed

- A bug in which unimported modules enclosed in unimported modules are not processed
  to detect and report certain errors, including type errors.  While it is
  essentially harmless not to process unimported modules since code in unimported
  modules is never run, this fix potentially allows some issues to be detected
  earlier in the application development process.

## [Unreleased compiler version 0.26.115 language version 0.18.102]

### Fixed

- A bug in which the compiler sometimes mentioned the same incompatible function
  more than once in the error message produced when no function with compatible
  generic or run-time parameters is found at a call site.

## [Unreleased compiler version 0.26.114 language version 0.18.102]

### Changed

- The maximum representable unsigned integer has been reduced from the maximum value
  that fits in the number of _bits_ in a field to the maximum value that fits in the
  number of _bytes_ in a field.  This change is necessary because values that do not
  fit in the number of bytes in a field do not have a valid representation in the
  ledger.  Given that the maximum field value at present is between 2^254 and 2^255,
  the number of whole bytes representable by a field is 31, and the maximum unsigned
  value is (2^8)^31-1 = 2^248-1.

  This is a breaking change because programs that used unsigned integers between
  2^248 (inclusive) and 2^254 (exclusive) will no longer compile.  Though while they
  would previously have compiled, they would not necessarily have worked properly.

## [Unreleased compiler version 0.26.113 language version 0.18.101]

### Fixed

- A bug in which some obviously unreachable statements were not being reported as such.
  This should be considered a breaking change since some programs that previously compiled
  will no longer compile due to this fix.

## [Unreleased compiler version 0.26.112 language version 0.18.101]

### Changed

- `Uint` range end points are now exclusive rather than inclusive to match the
  range syntax for `for` ranges.  That is, `Uint<0..n>` is now interpreted as the
  set of all unsigned integers in the range 0 through `n-1`, e.g., `Uint<0..3>`
  represents the set {0, 1, 2} rather than the set {0, 1, 2, 3}.

- The runtime version has been bumped to 0.10.2.

- when passed the `--update-Uint-ranges` flag, `fixup-compact` now adjusts the
  end point of each Uint whose size is given by a range with a constant end point
  and issues a warning for each Uint whose size is given by a range when the end
  point is a generic-variable reference.

## [Unreleased compiler version 0.26.111 language version 0.18.100]

### Fixed
- A bug in which Compact enums were generated as CJS enums instead of ESM enums. Previously, `index.js` might contain:

  ```javascript
  var Status;
  (function (Status) {
  Status[Status['Pending'] = 0] = 'Pending';
  // ...
  })(Status = exports.Status || (exports.Status = {}));
  ```

  for an enum `Status`. Now, `index.js` contains:

  ```javascript
  export var Status;
  (function (Status) {
    Status[Status['Pending'] = 0] = 'Pending';
    // ...
  })(Status || (Status = {}));
  ```

## [Unreleased compiler version 0.26.110 language version 0.18.100]

### Fixed
- An unreleased bug that was created during putting bounds on vectors/tuples/bytes

## [Unreleased compiler version 0.26.109 language version 0.18.100]

### Fixed

- A bug that could cause ledger operations or witness calls occurring
  in the test part of an `if` expresssion not to be reflected in the
  generated zkir circuit.

## [Unreleased compiler version 0.26.108 language version 0.18.100]

### Fixed

- A bug in unreleased code that caused an internal error message
  about an invalid source object.
- Internal language version is now properly bumped to 0.18.100.

## [Unreleased compiler version 0.26.107 language version 0.18.1]

### Fixed

- A bug that allowed const statements binding patterns or multiple variables
  to appear in a single-statement context, e.g., the consequent or alternative
  of an `if` statement.

## [Unreleased compiler version 0.26.106 language version 0.18.1]

### Added

- Selective module import and renaming, e.g.:
    `import { getMatch, putMatch as $putMatch } from Matching;`
      imports `getMatch` as `getMatch`, `putMatch` as `$putMatch`
    `import { getMatch, putMatch as originalPutMatch } from Matching prefix M$;`
      imports `getMatch` as `M$getMatch`, `putMatch` as `M$originalPutMatch`
  The original form of import is still supported:
    `import Matching;`
      imports everything from `Matching` under their unchanged export names
    `import Matching prefix M$;`
      imports everything from `Matching` with prefix M$

### Fixed

- A bug that sometimes caused impure circuits to be identified as pure
