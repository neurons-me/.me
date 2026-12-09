use this_me::kernel::{snapshot_to_json, Kernel, Value};

#[test]
fn snapshots_redact_sentinels_like_typescript_and_restore_only_with_keys() {
    let fixture: serde_json::Value =
        serde_json::from_str(include_str!("fixtures/typescript-snapshot-redaction.json")).unwrap();
    for v in fixture["vectors"].as_array().unwrap() {
        let secret = v["secret"].as_str().unwrap();
        let noise = v["noise"].as_str();
        let value = v["value"].as_str().unwrap();
        let mut k = Kernel::new();
        k.secret("wallet", secret).unwrap();
        if let Some(noise) = noise {
            k.noise("wallet", noise).unwrap();
        }
        k.postulate("wallet.balance", value).unwrap();
        let snapshot = k.export_snapshot();
        assert_eq!(snapshot.memories, k.memories());
        let json = snapshot_to_json(&snapshot);
        let raw = json.to_string();
        for s in [Some(secret), noise, Some(value)].into_iter().flatten() {
            assert!(!raw.contains(s), "snapshot leaks {s}");
        }
        assert_eq!(json["localSecrets"], v["localSecrets"]);
        assert_eq!(json["localNoises"], v["localNoises"]);
        let expr: Vec<_> = json["memories"]
            .as_array()
            .unwrap()
            .iter()
            .map(|m| m["expression"].clone())
            .collect();
        assert_eq!(serde_json::json!(expr), v["expressions"]);
        let mut restored = Kernel::hydrate(snapshot).unwrap();
        assert_eq!(restored.read("wallet.balance"), None);
        assert_eq!(restored.read_public("wallet.balance"), None);
        let mut wrong = restored.clone();
        let _ = wrong.secret("wallet", "public-wrong-key");
        if let Some(noise) = noise {
            let _ = wrong.noise("wallet", noise);
        }
        assert_eq!(wrong.read("wallet.balance"), None);
        restored.secret("wallet", secret).unwrap();
        if let Some(noise) = noise {
            restored.noise("wallet", noise).unwrap();
        }
        assert_eq!(restored.read("wallet.balance"), Some(&Value::from(value)));
    }
}

#[test]
fn protected_query_derivation_and_pointer_payloads_do_not_leak() {
    let mut k = Kernel::new();
    k.secret("wallet", "PUBLIC_TEST_KEY_983").unwrap();
    k.postulate("wallet.balance", 617283_u64).unwrap();
    k.derive("wallet", "derived", "balance + 193847").unwrap();
    k.query("wallet.summary", ["balance"]).unwrap();
    k.pointer("wallet.link", "private_target_192").unwrap();
    let raw = snapshot_to_json(&k.export_snapshot()).to_string();
    for s in [
        "PUBLIC_TEST_KEY_983",
        "617283",
        "193847",
        "private_target_192",
    ] {
        assert!(!raw.contains(s), "snapshot leaks {s}");
    }
    let mut restored = Kernel::hydrate(k.export_snapshot()).unwrap();
    assert!(restored
        .postulate("wallet.balance", "public-attempt")
        .is_err());
    assert_eq!(restored.read_public("wallet.balance"), None);
    restored.secret("wallet", "PUBLIC_TEST_KEY_983").unwrap();
    assert_eq!(
        restored.read("wallet.derived"),
        Some(&Value::from(811130_u64))
    );
    restored.postulate("wallet.balance", 1_u64).unwrap();
    assert_eq!(
        restored.read("wallet.derived"),
        Some(&Value::from(193848_u64))
    );
}

#[test]
fn corrupt_redacted_snapshots_fail_without_exposing_or_unlocking_values() {
    let mut k = Kernel::new();
    k.secret("wallet", "public-fixture-key").unwrap();
    k.postulate("wallet.balance", "public-fixture-value")
        .unwrap();
    let mut corrupt = k.export_snapshot();
    corrupt.memories[1].value = Value::from("corrupt-ciphertext");
    let mut corrupt = Kernel::hydrate(corrupt).unwrap();
    // No key exists during locked import. Authentication happens on opening.
    assert!(corrupt.secret("wallet", "public-fixture-key").is_err());
    assert_eq!(corrupt.read("wallet.balance"), None);
    let mut corrupt = k.export_snapshot();
    corrupt
        .local_secrets
        .insert(vec!["wallet".into()], "injected-key".into());
    assert!(Kernel::hydrate(corrupt).is_err());
    let mut explicit = k.export_snapshot();
    explicit
        .local_secrets
        .insert(vec!["wallet".into()], "public-fixture-key".into());
    let restored = Kernel::hydrate(explicit).unwrap();
    assert_eq!(
        restored.read("wallet.balance"),
        Some(&Value::from("public-fixture-value"))
    );
    assert!(!snapshot_to_json(&restored.export_snapshot())
        .to_string()
        .contains("public-fixture-key"));
}

#[test]
fn file_storage_stays_locked_across_restart_and_removed_scopes_restore() {
    use this_me::storage::{JsonFileStore, MemoryStore};
    let path = std::env::temp_dir().join(format!("me-redaction-{}.json", std::process::id()));
    let store = JsonFileStore::new(&path);
    let mut k = Kernel::new();
    k.secret("wallet", "PUBLIC_DISK_KEY_183").unwrap();
    k.postulate("wallet.balance", "PUBLIC_DISK_VALUE_318")
        .unwrap();
    store.save_kernel(&k).unwrap();
    let raw = std::fs::read_to_string(&path).unwrap();
    assert!(!raw.contains("PUBLIC_DISK_KEY_183"));
    assert!(!raw.contains("PUBLIC_DISK_VALUE_318"));
    drop(k);
    let mut k = store.load_kernel().unwrap();
    assert_eq!(k.read("wallet.balance"), None);
    k.secret("wallet", "PUBLIC_DISK_KEY_183").unwrap();
    assert_eq!(
        k.read("wallet.balance"),
        Some(&Value::from("PUBLIC_DISK_VALUE_318"))
    );
    k.remove("wallet").unwrap();
    let mut restored = Kernel::hydrate(k.export_snapshot()).unwrap();
    assert_eq!(restored.read("wallet.balance"), None);
    restored
        .postulate("wallet.balance", "public-after-removal")
        .unwrap();
    assert_eq!(
        restored.read_public("wallet.balance"),
        Some(&Value::from("public-after-removal"))
    );
    std::fs::remove_file(path).unwrap();
}
