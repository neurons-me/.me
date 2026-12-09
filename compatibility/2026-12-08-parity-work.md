# Local parity work, 2026-12-08

TypeScript source is the reference. Package versions remain TS 5.0.0 and Rust
0.4.0. No publication, tags, infrastructure changes or push.

## P0 — snapshot redaction

Before the change, the new sentinel/restore tests failed on the public fixture
scope keys in `localSecrets`. Protected memory expressions also contained the
original value. The source-generated TS vectors establish placeholders for session
maps and protected expressions, locked restoration, and reopening with resupplied
keys. Rust now follows these observations. The file-store test saves, drops the
kernel, reloads, supplies keys, and reads the original value. Wrong keys, corrupt
ciphertext, explicitly supplied import keys, protected derivations and removals are tested.

Rust's snapshot encoding remains distinct from the complete TS snapshot codec.
Its protected memory payload stores the value and expression together in an
authenticated v3 ciphertext; exported session maps contain only `***`. Current
snapshots preserve the original memory hashes and links. Public hashes
and chain links can be checked without keys; protected hashes cannot be recomputed
while their session context is locked. The keyed v3 authentication tag is checked
when opening the ciphertext. FNV hashes are not an authentication mechanism.
Explicit legacy owner imports are checked with their supplied keys before unsafe
plaintext expressions are sealed and that legacy history is rechained. This legacy
conversion changes memory IDs; normal version-2 exports do not.
Old exported files that already exposed secrets cannot be made safe retroactively.

`snapshot-redaction` covers these observations, not byte-for-byte snapshot codec
interoperability. That broader claim remains pending under P4.

At P0, `compatibility/check.mjs --test` still exits 1 with `CHANGED`: it correctly
refuses to accept the 4.0.1 fingerprint before the P1 source review.

Validation: `cargo test --offline` passed 172 tests (166 integration tests and
6 doctests); strict Clippy passed; the TS snapshot-vector generator `--check`
passed. TS source was not edited, so its full suite was not required for P0.
