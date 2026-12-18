# Inner proof fixtures

Real inner proofs for `runtime/compact-runtime-v2/test/inner-proof-check.test.ts`, which runs zkir's `verifyProof`
on them through `prepareVerification`. The compiler tests in `compiler/test.ss` use them too, through
`test-center/inner-proofs.ts`: they compile contracts against these keys and check that the inner
proofs a circuit records are the ones its ZKIR verifies. They rely on 123 being the `scalar`
proof's public input, and on the two keys taking differently shaped proofs.

- `scalar` is a proof with one public input.
- `recursive` is a proof that verifies the `scalar` one, so its instance is that public input
  followed by the accumulator it carries.

In each directory, `key.verifier` is the verifying key as midnight-zk-stdlib 3 writes it
(`MidnightVK::write` with `SerdeFormat::Processed`), the form ZKIR 4 reads and the one a
`.verifier` file named by `prepareVerification` must have. `instance.hex` holds one public input
per line, as a hex number. `proof.bin` is the proof.

## Regenerating

The proofs are made against the Midnight SRS, since that is what compact-runtime checks a proof
against. `runtime_fixtures.rs` here is a test of midnight-zkir that writes them, reusing that
suite's relations. In a checkout of the midnight-zkir tag `flake.nix` pins (`zkir-4.0.0-rc.2`
when these were made):

```sh
cp <compact>/runtime/compact-runtime-v2/test/fixtures/inner-proofs/runtime_fixtures.rs zkir/tests/
MIDNIGHT_SRS_DIR=<directory holding bls_midnight_2p4 to bls_midnight_2p17> \
FIXTURE_DIR=<compact>/runtime/compact-runtime-v2/test/fixtures/inner-proofs \
  cargo test --release -p midnight-zkir --test runtime_fixtures -- --ignored --nocapture
```

The keys come out the same on every run. The proofs do not, since proving is randomized, and
`recursive/instance.hex` changes with them, because the accumulator it carries is derived from
the `scalar` proof.
