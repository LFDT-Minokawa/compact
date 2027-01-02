<!--
This file is part of Compact.
Copyright (C) 2026 Midnight Foundation
SPDX-License-Identifier: Apache-2.0
-->

# Inner proofs

Copied verbatim from
`runtime/compact-runtime-v2/test/fixtures/inner-proofs/`, as of commit
`9369729d` (2026-12-08); see the README there for what they are and how they
are made. Read by [`../index.ts`](../index.ts), and compiled against through
`--compact-path support/inner-proofs/data`.

- `scalar` is a proof with one public input, 123.
- `recursive` is a proof that verifies the `scalar` one, so its instance is 123
  followed by the accumulator it carries.

In each directory, `key.verifier` is the verifying key, `proof.bin` the proof,
and `instance.hex` its public inputs, one per line as a hex number. The three
files of a directory belong together: a proof holds only for its own key and
instance.

## Updating

The runtime's proofs change whenever they are regenerated, since proving is
randomized, and so does `recursive/instance.hex`. These copies stay valid
until zkir changes the form of its keys or proofs, at which point the fixtures
that use them fail. Then copy all six files again from the runtime, after
regenerating them there, and update the commit and checksums here.

| file                     | SHA-256                                                            |
| ------------------------ | ------------------------------------------------------------------ |
| `scalar/key.verifier`    | `eff57b4a1b96057318b457d5cd4af9c58c797c802736a55eb990914955b8f334` |
| `scalar/proof.bin`       | `820069c5210481ef8fd164dd862dcfe6f23dfc47f39463e45cdf035fc8cd0679` |
| `scalar/instance.hex`    | `17e2c3f7d74ed4fe5ffcf202019dce2433c97dadae9d147a7374526ac43507dd` |
| `recursive/key.verifier` | `bfce67d75954c409c8dd85773ea98bbb45857598ad7fd57391ed66eb0c59ac6d` |
| `recursive/proof.bin`    | `c1741db2592eec1bedc16c334a0ea84e2cdfd165c6fb1f81832b000c9c65d0db` |
| `recursive/instance.hex` | `941c28ab7b85b8f0bed944e6b34a5042a85c4235ee1c6b344ef6ca304e9834a2` |
