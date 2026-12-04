---
CoIP: X
Title: Inline Impact
Authors:
  - Kevin Millikin (kmillikin)
Status: Draft
Category: Language
Created: 2026-11-04
Requires: None
Replaces: None
---

<!--
 This file is part of Compact.
 Copyright (C) 2026 Midnight Foundation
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

The Compact standard library provides a small fixed set of **ledger-state types**
which are used by Compact contracts to represent their public state on the Midnight Network blockchain.
Each ledger-state type supports **operations** that are represented in the
**public transcript** that is part of a Midnight Network transaction.

There is currently no way for a contract or a library to define its own custom ledger-state types.
Custom ledger-state types are necessary to provide missing data structures needed by a contract.
They can also be used (sometimes) to avoid unwanted **read/write contention** between transactions
(see [MPS 46: Non-contentive Message Numbering](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/main/mps/mps-0046-non-contentive-message-numbering.md)).

This CoIP proposes a simple and flexible way for a Compact contract or library to define its own ledger-state types.

## Motivation

The Compact ledger-state types are defined in the Compact standard library.
They are specified in the
[Compact reference](https://docs.midnight.network/compact/reference/compact-reference#ledger-state-types)
and their operations are described in the
[Ledger data types](https://docs.midnight.network/compact/reference/ledger-adt) documentation.
The term **"ledger ADT"** is used interchangeably for ledger-state type.
As of Compact language 0.28, there are just eight ledger-state types:
`Cell`, `Counter`, `HistoricMerkleTree`, `Kernel`, `List`, `Map`, `MerkleTree`, and `Set`.

The implementations of the ledger-state types are written in a domain-specific language,
and the implementations are built in to the Compact compiler itself.
Currently, the only way then to add a new ledger-state type or extend an existing one is to modify the Compact compiler.
If a contract[footnote about libraries] needs to use a custom ledger-state type, there are two ways to achieve that.

**Convince the Minokawa project maintainers to accept a contract-specific modification to the standard library.**
This is highly undesirable for the Minokawa maintainers.

By accepting an implementation into the standard library, the maintainers are agreeing that they will assume all the maintenance burdens and all the risks, indefinitely.
The maintainers should then have some standard for the "usefulness" and "quality" of an implementation,
which will lead to them having to make contract-specific decisions about which implementations to accept.
The standard library will grow to include a number of contract-specific ledger-state types which
will create a confusing situation for users to know what is available, how to use it, and exactly how it behaves.
There is no good way for the maintainers to know if any contract is still using a standard library feature, so there's no good way to ever remove contract-specific ledger-state types.

**Fork the compiler, or at least the standard library.**
This is highly undesirable for **both** the Minokawa maintainers and contract developers.

The contract developer is accepting the burden of maintaining a fork of all or part of the Compact compiler,
which they will have to keep in sync with official implementation.
The number of forks will proliferate and the quality of compiler forks will be inconsistent.
This will still create a confusing situation for users to know what is already available, how to use it, and exactly how it behaves.

**The Next 700 Ledger-state Types.**
Neither of these approaches is satisfying.
This CoIP proposes a way for a contract or library to define its own custom ledger-state types.(footnote the next 700 programming languages somehow)

### Public Transcripts and the Impact Virtual Machine

Midnight Network transactions contain a public transcript describing the contract public-state updates for the transaction.
More specifically, the transaction contains a **zero-knowledge (ZK) proof** and a vector of **public inputs**.
The public inputs represent the public transcript.
If the ZK proof and the public inputs are verified by the blockchain, then the blockchain can apply the public transcript to the public state to perform the public state updates.

The public transcript is represented as a program in a restricted domain-specific language called
[**Impact**](https://github.com/midnightntwrk/midnight-ledger/blob/ledger-10/spec/impact-opcodes.md).
Impact programs are executed by the **Impact Virtual Machine (VM)**, a stack-based VM for performing function (non-destructive) public state updates.
Impact programs are therefore a form of a "diff" between public states, and executing the program has the effect of "applying" the diff.
One of the goals of Impact is to minimize read/write contention between transactions.
The Impact `popeq` ("pop equal") instruction pops a value from the Impact stack and will fail during execution if the value is different from the expected one contained in the Impact program.
In this way, Impact execution can detect public-state mismatches.
Impact programs do not otherwise fail due to contention between transactions,
specifically intermediate computed values are not required to match exactly.(Can we rephrase this so it doesn't mention popeq specifically?)

### Standard Library Ledger-state Type Implementations

Compact ledger-state types are defined in the Compact standard library.
They are implemented by hand-written Impact code in
[compiler/midnight-ledger.ss](https://github.com/LFDT-Minokawa/compact/blob/main/compiler/midnight-ledger.ss).
This code is written in an embedded domain-specific language (DSL) defined by Scheme macros.

Importantly, the Compact compiler **does not** generate Impact code from a higher-level representation.
Impact code is simply hand-written in the standard library implementation which is built into the compiler.
For the compiler's JavaScript (JS) target, this Impact code is "assembled" JS calls to the so-called on-chain runtime,
which contains an embedded (off-chain) implementation of the Impact VM.
For the compiler's ZKIR target, this Impact code appears in the ZKIR circuit as public inputs.

### Custom Ledger-state Types

This CoIP proposes to add custom ledger-state types to Compact.
A contract or a library can include its own implementation of a ledger-state type.
To illustrate the idea, we show how a custom ledger-state type could be used to replace the built-in implementation of the `Counter` ledger-state type.

#### Ledger Cells

A [`Cell`](https://docs.midnight.network/compact/reference/ledger-adt#cellvalue_type)
in the ledger contains a Compact value.
Cells are implicit, the declaration `ledger c: T`, where `T` is a Compact type, implicitly introduces a cell containing a Compact value of type `T`.
Cells are initiliazed to the default value of their type, and they support `read`, `resetToDefault`, `write`, and `writeCoin` operations.
(`writeCoin` is **only** available when the Compact type `T` is `QualifiedShieldedCoinInfo`).

A cell storing a numeric value could be used as a counter.  For instance, a contract could declare:

```compact
ledger count: Cell<Uint<64>>;

export circuit incrementCount(amount: Uint<16>): [] {
  count.write(disclose(count.read() + amount as Uint<64>));
}
```

There is dedicated shorthand Compact syntax for the cell's `read` and `write` operations, but they are written out here for clarity.

This implementation contains a read/write contention hazard.
A transaction that calls `incrementCount` will call the read `read` on the cell, and this `read` requires the exact same value to be observed on-chain as was observed off-chain and placed into the proof's public input vector.
Therefore, if a pair of transactions each try to increment the counter starting from the same current public state, the first transaction to be accepted by the blockchain will succeed and write to the cell, while the second transaction will fail due to a public state mismatch on chain.

The standard library contains a `Counter` type that implements this `Uint<64>` cell type with non-contentive increment and decrement operations.
We show how this type could be replaced by a custom ledger-state type declaration.

#### Ledger-state Type Declarations

A contract can define a custom ledger-state type based on a ledger cell.
The keywords `ledger struct` are used to declare such a type
(both `ledger` and `struct` are already reserved words in Compact).
Compact code can be used to expose operations on the underlying cell:

```compact
ledger struct Counter {
  ledger c: Uint<64>;
  
  function read(): Uint<64> {
    return c.read();
  }
  
  function resetToDefault(): [] {
    c.resetToDefault();
  }
}
```

A `ledger struct` declaration is like a Compact `struct` declaration,
except that it introduces a new ledger-state type instead of a Compact structure type.

The body of a `ledger struct` declaration can declare ledger fields via `ledger` declarations.
For example, `Counter` above contains a single ledger cell.
Every `Counter` declared in the ledger introduces a fresh cell for that `Counter`.
The name `c` is in scope in the body of the `ledger struct` definition, but not outside of it.
A `Counter` does not give direct access to the underlying ledger cell.
Instead, operations on `Counter`, like `read` and `resetToDefault`, can have Compact code that redirects to the underlying ledger cell.
Operations are declared with the keyword `function`, which is already a reserved word in Compact.

### Inline Impact Code

The standard library's builtin `Counter` type has an `increment` operation that adds an
unsigned integer to the counter without observing (and thus committing) to the value off chain.
The hand-written Impact implementation in the standard library is this:

```scheme
(function update increment ([amount Uint16]) Void
  "Increments the counter by the given amount."
  ((idx [cached f-cached] [pushPath #t] [path f])
   (addi [immediate (rt-value->int amount)])
   (ins [cached #t] [n (length f)])))
```

Ever ledger operation is executed on the Impact VM with the VM's stack containing 
a **context** object, an **effects** object, and a **state** object.
The ledger operation can return a value (`increment` returns no value)
by ending with a `popeq` instruction, the returned value is the one popped from the VM's stack.
The operation should end with only three elements on the VM's stack: the context
(which is ignored after the operation, it is an input-only parameter to the operation),
a possibly new effects object, and a possibly new state object which are used as outputs
from the operation.

In the implementation above, the first instruction is `idxp` (`p` is the "push path" variant of `idx`).
This operation has an operand which is a **path** in the ledger giving the location of a `Counter`.
It consumes the top of stack value (the state in this case) and leaves a path and a value on the stack.
The path is aleft on the stack because this is `idxp` instead of `idx`.
The path is a sequence of stack elements which can be used to update the state.
After the `idxp` instruction, the stack contains the context, effects, the path to the counter in the ledger state, and the counter's value.
The second instruction `addi` has an operand that is an immediate unsigned integer value.
It consumes the value on top of the stack, and adds the operand to it, leaving the result on top of the stack.
After the `addi` instruction, the stack contains the context, effects, the path to the counter in the ledger state, and the incremented value.
The third instruction `insc` (`c` is the "cached" variant of `ins`) will insert the top of stack value
into the path under the top of stack.
It has an operand `n` which is the length of the path.
It will consume `n` plus one values from the stack, and produce a new updated state value.
After the `insc` instruction, the stack contains context, effects, and an updated state value.

Writing Impact code by hand is **hard**, due to its nature as a stack machine.
Programmers need to keep track of which values are on the stack in which order.
Comments showing the stack can help, but they are not checked for correctness.
It is easy to introduce errors due to extra values on the stack,
missing values on the stack, or the order of values on the stack.

#### Register Impact

This CoIP proposes a way that programmers can write inline **register Impact** code for a
virtual register machine
with an instruction set derived from Impact's in a systematic way.
The Compact compiler will tranform register Impact into (stack) Impact in a straightforward and
predictable way.

Inline (register) Impact code is written in `impact` block expressions.
An `impact` block has a body in braces.
The body is a comma separated sequence of strings with an optional trailing comma.
They are strings to signal that they are not Compact code and that they are parsed by their own parser according to their own grammar.

To support references to Compact expressions in scope, we introduce **template (string) literals**
a la JavaScript, along with **string interpolation** for Compact expressions in template literals.
Template literals are enclosed in backticks.
String interpolation expressions are introduced with a dollar sign and enclosed in braces.
The interpretation of Compact expressions appearing in interpolation expressions is defined below.

Template literals can **only** appear in Impact block expressions, they are not Compact expressions.

Register Impact has most of the same instructions as Impact, with the following changes (because there is no stack):

1. There is an unbounded number of named registers, programmers can freely introduce new register names.
2. Registers can contain Impact values or ledger paths.
3. There are builtin reserved registers `context`, `effects`, and `state`.
4. Input operands are always explicit, either a register name or an interpolated Compact expression.
5. Output operands are always explicit named registers, instructions can have multiple outputs.
6. There are no stack manipulation instructions like `pop`, `popeq`, `push`, `dup`, or `swap`.  They are unnecessary.
7. There is a `ret` ("return") instruction that can give a value for the inline Impact expression.  This actus like (stack) Impact's `popeq` instruction.  An inline Impact block with a `ret` instruction evaluates to the empty tuple value `[]`.

Without going into more explicit detail, we can write this in our `ledger strct` declaration:

```compact
ledger struct Counter {
  ledger c: Uint<64>;
  
  function increment(amount: Uint<16>): [] {
    impact {
      `val, path* := idxp state ${c}`,
      `newVal := addi val ${amount}`,
      `insc path* newVal`,
    }
  }
```

## Specification

This section specifies the inline Impact language.  It defines:

- **inline Impact blocks** containing embedded Impact code,
- **registers and register types**
- **interpolation and paths**
- **zippers**
- **control flow**
- a detailed **instruction reference**

### Inline Impact blocks

There is a new expression form in Compact, inline Impact blocks.
Syntactically, an inline Impact block looks like a structure creation expression, such as `S<T> { ... }`,
with the reserved word `impact` in place of the structure name.
It is not a structure creation expression, but it has the same precedence.

Inline Impact blocks are expressions and so they evaluate to a value.
They have a return type annotation after the keyword `impact`, which is a Compact type enclosed in angle brackets `<` and `>`.
Inline Impact blocks without a `ret` instruction evaluate to the empty tuple value `[]`, and so must have return type `[]`.
For convenience, an omitted return type annotation (no angle brackets after `impact`) is shorthand for `impact<[]>`.
That is, the return type for inline Impact blocks is **not inferred**.

Inline Impact blocks have a body enclosed in curly braces `{` and `}`.
The body is a sequence of inline Impact instructions, each terminated by a semicolon `;`.
The body is not Compact code: it is parsed by a separate parser for inline Impact.
Inline Impact uses the same conventions as Compact for identifiers, braces, semicolons, and comments.

Inline Impact bodies can contain **interpolations**, delimited by `${` and a matching `}`.
An interpolation contains Compact code.
Interpolations can **only** appear in inline Impact bodies, they are not Compact expressions.

An example of an inline Impact block is an AMM guard:

```compact
ledger reserveX: Uint<64>;
ledger reserveY: Uint<64>;

export circuit swap(dx: Uint<64>, dy: Uint<64>, X: Uint<64>, Y: Uint<64>): [] {
  // The circuit proves the bounds justify the price: dx*Y - dy*X >= dx*dy.
  assert(dx * Y >= dy * X + dx * dy, "the bounds do not justify the price");

  const inRange = impact<Boolean> {
    // The chain checks that the reserves are within the bounds.
    xHigh := lt ${disclose(X)}, ${reserveX};    // X < x
    yLow := lt ${reserveY}, ${disclose(Y)};     // y < Y
    outside := or xHigh, yLow;
    inside := neg outside;
    ret inside;

    // Then updates the reserves without recording them.
    x, zipx := idx ${reserveX};
    x := add x, ${disclose(dx)};
    ins zipx, x;
    y, zipy := idx ${reserveY};
    y := sub y, ${disclose(dy)};
    ins zipy, y;
  };
  assert(inRange, "the price has moved past the limit");
}
```

The rest of the specification explains the features used in the example, in detail.

The circuit `swap` exchanges `dx` of one asset for `dy` of another in a constant-product AMM.
Instead of proving the trade against the AMM's exact reserves, which would conflict with every other trade,
the circuit proves the trade is fair for any reserves within the bounds `X` and `Y`,
and a custom Impact guard checks on-chain that the reserves are within those bounds.

Like a built-in ledger operation, an inline Impact block runs twice:
off-chain, against a local copy of the ledger state, where its returned values are recorded in the transcript,
and on-chain, when the transaction is applied, where the same values are checked.

The block has type `Boolean` so it must evaluate to a `Boolean` value with the `ret` (return) instruction.

The first part of the block is the guard.
Names like `xHigh` and `inside` are registers.
They are not declared.
A register is introduced by assigning to it and its type is determined by its assignments.

Compact code enclosed in `${` and `}` is an interpolation.
Two kinds of interpolations are illustrated here.
`${disclose(X)}` contains a Compact expression that is evaluated off-chain, giving a value that is embedded in the Impact code.
`${reserveX}` refers to a ledger field.
It is not evaluated as Compact code.
The Impact code instead contains a **path** to the ledger field.
Unlike the value of `X`, which is computed once and embedded in the code,
the field is read each time the block runs: off-chain against the local copy of the ledger state, and on-chain against the actual state.

`lt a, b` is an Impact instruction that computes `a < b`, so `xHigh` is true when the reserve `x` is above its bound,
and `yLow` is true when the reserve `y` is below its bound.
`ret inside` gives the result of the Impact block expression.

The returned value is the only thing that this block records in the transaction's public transcript.
The transaction fails if `inside` has a different value on-chain than it had when the block was run off-chain.
So this swap conflicts with another transaction only if that transaction moves a reserve past one of its bounds.

The second part of the block updates the reserves.
`idx ${reserveX}` with two outputs **decomposes** the ledger state at the field `reserveX`.
The outputs are the field's current value in register `x`, and a **zipper** in register `zipx`.
The zipper is the ledger state with a **hole** where the field was.
`ins zipx, x` **plugs** the hole with a new value, updating the ledger.
The reserves are read and written both off- and on-chain, but their values are not recorded in the transcript, so they cannot cause conflicts.
If `sub` would make `y` negative, the transaction fails.

The final `assert` is an off-chain check of the value computed for `inRange`.
The on-chain check is the value recorded in the public transcript for the `ret` instruction.

### Registers and register types

Inline Impact code computes with **registers**, named by the programmer.
Registers are not declared: a register is introduced by assigning to it.
There is no limit on the number of registers.
Register names are Compact identifiers.
Inside inline Impact blocks, the names of the instructions in the instruction reference are reserved
and cannot be used as register names, and neither can the keywords `if`, `not`, `else`, and `is`.
These names are reserved only in inline Impact code.
They can still be used as identifiers in Compact code, including inside interpolations, which contain Compact code.

A register is a mutable variable.
It can be assigned more than once, but it must be assigned before it is used,
on every path through the code that reaches the use (see **control flow**).

Inline Impact code does not have direct access to the Impact VM's initial values: the ledger state, the call context, and the call's effects.
It reads and writes the ledger state through paths to ledger fields (see **interpolation and paths** and **zippers**).
It reads the context and effects only through ledger operations, such as those of `Kernel` (see **interpolation and paths**).

The placeholder `_` can be used in place of an output register to discard that output.
It is not a register: it has no type, and it cannot be used as an input.

Every register has a **type**, and the type has two parts.
The **kind** of a register is the kind of Impact value it holds: a cell, null, a map, an array, a bounded Merkle tree, or a zipper.
It is useful to think of each kind as a separate register file, like a processor's separate integer and floating point registers.

Registers hold Impact values, which are the representations of Compact's ledger ADTs.
For example, a Compact `Map` ledger field is represented by an Impact map,
and reading the field gives a map register.
A map register is not a Compact `Map`: the operations of the `Map` ledger ADT are not inline Impact instructions.

The **content type** describes what the value holds:

- a cell holds a value of a Compact type, such as `Uint<64>`;
- a map has a key type, which is a Compact type, and a value type, which is a register type, since map values can be containers;
- an array has a fixed length of at most 16, and a register type for each element (arrays can be heterogeneous);
- a bounded Merkle tree has a height;
- a zipper has a root, the container types of its frames, and the type of its **hole** (see **zippers**).

A register can also have a **union** type, such as a cell or null.
These come from reading a map or a Merkle tree, where the entry may be absent.
A union-typed register is used through a type test, which refines its type (see **control flow**).

A register's type is determined by all of the assignments to it, and they must agree.
For example, a register cannot hold a `Uint<64>` cell at one point and a `Boolean` cell at another,
or a cell at one point and a zipper at another.
Types come from the declared types of ledger fields, the Compact types of interpolations, and the result types of instructions.

Programmers rarely write register types.
They appear only as kinds in type tests, such as `if r is Null`, and as arguments to `new`.
The type language is mostly used in this specification and in the compiler's error messages.

[NOTES:

**Notation.**
The draft avoids a written syntax for register types.
If the instruction reference needs one, something like `Cell<Uint<64>>`, `Array<T1, ..., Tn>` and `BoundedMerkleTree<h>` would match Compact,
with a note that `Map` here is Impact's map, not Compact's ledger ADT.

**Taint.**
If taint is to be part of register types, it belongs here as a third part of the type.
Otherwise, a sentence pointing to wherever it's covered.

**Zipper roots.**
"A root" is vague.
We might say "the root it was decomposed from: the ledger state, or the hole of an enclosing zipper",
once the zipper section settles the nesting wording.

]

### Interpolation and paths

An interpolation contains Compact code, and there are two kinds of interpolation.
Each interpolation is entirely one kind or the other.

**Values.**
An interpolation that does not refer to ledger state is a Compact expression,
evaluated off-chain as part of the circuit, once, before the block runs.
Its value is embedded in the generated Impact code, so it is the same in both runs of the block.
It can have any Compact type, and it becomes a cell of that type.
An interpolated value appears in the transaction's public transcript,
so it is a disclosure point: a value derived from witness data must be wrapped in `disclose`.
Values are used as instruction operands, as in `add x, ${disclose(dx)}`, and as keys in paths.

**Ledger references.**
An interpolation that refers to ledger state is not evaluated as Compact code.
It denotes a location in the ledger state, called a **path**.
A path starts at a ledger field, and may continue with keys, such as `${balances[k]}`;
the keys are values, as above.
What happens at that location depends on how the interpolation is used:

- as an instruction operand, the location is read each time the block runs;
- as the operand of `idx` with two outputs, the location is decomposed (see **zippers**).

A ledger reference can also be a call to a ledger ADT operation, such as `${kernel.blockTime()}`.
The operation's Impact code is inlined into the block, and runs at that point in each run of the block.
Its result is not recorded in the transcript, unlike a call to the same operation in Compact code.
Its arguments are values, as above.

An interpolation cannot mix the two kinds.
For example, `${m[k] + x}` is an error, because `+` would need the value read from the ledger off-chain, before the block runs.
To combine them, use an instruction, as in `y := add ${m[k]}, ${x};`.

An interpolation cannot refer to registers.
Registers hold values computed when the block runs, and nothing computed in a block flows back into the circuit,
except the values returned by `ret`.

**Scope.**
A path must start at a ledger field that is in scope, under Compact's usual rules for ledger fields.
A block can read or decompose only locations it can name.

[NOTES:

Still open, or decided differently from the draft:

**`m[k]` or `m.lookup(k)`.**
The draft uses m[k], which we weren't sure about.
If we keep lookup, the path sentence changes, and we need to say that an indirection like m.lookup(k) denotes a location rather than an inlined call.

**In-place updates,** like `rem ${f}, ${k};` and `ins ${f}, ${k}, v;`, would be a third use of ledger references.
We discussed them, but didn't decide.
If we adopt them, they go in the list.

**Inlined update operations** such as `${counter.increment(1)}`.
We discussed writing them as instructions in their own right, but didn't settle it.
The draft mentions only reads.

**Writing.**
Which locations a circuit may decompose for writing, the ownership rule.
The draft says any location in scope.
If we adopt a restriction, for instance base-type fields only, it goes under Scope.

**Context accessors.**
The commitment that Kernel provides a read operation for every context field might belong here, or in the motivation or security material.

**"Before the block runs".**
With the two-run framing, values are evaluated off-chain as part of the circuit, and that evaluation isn't repeated on-chain.
The draft says "once, before the block runs" and "the same in both runs". Check that this reads correctly against how we describe the runs elsewhere.

]

### Zippers

A **zipper** is a value with a **hole** in it.
Inline Impact uses zippers to update the ledger state.

`idx` with two outputs **decomposes** a value along a path.
Its outputs are the value that was at the end of the path, and a zipper with a hole in that place.
`ins` **plugs** a zipper's hole with a value, rebuilding the value the zipper was decomposed from.
For example:

```
x, zipx := idx ${reserveX};
x := add x, ${disclose(dx)};
ins zipx, x;
```

decomposes the ledger state at the field `reserveX`, computes a new value, and plugs it into the hole, updating the ledger state.

A zipper is a sequence of **frames**, one for each key in the path.
Each frame is a container with a hole where the entry for its key was.
Each frame fits into the hole of the frame before it,
and the last frame's hole is the zipper's hole.
Plugging fills the last frame's hole, which completes that frame into a container,
which fills the hole of the frame before it, and so on, back to the first frame.

The frames are the containers along the path **as they were when the zipper was decomposed**.
So plugging a zipper rebuilds those containers, not the current ones.
This is the difference between a zipper and a path:
a path always refers to the current state, but a zipper's frames can belong to a state that has since changed.

A zipper's type records the types of its frames' containers and the type of its hole.
A value plugged into a zipper must have the hole's type.
In particular, plugging cannot change the representation of a ledger field.

Zipper registers can only be used by plugging them.
A zipper cannot be copied, returned with `ret`, or used as an operand of any other instruction,
and plugging a zipper uses it up.

**Nesting.**
A zipper is decomposed either from the ledger state, or from a value taken from an open zipper's hole.
Decomposing a value taken from a zipper's hole gives more frames, which fit inside that hole.
So the inner zipper must be plugged first: its frames complete the value that fills the outer zipper's hole.
Zippers form a stack, and are plugged in the reverse of the order they were decomposed in.

At most one zipper decomposed from the ledger state can be open at a time.
Two such zippers would be two sequences of frames whose first frames are copies of the same ledger state.
Plugging each would rebuild that state with only its own change, and the second would discard the first.

To update two locations that share a path prefix, decompose the prefix,
then decompose, update, and plug each location in turn, and finally plug the prefix.
To update two unrelated ledger fields, plug the first zipper before decomposing the second, as in the AMM example.

**Reading while a zipper is open.**
A block can read ledger locations while a zipper decomposed from the ledger state is open.
Nothing changes the ledger state until the zipper is plugged,
so the reads see the state as it was when the zipper was decomposed.

[NOTES:

Still to decide:

**Zippers that aren't plugged.**
Must a zipper be plugged exactly once on every path, or may the compiler plug the unchanged value where the code doesn't?
We lean towards exactly once, with an error naming the path that doesn't plug it.
The draft only says that plugging uses a zipper up.
The rule probably belongs here, with its interaction with `if` in the control-flow section.

**Discarding a zipper with `_`.*
`x, _ := idx ${f};` is effectively a plain read.
If that's allowed, it's worth one sentence, since it's the one way to "drop" a zipper without plugging it.

**Depth.**
A zipper on an n-step path occupies 2·n stack slots, which limits what's reachable below it.
That's mostly translation material, but it might deserve a forward reference here, since it's the main way programmers will hit the depth limit.

**"Reading while open".**
The last paragraph is correct, but since nothing changes the state until a plug, "as it was when decomposed" is the same as "the current state".
Say it only if we think readers would otherwise wonder.

]

### Control flow

Inline Impact has conditionals but no loops.
Impact's instructions can only jump forward, so a block's cost is bounded by its length.

A conditional has one of these forms, each with an optional `else` arm:

```
if c { ... }
if not c { ... }
if r is K { ... }
if r is not K { ... }
```

In the first two forms, `c` is a register of type `Boolean`.
In the last two, `r` is a register and `K` is one of the kinds `Cell`, `Null`, `Map`, `Array`, or `BoundedMerkleTree`.
These kind names are only special after `is`; elsewhere they are ordinary identifiers.
The test `r is K` checks only the kind of the value in `r`, not its content type.

The arms of a conditional are enclosed in braces, as in Compact, so there is no ambiguity about which `if` an `else` belongs to.
Conditionals can be nested.

**Definite assignment.**
A register must be assigned before it is used, on every path that reaches the use.
After a conditional, a register is assigned if it was assigned before the conditional, or in both arms.

**Refinement.**
Inside the arms of a type test, the type of the tested register is **refined**.
For example, if `e` has the union type of a `Uint<64>` cell or null:

```
if e is Cell {
  e := add e, ${1};    // error: e cannot be assigned here
  x := add e, ${1};    // e is a Uint<64> cell
} else {
  ...                  // e is null
}
```

A refined register cannot be assigned inside the arm that refines it.
Outside the conditional, the register has its original type.

**Returning.**
A `ret` instruction cannot appear inside a conditional.
A `ret` is checked on-chain only if it runs on-chain,
and if the on-chain run took a different arm than the off-chain run,
the value recorded off-chain would never be checked.
To return a value that depends on a condition, assign it to a register in both arms and `ret` the register after the conditional.

**Zippers.**
The same zippers must be open at the end of both arms of a conditional.
A zipper decomposed inside an arm must be plugged in that arm,
and a zipper that was open before the conditional must be plugged in both arms or in neither.

[NOTES

Open points:

**Immediate conditions.**
Should if `${b} { ... }` be allowed?
We suggested disallowing it, since a condition known off-chain is better written as a Compact `if` around the block, which costs nothing on-chain when the branch isn't taken.
If we agree, add a sentence after "c is a register of type Boolean".

**else if.**
Compact allows `else if` chains.
With braces required on arms, we could allow `else if ...` as shorthand for `else { if ... }`, keeping C-like conventions, or require the braces.
Either way, it's worth stating.

**The cost of an else-less if.**
`if c { ... }` with no else costs an extra `neg`, because Impact's branch skips only when its condition is true, while `if not c { ... }` doesn't.
That's translation material, but a non-normative note here would help programmers choose the cheaper form.

**Plugging on every path.**
If zippers must be plugged exactly once on every path, the zipper paragraph's last sentence follows from that, and could say so.

]

### Instruction reference

These rules apply to every instruction:

- **Names.** Instructions use the names of Impact's opcodes, without the variants that only select an encoding.
  Impact's names are kept except where they describe the stack.
- **Operations, not encodings.** Each instruction names an operation.
  The compiler chooses its Impact encoding, for example `addi` or `add`, `idx` or `idxpc`.
- **Operand order.** Operands are written in their natural order: `sub a, b` computes a − b.
- **Immediates.** Any input operand can be an interpolated value, `${...}`, instead of a register.
- **Failure.** If an instruction fails, the transaction fails.
- **Execution.** Every instruction is executed, even if its outputs are never used.
  An instruction can be written only for its check, such as a `sub` that fails if a value is too small.

#### Assignment

```
r := a;
```

`a` is a register or an interpolated value.
Assignment copies `a` into `r`, and `r` gets the type of `a`.
*Encoding:* an interpolated value is pushed with `push`, or with `pushs` if it can reach the ledger state;
a copy is a `dup`, or nothing if `a` is not used again.

#### Arithmetic and comparison

```
r := add a, b;
r := sub a, b;
```

`a` and `b` are unsigned integers of at most 64 bits, and `r` is a `Uint<64>`.
`add` computes a + b, and `sub` computes a − b.
*Fails* if the result is negative or at least 2⁶⁴.
Note that the result is a `Uint<64>`, whatever the types of `a` and `b`.
*Encoding:* `addi` or `subi` if `b` is an interpolated value whose type fits in 32 bits
(for `add`, if either operand is), otherwise `add` or `sub`, with a `push` for an interpolated operand.

```
r := lt a, b;
```

`a` and `b` are `Uint<64>`, and `r` is a `Boolean`.
`lt` computes a < b.

```
r := eq a, b;
```

`a` and `b` have the same type, and `r` is a `Boolean`.
`eq` computes whether `a` and `b` are equal.
The type of `a` and `b` must be one whose values serialize to at most 64 bytes.

#### Logic

```
r := and a, b;
r := or a, b;
r := neg a;
```

The operands and `r` are `Boolean`s.
`and` and `or` combine values that have already been computed: they do not short-circuit.
To skip computing an operand, use a conditional:

```
if a {
  b := lt x, ${bound};    // computed only when a is true
  r := b;
} else {
  r := a;                 // false
}
```

`neg` is boolean negation (not unary minus); its name is inherited from Impact.

#### Containers

```
r := size m;
```

`m` is a map, and `r` is a `Uint<64>`: the number of keys with non-null values.

```
r := member m, k;
```

`m` is a map, `k` has the map's key type, and `r` is a `Boolean`: whether `k` has a non-null value in `m`.
Note that `member` does not count as a visit for caching.

```
r := new K;
```

`K` is `Map<...>` **(open: how the key and value types are written)**, `Array<n>` with n ≤ 16, or `BoundedMerkleTree<h>`.
`new` creates an empty map, an array of `n` nulls, or a blank tree.

```
r := S(a1, ..., an);    (open: syntax)
```

Constructs a value of the Compact struct or tuple type `S` from pieces `a1` to `an`.
Each piece must have the type of a part of `S`, and together the pieces must make up `S` in order.
For example, for `[[a, b], [c, d]]` the pieces can be `a, b, c, d`, or `[a, b], [c, d]`, or `a, b, [c, d]`, but not `a, [b, c], d`.
*Encoding:* `concat`, with each bound computed from the types.

```
r := root t;
```

`t` is a bounded Merkle tree, and `r` is a `MerkleTreeDigest`: the tree's root.

#### Ledger access and zippers

```
r := idx P;
r, z := idx P;
r := idx c, k1, ..., kn;
r, z := idx c, k1, ..., kn;
```

`P` is a path (a ledger reference), or `c` is a register holding a container and `k1` to `kn` are keys.
`idx` reads the value at that location into `r`.
With a second output, it also decomposes the location, giving a zipper `z` (see **zippers**).
The type of `r` depends on the container:

- for a map, the value type or null, since the key may be absent;
- for an array, the element's type; a register key is allowed only for arrays whose elements all have the same type;
- for a bounded Merkle tree, a leaf hash or null.

*Fails* if an array index is out of range, or a tree index is at least 2^h.
*Encoding:* `idx`, `idxc`, `idxp`, or `idxpc`, choosing the cached variants only when the compiler can show the nodes are cached.
Interpolated keys are embedded in the instruction, and register keys are taken from the stack.
Paths longer than 16 keys are split into several instructions.

```
ins z, v;
r := ins z, v;
r := ins c, k1, ..., kn, v;
```

The first two forms plug the zipper `z` with `v`.
If `z` was decomposed from the ledger state, plugging it updates the ledger state, and there is no output.
Otherwise, `r` is the value `z` was decomposed from, rebuilt.
The third form inserts `v` into the container `c` at the given keys, giving the new container.
`v` must have the type of the hole, or of the container's entry.
A value derived from the call context or effects by an operation that is not size-bounded cannot be written to the ledger state.
*Fails* if an array index is out of range, or a tree index is at least 2^h.
*Encoding:* `ins` or `insc`, with zippers longer than 15 levels plugged by several instructions.

```
r := rem c, k;
```

`c` is a map or a bounded Merkle tree.
For a map, `rem` removes the key `k`, and does nothing if it is absent.
For a tree, it clears the leaf at index `k`.
*Fails* if a tree index is at least 2^h.
*Encoding:* `rem` or `remc`.

#### Results and events

```
ret a;
```

Returns `a` as the result of the block, or as part of it.
`ret` cannot appear inside a conditional.
A block can have several `ret`s, which together return the block's result type, in order:
each returns a part of the type, and together the parts make up the type, as for construction above.
*Encoding:* `popeq`.

```
log a;
```

Emits `a` as an event.
Logged values are public.
*Fails* if `a` is too large to log.

### Impact instructions not in inline Impact

Some Impact instructions have no inline Impact equivalent.
Most of them manage the stack or control flow, which the compiler takes care of,
or select an encoding of an operation that inline Impact names once.

| Impact | In inline Impact |
| --- | --- |
| `push`, `pushs` | Assignment and interpolated values |
| `pop` | Registers that are no longer used, and `_` |
| `dup`, `swap` | Chosen by the compiler |
| `popeq`, `popeqc` | `ret` |
| `branch`, `jmp` | Conditionals |
| `type` | Type tests in conditionals: `if r is K` |
| `addi`, `subi` | `add` and `sub` with an interpolated operand |
| `idxc`, `idxp`, `idxpc` | `idx` |
| `insc` | `ins` |
| `remc` | `rem` |
| `concat`, `concatc` | Construction |
| `noop` | None |
| `ckpt` | None: use `kernel.checkpoint()` between blocks |

**The stack.**
Inline Impact code uses registers, so there is no stack to manage.
The compiler pushes interpolated values, duplicates and reorders values, and drops values that are no longer used.
It chooses between `push` and `pushs` by whether the value can reach the ledger state.
`popeq` is replaced by `ret`, since there is no stack to pop from.

**Control flow.**
Conditionals compile to `branch` and `jmp`, with the jump distances computed by the compiler.
Type tests in conditionals compile to `type`.

**Encodings.**
The cached variants of `idx`, `ins`, and `rem`, and the `p` variants of `idx`, are encodings of the same operations.
The compiler chooses a cached variant only when it can show the data is cached,
and chooses a `p` variant when `idx` has a zipper output.
`addi` and `subi` are encodings of `add` and `sub` with a small constant operand.
The cached flags of `popeqc` and `concatc` have no effect in the VM.

**`noop`.**
`noop` does nothing.
It is only used by the prover, to keep the shape of a transcript fixed when part of a circuit is not executed.

**`ckpt`.**
`ckpt` divides a transcript into segments that succeed or fail separately.
A block cannot have values in registers or open zippers across a checkpoint, so a checkpoint goes between two blocks.

## Rationale

Explain the design decisions that were made and the reasons behind them.

## Backwards Compatibility

Describe how the proposed solution affects existing systems, applications, and
users.  Is it a breaking change?

## Security Implications

Analyze the potential security implications of the proposed change.  Are there
any new attack vectors or vulnerabilities introduced?  How will they be
mitigated.

## How to Teach This

Explain how to teach users, including both new and experienced ones, how to use
the CoIP in their own work.

## Implementation

Discuss how the proposed change could be implemented.  What parts of the Compact
toolchain or the blockchain environment will need to be modified?  What are the
dependencies, if any?

Provide a link to a reference implementation, if there is one, and describe any
limitations.

## Rejected Ideas

Describe other ideas that were considered and explain why they were ultimately
not adopted.

## References

Link to relevant related work, such as research papers or similar features in
other contexts.

## Acknowledgements

Acknowledge non-authors who helped with the CoIP.

## Copyright

All contributions submitted in this CoIP must be licenced under the Apache
License, version 2.0.  Include the paragraph below.

This CoIP is licensed under [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).

## Footnotes

If necessary, include footnotes in the CoIP text using GitHub's footnote
syntax[^1].  Keep the footnote heading at the bottom of the document.

[^1]: See the [GitHub Markdown guide](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#footnotes).

