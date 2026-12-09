//! The seed ladder: void (no seed), "" (0 chars), a, b, c, ab, abc, ñ, 0xab. The same seed must give the same
//! identityHash, proof key and signature as TypeScript, wherever the runtime starts. The fixture is generated from
//! the TypeScript source by `compatibility/generate-seed-vectors.ts` (public test material only).
use serde_json::Value;
use this_me::kernel::{Kernel, ProofError, ProofInput, ANONYMOUS_SEED};

fn fixture() -> Value {
    serde_json::from_str(include_str!("fixtures/typescript-seed-ladder.json")).expect("fixture parses")
}

fn kernel_for(seed: &Value) -> Kernel {
    match seed.as_str() {
        None => Kernel::new(), // void: TypeScript new ME() / new ME(null)
        Some(text) => Kernel::with_seed(text),
    }
}

#[test]
fn void_seed_is_the_typescript_anonymous_constant() {
    let data = fixture();
    assert_eq!(data["anonymousSeed"].as_str(), Some(ANONYMOUS_SEED));
    assert_eq!(Kernel::new().identity_hash(), Kernel::with_seed(ANONYMOUS_SEED).identity_hash());
    assert!(Kernel::new().identity_hash().is_some(), "a seedless kernel has the void identity, not none");
}

#[test]
fn every_rung_matches_typescript() {
    let data = fixture();
    let root = data["rootNamespace"].as_str().unwrap().to_string();
    let challenge = data["challenge"].as_str().map(str::to_string);
    let timestamp = data["timestamp"].as_u64().unwrap();
    let expression = data["expression"].as_str().unwrap().to_string();

    for v in data["vectors"].as_array().unwrap() {
        let label = format!("seed {}", v["seed"]);
        let mut kernel = kernel_for(&v["seed"]);
        assert_eq!(kernel.identity_hash(), v["identityHash"].as_str(), "{label}: identityHash");

        kernel.set_active_expression(Some(expression.clone()));
        let proof = kernel.prove_with_timestamp(ProofInput { root_namespace: root.clone(), challenge: challenge.clone() }, timestamp);
        match (&v["proof"], proof) {
            (Value::Object(want), Ok(got)) => {
                assert_eq!(Some(got.public_key.as_str()), want["publicKey"].as_str(), "{label}: public key");
                assert_eq!(Some(got.message.as_str()), want["message"].as_str(), "{label}: signed message");
                assert_eq!(Some(got.signature.as_str()), want["signature"].as_str(), "{label}: signature");
            }
            (Value::Null, Err(ProofError::EmptySeed)) => {
                assert_eq!(v["proofError"].as_str(), Some("seed material is required"), "{label}: refusal");
            }
            (want, got) => panic!("{label}: TypeScript gave {want}, Rust gave {got:?}"),
        }
    }
}

#[test]
fn void_kernels_share_identity_not_state() {
    let mut one = Kernel::new();
    let two = Kernel::new();
    one.postulate("profile.name", "one").unwrap();
    assert_eq!(one.identity_hash(), two.identity_hash());
    assert!(two.read("profile.name").is_none(), "a write in one void kernel is not visible in another");
}
