# Inner verifying key fixtures

Files named by `prepareVerification` in the compiler tests in `compiler/test.ss`, which find them
through `--compact-path`.

- `testfile.verifier` is a placeholder, not a real key. The compiler reads a key's bytes at
  compile time and embeds them in the circuit without parsing them; only `zkir` parses them, and
  the tests that use this file never reach `zkir`. Keeping it short keeps the expected ZKIR in the
  tests readable. The tests that run circuits on real proofs use the runtime's keys in
  `runtime/compact-runtime-v2/test/fixtures/inner-proofs` instead.
- `empty.verifier` is empty, which `prepareVerification` rejects.
- `symlink.verifier` is a symbolic link to `testfile.verifier`, which `prepareVerification`
  rejects: a key file must not be a symbolic link.
