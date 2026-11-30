# Inner proof fixtures

Real inner proofs for `runtime/test/inner-proof-check.test.ts`, which runs zkir's
`checkInnerProof` on them through `prepareVerification`.

The files are copied unchanged from `zkir/tests/assets/` in midnight-zkir at commit
`80c4e2891b799f077662ca0a9b1b7f2e9b87ecde`, where `zkir/tests/external_artifacts.md`
describes how they were made.

- `cred_ledger` is a proof with five public inputs.
- `ivc_ledger` is a proof whose instance is two values followed by the accumulator it
  carries.

In each directory, `vk_ledger.bin` is the verifying key behind a one-byte tag that key
files no longer carry, so the test drops it. `instance.hex` holds one public input per
line, as little-endian bytes. `proof.bin` is the proof.
