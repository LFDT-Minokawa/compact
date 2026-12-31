# Compact Test Contracts

This package contains self-contained Compact semantic fixtures. Each fixture
directory owns its Compact source and the tests that declare whether that source
should pass or fail at compile time or runtime.

## Fixture Layout

```text
test-contracts/
  primitives/
    bytes/
      slice/
        basic/
          bytes_slice_basic.compact
          compile.pass.test.ts
          runtime.pass.test.ts
```

Test expectations are intentionally visible from file names:

- Compile pass: `compile.pass.test.ts` expects the colocated `.compact` file to compile.
- Compile fail: `compile.fail.test.ts` expects the colocated `.compact` file to fail compilation: the compiler must exit with 255 (a compile error, not an internal error) and generate no files.
- Runtime pass: `runtime.pass.test.ts` expects the generated contract to execute successfully.
- Runtime fail: `runtime.fail.test.ts` expects runtime execution to throw.

Each fixture directory must contain exactly one `.compact` file. Runtime tests
require a matching `compile.pass.test.ts` file in the same fixture directory.

## Execution Model

Vitest only loads `compact-test-orchestrator.test.ts`. That orchestrator
discovers fixture files, registers compile tests, and lets each runtime test
await its own cached compile prerequisite before importing generated artifacts.

This keeps compilation visible as part of the test suite while allowing runtime
tests to type against generated `Contract` imports for hover and
go-to-definition. Fixtures under a `slow/` path segment still run by default,
but their compile work runs exclusively so expensive proving-key generation does
not race other compiler jobs. Because a slow fixture can wait for other
compiles before its own starts, its tests get 10 minutes for each compile it
may wait behind instead of the usual `testTimeout`. That is at most
`maxConcurrency` compiles, the number of tests Vitest runs at once.

## Shared Harness

Helpers that several fixtures share live under `support/`, outside the fixture
tree, and are imported through a path alias. The crypto fixtures use
`@test/crypto` (`support/crypto/`) for hex conversion, the known-answer test
driver, the `Bytes<N>` width sweep, and the vendored Wycheproof and
ethereum/tests vectors; see `support/crypto/README.md`. The serialization
fixture uses `@test/serialization` (`support/serialization/`) to read the
conformance cases and turn their types and values into Compact source and JS
values. The proof verification fixtures use `@test/inner-proofs`
(`support/inner-proofs/`) to read real inner proofs copied from the runtime,
whose keys they find through `--compact-path`; see
`support/inner-proofs/data/README.md`. A new alias needs an
entry in both `vitest.config.ts` and the `paths` block of `tsconfig.json`.

## Compile Tests

Compile tests export metadata through `defineCompileTest`:

```ts
import { defineCompileTest } from '@test/compact-test';

export default defineCompileTest(import.meta.url);
```

A fixture whose contract needs non-default compiler flags declares the extra
flags with `compilerArgs`. They are passed ahead of the contract and output
paths for every compiler invocation of that fixture, including the `yarn lint`
artifact preparation run:

```ts
export default defineCompileTest(import.meta.url, {
    compilerArgs: ['--no-communications-commitment'],
});
```

A fixture whose runtime test does not need the circuit's own keys can skip
generating them with `generateKeys: false`, which adds `--skip-zk` to the
compile. Use it only where generating the keys is slow and another fixture
already generates keys for a circuit of the same shape, since the compile test
then no longer covers key generation and the key checks below are skipped:

```ts
export default defineCompileTest(import.meta.url, {
    compilerArgs: ['--feature-ledger-10'],
    generateKeys: false,
});
```

For compile-fail fixtures, include the diagnostic that proves the expected
failure happened:

```ts
export default defineCompileTest(import.meta.url, {
    expectedError: /expected tuple\/vector spread expression/,
});
```

## Runtime Tests

Runtime tests statically import the generated contract path for their fixture
and export metadata through `defineRuntimeTest`:

```ts
import { expect } from 'vitest';

import type { Contract } from './.build/contract/index.js';
import { createTestContract, defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract>(
    import.meta.url,
    async (Contract) => {
        const { contract, ctx } = await createTestContract(Contract);
        const result = (await contract.circuits.bytes_slice_basic(ctx)).result;

        expect(Array.from(result)).toEqual([5]);
    },
);
```

A contract whose constructor takes parameters receives them as the fourth
argument of `createTestContract`, after the witnesses and private state:

```ts
const { contract, ctx } = await createTestContract(Contract, {}, undefined, [
    [1n, 2n, 3n],
]);
```

The callback's second argument is the generated `pureCircuits` record. A
contract whose circuits are all pure exposes nothing on the contract instance,
so such a fixture reads them straight off `pureCircuits` and never calls
`createTestContract`:

```ts
import type { Contract, PureCircuits } from './.build/contract/index.js';
import { defineRuntimeTest } from '@test/compact-test';

export default defineRuntimeTest<typeof Contract, PureCircuits>(
    import.meta.url,
    (_Contract, pure) => {
        expect(pure.hashBytes32(input)).toEqual(digest);
    },
);
```

A fixture compiled for ledger 10 passes `--feature-ledger-10` in its compile
test's `compilerArgs`. Its generated code imports
`@midnightntwrk/compact-runtime-v2` instead of `compact-runtime-v1`, so its
runtime test creates the contract with `createLedger10TestContract`, which takes
the same arguments as `createTestContract`. The two runtimes' contexts come from
different on-chain runtimes and cannot be mixed:

```ts
// compile.pass.test.ts
export default defineCompileTest(import.meta.url, {
    compilerArgs: ['--feature-ledger-10'],
});

// runtime.pass.test.ts
const { contract, ctx } = await createLedger10TestContract(Contract);
```

The generated type import is valid during local typechecking because
`yarn lint` prepares runtime fixture artifacts before running
`tsc --noEmit`. Runtime execution imports the generated `Contract` value from
the fixture `.build/` directory after the matching compile test has completed,
then passes it to the fixture callback.

## Generated Artifacts

The runner writes generated output under each fixture's local `.build/`
directory. It removes stale output before compiling each selected fixture, then
reuses that output for the matching runtime test.

After the suite finishes, artifacts for selected fixtures whose tests passed are
deleted. Artifacts for fixtures with unexpected failures are preserved for
debugging, including failed runtime imports, failed runtime assertions, and
unexpected compile results. Expected failures that pass, such as
`compile.fail.test.ts`, are cleaned up like any other passing fixture.

Set `COMPACT_TEST_KEEP_ARTIFACTS=1` to preserve passing fixture artifacts during
local debugging:

```sh
COMPACT_TEST_KEEP_ARTIFACTS=1 yarn test primitives/bytes/slice/basic/runtime.pass.test.ts
```

## Commands

Run this from the repository root — it is what CI runs, and the only command
that needs no setup first:

```sh
./test-contracts/test.sh
```

The wrapper enters the `.#test-contracts` Nix shell, links the two runtimes that
shell provides, installs this package with Corepack/Yarn, and runs the fixtures
with the Nix-built `compactc`.

Once it has run once, the per-fixture commands work from this package directory,
because the symlinks it created are still there:

```sh
yarn lint
yarn test
yarn test primitives/bytes/slice/basic/runtime.pass.test.ts
```

`yarn test` runs all fixtures. Non-option arguments are treated as
fixture or test-file path filters. Selecting a runtime test also selects its
compile prerequisite, so a runtime-only filtered run still compiles the fixture
inside Vitest before importing the generated contract value.

`yarn lint` prepares generated imports with `--skip-zk`; `yarn test` uses full
compiler runs so compile tests still cover proving-key generation, except for
fixtures that set `generateKeys: false`. Compile hang protection is owned by
Vitest and CI through `testTimeout` in `vitest.config.ts`, and through
`slowCompileTimeoutMs` in `compact-test-orchestrator.test.ts` for `slow/`
fixtures.

After each successful compile that generates keys, `yarn test` also checks the
keys in `keys/` (`generated-keys.ts`). Every circuit that `contract-info.json`
marks `proof: true` must have a `.prover` and a `.verifier` file. Each file must
start with its `midnight:` header and have data after it. The ledger library of
the runtime the contract was compiled for (`ContractOperation`, re-exported by
`@midnightntwrk/compact-runtime-v1`, or by `compact-runtime-v2` for a fixture
compiled with `--feature-ledger-10`) must be able to read the verifier key. The
files must also match their size and hash in `contract-manifest.json`, and the
verifier key must match the contract's `expectedVk`. No proof is made, so a
well-formed key with wrong data still passes. A compile without `zkir-v3` on
`PATH` (`zkir-v4` for ledger 10) writes no keys, so it fails this check.

## The Linked Runtimes

The package links two runtimes, each through a symlink the wrapper creates:

| Package                             | Symlink               | Override variable        | Used by                                      |
| ----------------------------------- | --------------------- | ------------------------ | -------------------------------------------- |
| `@midnightntwrk/compact-runtime-v1` | `.compact-runtime`    | `COMPACT_RUNTIME_PKG`    | the default fixtures                         |
| `@midnightntwrk/compact-runtime-v2` | `.compact-runtime-v2` | `COMPACT_RUNTIME_V2_PKG` | fixtures compiled with `--feature-ledger-10` |

By default the wrapper links the Nix-built runtimes the `.#test-contracts`
shell provides, substituted from the cache. To test against the working-tree
runtime instead, set its override variable when calling the wrapper. A relative
path is resolved from the directory you call it from:

```sh
COMPACT_RUNTIME_V2_PKG=runtime/compact-runtime-v2 ./test-contracts/test.sh
```

The shell sets both variables itself, so the wrapper carries your values across
`nix develop` under other names. It prints the runtime it linked for each
package before it runs anything. An override must name a working tree under
`../runtime` or a Nix-built package; `yarn test` refuses anything else (see
below).

After a wrapper run, you can also relink a runtime by hand and run `yarn test`
from this directory. `node_modules` reaches each runtime through its symlink, so
no reinstall is needed:

```sh
ln -sfn ../runtime/compact-runtime-v2 .compact-runtime-v2
yarn test stdlib/list
```

The next wrapper run puts both symlinks back.

Generated contracts typecheck against their runtime's own declarations. Nothing
local stands in for them, so a compiler change that makes generated code
reference a new runtime type is caught here, and both linked runtimes must be
built — the wrapper checks each for `dist/index.d.ts` and, if one is missing,
stops with a message naming the path and the command that builds it. The Nix
packages always are built. A working tree under `../runtime` is only built once
`npm run build` has run there, which needs the `.#runtime` shell for Chez. That
shell installs the dependencies of both runtimes, so from the repository root:

```sh
nix develop .#runtime --command bash -c "cd runtime/compact-runtime-v1 && npm run build"
nix develop .#runtime --command bash -c "cd runtime/compact-runtime-v2 && npm run build"
```

A working tree built before its version was last bumped fails every runtime
test with `Version mismatch: compiled code expects …`; rebuild it.

`yarn test` checks the same thing before it starts: both
`node_modules/@midnightntwrk/compact-runtime-v1` and `compact-runtime-v2` must
resolve to a Nix-built package or to the working tree under `../runtime`, and
each must have its `main` file.
