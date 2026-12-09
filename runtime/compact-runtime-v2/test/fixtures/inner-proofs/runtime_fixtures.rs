// This file is part of Compact.
// Copyright (C) 2026 Midnight Foundation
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

//! Writes the inner proofs compact-runtime's `inner-proof-check.test.ts` checks.
//!
//! A test of midnight-zkir, not of Compact: copy it to `zkir/tests/` in a checkout of the
//! midnight-zkir tag Compact pins and run it there (see the README beside the fixtures). It
//! reuses that suite's relations, but proves against the Midnight SRS rather than the suite's
//! generated one, since that is what compact-runtime checks a proof against.
//!
//! `MIDNIGHT_SRS_DIR` holds the `bls_midnight_2p<k>` files; `FIXTURE_DIR` receives two
//! directories, each with `key.verifier`, `instance.hex` and `proof.bin`:
//!   * `scalar`: a proof with one public input;
//!   * `recursive`: a proof that verifies the `scalar` one and carries the accumulator that
//!     defers, as the last fields of its instance.

#[path = "common/verify_proof.rs"]
mod verify_proof_common;

use std::fs;
use std::path::{Path, PathBuf};

use midnight_circuits::hash::poseidon::PoseidonState;
use midnight_circuits::instructions::{AssignmentInstructions, PublicInputInstructions};
use midnight_circuits::types::{AssignedBit, AssignedNative};
use midnight_curves::Fq;
use midnight_proofs::circuit::{Layouter, Value};
use midnight_proofs::plonk;
use midnight_proofs::utils::SerdeFormat;
use midnight_zk_stdlib::{
    KZG, MidnightVK, Relation, ZkStdLib, ZkStdLibArch, optimal_k, prove, setup_pk, setup_vk,
};
use midnight_zkir::ir_instructions::prepare_verification::{
    prepare_verification_incircuit, prepare_verification_offcircuit, verify_offcircuit,
};
use transient_crypto::proofs::{ParamsProver, ParamsVerifier};
use verify_proof_common::{SingleScalarRelation, test_rng};

fn dir(var: &str) -> PathBuf {
    PathBuf::from(std::env::var(var).unwrap_or_else(|_| panic!("set {var}")))
}

fn srs_file(k: u32) -> fs::File {
    let path = dir("MIDNIGHT_SRS_DIR").join(format!("bls_midnight_2p{k}"));
    fs::File::open(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

fn blob(vk: &MidnightVK<KZG>) -> Vec<u8> {
    let mut bytes = Vec::new();
    vk.write(&mut bytes, SerdeFormat::Processed).expect("serialize key");
    bytes
}

/// One field per line, as a `0x` hex number.
fn write_fixture(name: &str, key: &[u8], instance: &[Fq], proof: &[u8]) {
    let out = dir("FIXTURE_DIR").join(name);
    fs::create_dir_all(&out).expect("create fixture directory");
    let hex: String = instance
        .iter()
        .map(|field| {
            let mut bytes = field.to_bytes_le();
            bytes.reverse();
            format!("0x{}\n", const_hex::encode(bytes))
        })
        .collect();
    let write = |file: &str, bytes: &[u8]| fs::write(Path::new(&out).join(file), bytes).expect(file);
    write("key.verifier", key);
    write("instance.hex", hex.as_bytes());
    write("proof.bin", proof);
    println!("{name}: {} key bytes, {} public inputs, {} proof bytes", key.len(), instance.len(), proof.len());
}

/// Verifies a [`SingleScalarRelation`] proof in-circuit, and exposes the accumulator that
/// defers as the rest of its own instance. As `RecursiveRelation` in `verify_proof_e2e.rs`.
#[derive(Clone)]
struct RecursiveRelation {
    inner_vk: Vec<u8>,
}

impl Relation for RecursiveRelation {
    type Instance = Vec<Fq>;
    type Witness = Vec<u8>;
    type Error = plonk::Error;

    fn format_instance(instance: &Vec<Fq>) -> Result<Vec<Fq>, plonk::Error> {
        Ok(instance.clone())
    }

    fn circuit(
        &self,
        std_lib: &ZkStdLib,
        layouter: &mut impl Layouter<Fq>,
        instance: Value<Vec<Fq>>,
        witness: Value<Vec<u8>>,
    ) -> Result<(), plonk::Error> {
        let x: AssignedNative<Fq> = std_lib.assign(layouter, instance.map(|fields| fields[0]))?;
        std_lib.constrain_as_public_input(layouter, &x)?;
        let on: AssignedBit<Fq> = std_lib.assign_fixed(layouter, true)?;
        let acc =
            prepare_verification_incircuit(std_lib, layouter, &self.inner_vk, &[x], witness, &on)?;
        let bls = std_lib.bls12_381();
        acc.constrain_as_public_input(layouter, bls, bls.scalar_field_chip())
    }

    fn used_chips(&self) -> ZkStdLibArch {
        ZkStdLibArch {
            poseidon: true,
            bls12_381: true,
            nb_range_check_groups: 1,
            ..Default::default()
        }
    }

    fn write_relation<W: std::io::Write>(&self, writer: &mut W) -> std::io::Result<()> {
        writer.write_all(&(self.inner_vk.len() as u64).to_le_bytes())?;
        writer.write_all(&self.inner_vk)
    }

    fn read_relation<R: std::io::Read>(reader: &mut R) -> std::io::Result<Self> {
        let mut len = [0u8; 8];
        reader.read_exact(&mut len)?;
        let mut inner_vk = vec![0u8; u64::from_le_bytes(len) as usize];
        reader.read_exact(&mut inner_vk)?;
        Ok(RecursiveRelation { inner_vk })
    }
}

#[test]
#[ignore = "writes fixtures; run on purpose, with MIDNIGHT_SRS_DIR and FIXTURE_DIR set"]
fn write_runtime_fixtures() {
    let mut rng = test_rng();
    // Any SRS file serves a verifier; the smallest is what compact-runtime bundles.
    let verifier = ParamsVerifier::read(srs_file(4)).expect("verifier parameters");

    let scalar = SingleScalarRelation;
    let k = optimal_k(&scalar);
    let srs = ParamsProver::read(srs_file(k)).expect("prover parameters");
    let scalar_vk = setup_vk::<_, KZG>(srs.as_ref(), &scalar);
    let scalar_pk = setup_pk(&scalar, &scalar_vk);
    let scalar_key = blob(&scalar_vk);
    let statement = Fq::from(123);
    let scalar_instance = SingleScalarRelation::format_instance(&statement).expect("instance");
    let scalar_proof =
        prove::<SingleScalarRelation, PoseidonState<Fq>, KZG>(srs.as_ref(), &scalar_pk, &scalar, &statement, (), &mut rng)
            .expect("scalar proof");
    verify_offcircuit(&verifier, &scalar_key, &scalar_instance, &scalar_proof).expect("the scalar proof holds");
    write_fixture("scalar", &scalar_key, &scalar_instance, &scalar_proof);

    let deferred = prepare_verification_offcircuit(&scalar_key, &scalar_instance, &scalar_proof, true)
        .expect("the accumulator the scalar proof defers")
        .as_public_input();
    let recursive = RecursiveRelation { inner_vk: scalar_key.clone() };
    let k = optimal_k(&recursive);
    println!("recursive circuit k = {k}");
    let srs = ParamsProver::read(srs_file(k)).expect("prover parameters");
    let recursive_vk = setup_vk::<_, KZG>(srs.as_ref(), &recursive);
    let recursive_pk = setup_pk(&recursive, &recursive_vk);
    let recursive_key = blob(&recursive_vk);
    let recursive_instance: Vec<Fq> = scalar_instance.iter().copied().chain(deferred).collect();
    let recursive_proof = prove::<RecursiveRelation, PoseidonState<Fq>, KZG>(
        srs.as_ref(),
        &recursive_pk,
        &recursive,
        &recursive_instance,
        scalar_proof.clone(),
        &mut rng,
    )
    .expect("recursive proof");
    verify_offcircuit(&verifier, &recursive_key, &recursive_instance, &recursive_proof)
        .expect("the recursive proof holds");
    write_fixture("recursive", &recursive_key, &recursive_instance, &recursive_proof);
}
