---
CoIP: X
Title: Inner circuits and in-circuit proof verification
Authors:
  - Andrzej Kopeć (kapke)
Status: Draft
Category: Language
Created: 2026-10-30
Requires: Proof Verification in Compact (MIP number unassigned)
Replaces: none
---

<!--
 This file is part of Compact.
 Copyright (C) 2026 Minokawa project contributors
 SPDX-License-Identifier: Apache-2.0
 Licensed under the Apache License, Version 2.0 (the "License");
 you may not use this file except in compliance with the License.
 You may obtain a copy of the License at

     http://www.apache.org/licenses/LICENSE-2.0

 Unless required by applicable law or agreed to in writing, software
 distributed under the License is distributed on an "AS IS" BASIS,
 WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 See the License for the specific language governing permissions and
 limitations under the License.
-->

## Abstract

A token issuer may want a say in every spend of its token. A token used for
authentication is one case: its holder must not be able to pass it to another
wallet. The issuer can write that rule as a Compact circuit, but the circuit
that checks each spend belongs to the protocol. So the spender proves the
issuer's circuit, and the spend circuit verifies that proof inside its own.

Compact's `verifyProof` can check a proof inside a circuit, but it cannot say
what that proof states. It takes the public inputs as a bare vector of field
elements, so nothing checks that the outer circuit passes what the inner circuit
expects. It also reads its key from a file when the program compiles, so the
prover cannot supply one.

Marking a circuit `inner` makes its declared parameters the public statement of
its proof; its private values come from witness functions, as in any other
circuit. A typed form of `verifyProof` names the inner circuit it verifies, so
the compiler can check the arguments against that circuit's parameters. It takes
the key as a value, either a constant or one supplied at proving time. When the
inner circuit belongs to another program, a contract type declares its
parameters as a header.

The outer circuit decides which keys it trusts and authenticates the key it
passes to verification.

This CoIP asks Compact maintainers to accept the interface. They also need to
decide how contract types treat a circuit that calls witnesses and how the
runtime checks that a contract satisfies a contract type.

## Motivation

Picture the authentication token from the Abstract. Its issuer writes a small
Compact circuit that says when a spend is allowed. The
[custom spend logic](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/source-of-funds-and-custom-spend-logic/mips/mip-0028-custom-spend-logic.md)
proposal, a separate MIP that builds on this CoIP, calls that circuit the
token's _guard_. When someone spends the token, they prove the guard, and the
protocol's Zswap spend circuit verifies that proof before it accepts the spend.
The guard's author and the spend circuit's authors work separately and may never
see each other's code.

Ordinary contract circuits have their public inputs worked out for them. Their
ledger declarations and Impact program describe their public-state interactions.
The ledger uses those descriptions to build the public inputs when it verifies a
transaction. A guard has no on-chain Impact program. Its proof is checked by
another circuit, which may have been compiled from an unrelated Compact program.
The public inputs are the whole interface between them: the guard's author
decides what they are, and the spend circuit has to supply exactly those values.

Compact has nowhere to write that interface down. A circuit cannot declare which
of its values form the public statement of its proof, and the outer circuit
cannot verify a proof against such a declaration. This CoIP adds both.

The rating table in _Rejected Ideas_ compares the options against five goals:

1. **Similarity to today's Compact.** Compact already has modifiers, witnesses,
   contract types and generic library circuits. The answer should be built from
   those, and it should give no existing word a new meaning.
2. **Few changes to Compact.** The parser, compiler passes, ZKIR, runtime and
   TypeScript output should each change as little as possible.
3. **Familiarity.** A programmer who knows a mainstream language should
   recognize the interface as an ordinary parameter list. Separate public and
   private parameter lists would look foreign to them.
4. **API clarity.** Someone reading the two circuits should be able to see what
   passes between them. Ideally a public input can be traced straight from the
   inner circuit's declaration, through the arguments of `verifyProof`, to
   ZKIR's proof verification instructions.
5. **Room to evolve and map onto ZKIR's split verification.** Three directions
   are already in view.
   - ZKIR is splitting proof verification into two instructions,
     `prepare_verification` and `verify_accumulator`, so that a Compact
     developer can reason more efficiently about recursive proofs and about more
     than one proof in a circuit. The language interface should map onto that
     pair.
   - The custom spend logic MIP outlines state access through an abstract data
     type (ADT). That would need an explicit interface and its own circuit
     design.
   - Contracts may hold recursive circuits, for example for incrementally
     verifiable computation (IVC), where a long computation is proved in steps.
     A later syntax could make the recursive step look like message passing or a
     recursive call.

## Specification

_Proof Verification in Compact_ is the draft MIP this CoIP requires. It proposes
generating recursive proofs, and a standard library primitive that verifies them
inside a Compact circuit under a verifying key fixed at compile time. It leaves
open the primitive's precise language interface, which this CoIP proposes.
Compact's `verifyProof` verifies a proof under a key fixed when the program
compiles. Its call form, `verifyProof("inner.verifier", proof, [fields])`, takes
a string-literal path to the verifying key, the proof and a vector of field
elements as public inputs, has no type argument, and returns `[]`. This CoIP
adds inner-circuit authoring and extends the same call, rather than adding a
second one, with typed arguments and keys passed as values.

Each typed `verifyProof` call becomes a ZKIR `prepare_verification` instruction,
and `verify_accumulator` makes the resulting accumulators public inputs of the
outer proof, whose verifier completes the check; the accumulator has no form in
Compact source.

Write an inner circuit as an ordinary circuit definition with one modifier,
`export inner circuit name(parameters): [] { … }`, and verify its proof with
`verifyProof`.

- Every declared parameter is a public input to the inner proof. The outer
  circuit controls which values become public outside it.
- Private values come from witness functions called in the body; there is no
  separate private-parameter list.
- The body may do what a `pure` circuit does and also call witnesses.
- An inner circuit returns `[]`; it asserts that its body holds for the provided
  inputs. A result the outer circuit needs is a declared parameter: the outer
  circuit supplies the value as an argument, and the proof binds it as a public
  input.
- An inner circuit cannot be called directly from another circuit. Its proof is
  consumed through the verification interface.
- `export` adds the circuit and its keys to the compiler's outputs, as it does
  for a contract circuit. An inner circuit defined without `export` is a static
  error.
- The public-input layout is fixed when the key is made.
- `inner` is a keyword only where a program element or a contract-type member
  begins, so programs that use `inner` as an identifier keep compiling.
- The standard library gains the types `InnerVerifierKey`, an inner circuit's
  verifying key, and `InnerProof`, an inner circuit's proof. A key may be a
  constant or supplied by a witness.
- `verifyProof` gains a typed form,
  `verifyProof<C.g>(key: InnerVerifierKey, proof: InnerProof, arguments: ParametersOf<C.g>): []`.
  A call without a type argument keeps its existing meaning; a call with one is
  the typed form, takes its key as a value, and has its arguments checked
  against the parameters of the inner circuit it names.
- The type argument of `verifyProof` names either an inner circuit the program
  defines, as `g`, or one declared in a contract type,
  `contract C { inner circuit g(…): []; }`, as `C.g`.
- The outer circuit authenticates the actual key passed to verification, for
  example by checking its hash against trusted data.
- Every inner circuit is built with one predetermined _shape_, which fixes the
  features it can use and the format of its verifying key. The shape is captured
  in the ZKIR header. The shape is subject to a backwards-compatibility
  assessment, as a typed `verifyProof` call can verify only circuits of the
  single predetermined shape its outer circuit was compiled for.
- A program writes `disclose(…)` around the proof it passes to the typed
  `verifyProof`.

A contract-type declaration can serve as a _header_: it gives the parameter
types of an inner circuit defined elsewhere. It does not identify an on-chain
contract to call. The compiler checks the arguments against the header. The
verification call checks the proof under the supplied key.

This example uses the proposed language extension; current Compact does not
provide `inner`, `InnerVerifierKey`, `InnerProof` or the typed form of
`verifyProof`. The outer circuit, `claim`, verifies two inner circuits.
`spec.compact` defines `knowsPreimage` and declares a header for `isEligible`,
which `eligibility.compact` defines. The recipient is a public input of both
proofs and each statement commits to it, so no proof names another recipient.
`ownPublicKey()` routes the prize; it does not authenticate the caller:

```compact
// spec.compact
pragma language_version >= 0.20;
import CompactStandardLibrary;

witness secret(): Field;

// Defined in this file. The digest commits to the secret and the recipient.
export inner circuit knowsPreimage(digest: Bytes<32>, recipient: ZswapCoinPublicKey): [] {
  assert(persistentHash<[Field, ZswapCoinPublicKey]>([secret(), recipient]) == digest, "wrong preimage");
}

// Header of isEligible, defined in eligibility.compact.
contract EligibilitySpec {
  inner circuit isEligible(root: MerkleTreeDigest, recipient: ZswapCoinPublicKey): [];
}

sealed ledger approvedKeyHash: Bytes<32>;
sealed ledger eligibilityKeyHash: Bytes<32>;
sealed ledger eligibleRoot: MerkleTreeDigest;
sealed ledger prizeDigest: Bytes<32>;
export ledger claimed: Boolean;
export ledger winner: ZswapCoinPublicKey;

constructor(keyHash: Bytes<32>, eligibleHash: Bytes<32>, root: MerkleTreeDigest, digest: Bytes<32>) {
  approvedKeyHash = disclose(keyHash);
  eligibilityKeyHash = disclose(eligibleHash);
  eligibleRoot = disclose(root);
  prizeDigest = disclose(digest);
}

witness preimageKey(): InnerVerifierKey;
witness preimageProof(): InnerProof;
witness eligibilityKey(): InnerVerifierKey;
witness eligibilityProof(): InnerProof;

export circuit claim(): [] {
  assert(!claimed, "already claimed");
  const recipient = ownPublicKey();

  const key = preimageKey();
  assert(persistentHash<InnerVerifierKey>(key) == approvedKeyHash, "wrong key");
  verifyProof<knowsPreimage>(key, disclose(preimageProof()), [prizeDigest, recipient]);

  const eKey = eligibilityKey();
  assert(persistentHash<InnerVerifierKey>(eKey) == eligibilityKeyHash, "wrong key");
  verifyProof<EligibilitySpec.isEligible>(eKey, disclose(eligibilityProof()), [eligibleRoot, recipient]);

  winner = disclose(recipient);
  claimed = true;
}
```

```compact
// eligibility.compact
pragma language_version >= 0.20;
import CompactStandardLibrary;

witness memberSecret(): Bytes<32>;
witness memberPath(): MerkleTreePath<10, Bytes<32>>;

// A leaf is the hash of a member's secret and the recipient it admits.
export inner circuit isEligible(root: MerkleTreeDigest, recipient: ZswapCoinPublicKey): [] {
  const path = memberPath();
  assert(path.leaf == persistentHash<[Bytes<32>, ZswapCoinPublicKey]>([memberSecret(), recipient]), "not a member");
  assert(merkleTreePathRoot<10, Bytes<32>>(path) == root, "wrong root");
}
```

The
[custom spend logic MIP](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/source-of-funds-and-custom-spend-logic/mips/mip-0028-custom-spend-logic.md)
verifies its guard the same way. Its outer spend circuit checks the hash of the
key it passes against a key hash that the coin's token type commits to. It then
verifies the guard's proof under that key.

## Rationale

Each interface below and in _Rejected Ideas_ uses the same custom spend logic
guard, `guard`. One of its public inputs is the coin being spent,
`coin: QualifiedShieldedCoinInfo`.

**Per-circuit `inner` modifier.**
`export inner circuit guard(coin: QualifiedShieldedCoinInfo, …): [] { … }`. The
modifier goes where `pure` goes and carries obligations the compiler checks.
Putting it on each circuit lets a program keep inner circuits beside ordinary
contract circuits, as recursive uses such as IVC need. An inner circuit resolves
no ledger declaration, so a guard stays isolated even when its file declares a
ledger.

The modifier changes which values are public. Some test contracts use `inner` as
an identifier, which makes a contextual keyword necessary. The word echoes
ZKIR's `inner_proof`; `recursive` already means a forbidden self-call.

**Typed verification call.** `verifyProof<C.g>(key, proof, arguments)` tells the
compiler which inner circuit's parameters to check. A circuit's definition can
serve as its header: an outer circuit can name one in its own program, including
itself for self-verification. For a circuit from another program, the header
goes in a contract type, where Compact already declares circuits without bodies.
Tooling can compare that header with the proposed `"inner-circuits"` entry in
the inner program's `contract-info.json`. The call follows the spelling of
`persistentHash<T>`.

This puts a header in a contract type even when there is no contract to call.
The compiler must also accept circuit names as generic arguments; it currently
rejects them because they are not types. Vector sizes in a header have to be
literals, since Compact has no top-level constant and circuits in contract types
are not generic.

Contract types exclude circuits that call witnesses. Allowing an inner circuit
there changes both those rules and the runtime's check that a contract satisfies
the type. The Compact maintainers decide how to make both changes.

## Backwards Compatibility

The modifier is contextual: `inner` remains an identifier except where a program
element or contract-type member begins. Existing contract circuits keep their
public-input model, and a `verifyProof` call without a type argument keeps its
meaning. Adding `InnerProof` and `InnerVerifierKey` to the standard library can
conflict with user-defined names imported alongside it. Such programs must use a
library prefix or import only the names they need.

## Security Implications

An inner circuit's proof is trusted through the key the outer circuit binds. The
typed `verifyProof` checks proof validity under the supplied key; it does not
establish that the key is authorized. Such a call accepts a proof under any key
the prover chooses unless the outer circuit checks the key value it passes, not
another witness call's, against data the verifier of the outer proof trusts.

A key's hash carries no layout or parameter types. A key whose circuit reads its
public inputs in a different layout from the one the header declares, but with
the same number of field elements, still verifies, with each element interpreted
as that circuit defines it; the compiler's check of the arguments against the
header does not see the key.

## How to Teach This

Teach an inner circuit the way you would teach message passing. One program
produces a message, here a proof, and another program consumes it. The two are
usually written separately. As with any message format, the two sides agree on
it before the first release, and after that it has very little room to change.

The `claim` example in the Specification shows the whole path. `knowsPreimage`
and `isEligible` are the producers. Both declare two parameters. A proof of
either circuit binds the values of those parameters as its public inputs. Their
private inputs come from witness functions and stay inside the inner proof. For
`knowsPreimage` that is the secret hashed with the recipient into the digest.
For `isEligible` it is the member's secret and the Merkle path that place the
recipient under the root.

`claim` is the consumer. It takes each key from a witness and checks the key's
hash against a hash stored in its ledger. Then it calls `verifyProof` with the
values it expects the proof to state: the prize digest or the eligible root, and
the recipient.

The point most likely to surprise a student is which values are public. A
regular circuit's arguments are private; an inner circuit's arguments are public
inputs of its proof. Inside `claim` they are ordinary values, and `claim`
controls which of them become public outside it: `recipient` becomes public only
because `claim` writes it to `winner` with `disclose`. The proof passed to
verification is wrapped in `disclose`, as the Specification states.

## Implementation

The compiler recognizes the contextual `inner` modifier, checks its body
restrictions and public parameter layout, and permits bodyless inner-circuit
headers in contract types. It emits inner-circuit artifacts and keys for
exported definitions. The standard library and runtime add the proof and key
types, constant and witness key handling, and the typed form of `verifyProof`.
The backend lowers that form to ZKIR's split verification under the
predetermined shape and records that shape in the ZKIR header.

Validation covers declared public inputs, private witnesses, header type errors,
prohibited body operations, key authentication and existing uses of `inner` as
an identifier. Documentation includes a standalone inner circuit and a guard
verified by an outer circuit.

## Rejected Ideas

**Compile mode.** The smallest change adds no syntax at all. A compiler flag
makes the program's exported circuit take its arguments as public inputs and
drop the communication commitment, so under the flag
`export circuit guard(coin: QualifiedShieldedCoinInfo, …): [] { … }` declares a
public statement. The trouble is that the same text then has two meanings:
private arguments in a contract, and public inputs under the flag. Nothing in
the source tells the reader which one applies. A flag also covers the whole
compilation, so one program could not hold inner circuits and ordinary contract
circuits together.

**Sealed ledger cells.** Under a flag, each ledger declaration in the program
becomes a public input, for example
`sealed ledger coin: QualifiedShieldedCoinInfo;`. This uses Compact's existing
syntax for declaring public inputs. Dropping `sealed` later might allow writes.

Mapping ledger declaration order to public inputs would be awkward. This also
requires a separate compilation unit and mode. Familiar syntax could mislead a
reader: the inner circuit would be restricted to sealed cells.

**Single ledger cell.** Under a compiler flag, one dedicated sealed ledger cell
carries the public inputs. It could map cleanly to a single-struct argument,
which seems a reasonable limitation. It breaks down when an input becomes the
state-access ADT of Motivation item 5: that needs multiple cells and brings back
the problems above. The source still gives no visible indication of the
circuit's limited power.

**`public(…)` and `private(…)` parameter lists.**
`circuit guard public(coin: QualifiedShieldedCoinInfo) private(approval: Bytes<32>)`.
This asks programmers to learn an unfamiliar syntax that few languages use. Even
in those languages, most uses show only one of the lists.

**Per-parameter marker, as in Noir.**
`circuit guard(pub coin: QualifiedShieldedCoinInfo, approval: Bytes<32>)`. This
is the form zero-knowledge developers know best. It would still need a circuit
marker for the other changes an inner circuit requires. Per-parameter markers
could also extend this CoIP: a later `private` parameter marker is compatible
with the `inner` modifier and might help with IVC.

**Statement declaration.**
`statement Spend { coin: QualifiedShieldedCoinInfo; … }` sits beside
`circuit guard(s: Spend)`. The public inputs have a declaration of their own,
but that adds a word and rules to match the statement to the circuit. Only
Circom's public signals resemble it.

**Return value from verification.** If `verifyProof<C.g>(…)` returned whatever
`C.g` returns, an inner circuit could compute a result for the outer circuit.
Compact treats verification as a check of the proof. A declared parameter
already carries such a result: the outer circuit supplies its value, and the
proof binds it as a public input.

**Untyped verification call.** Compact's existing
`verifyProof("inner.verifier", proof, [fields])` needs no change to serve as an
inner-circuit interface. Its key comes from a path read by the compiler, though,
so the prover cannot supply it. The compiler also cannot check the field vector
against the inner circuit's header. Converting a struct to field elements is
manual and error-prone, and ADT inputs will need a typed form. The CoIP keeps
this form for fixed keys and rejects it only as the inner-circuit interface.

**Replacing or renaming the existing `verifyProof`.** Replacing the
string-literal form with the typed one would leave a single form under the name.
Programs using the string-literal form would have to change. They would also
have to supply a fixed key as a constant `InnerVerifierKey` in place of the path
the compiler reads. Giving the typed form its own name would preserve the
existing call, but leave two standard library calls whose only differences are
how they take the key and check arguments.

Ratings run from `−−` (worst) through `0` (neutral) to `++` (best). The chosen
options are in bold.

| Option                             | Similar to today's Compact | Few changes | Familiar | API clarity | Room to evolve |
| ---------------------------------- | -------------------------- | ----------- | -------- | ----------- | -------------- |
| Compile mode                       | 0                          | ++          | 0        | −           | −−             |
| Sealed ledger cells                | +                          | +           | −        | −           | 0              |
| Single ledger cell                 | +                          | +           | −        | +           | −              |
| `public(…)` and `private(…)` lists | −                          | 0           | −        | +           | 0              |
| Per-parameter marker               | −                          | −           | ++       | +           | +              |
| Statement declaration              | −                          | −           | −        | ++          | +              |
| **`inner` modifier**               | +                          | +           | +        | ++          | ++             |
| **Typed verification call**        | 0                          | 0           | +        | ++          | ++             |
| Untyped verification call          | ++                         | ++          | ++       | −−          | −              |

## References

- [Custom spend logic](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/source-of-funds-and-custom-spend-logic/mips/mip-0028-custom-spend-logic.md).
- [Proof Verification in Compact](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/iquerejeta/proof-verification-mip/mips/mip-xxx-proof-verification.md).

## Acknowledgements

None.

## Copyright

This CoIP is licensed under
[Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).
