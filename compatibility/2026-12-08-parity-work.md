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

## P1 — reviewed reference 4.0.1 → 5.0.0

Reviewed the source changes from `9ca0394` (4.0.1) through `e71cb84` and
the entry point/package metadata included in the fingerprint. This is a
compatibility-scope review, not a security certification or blanket parity claim.

| Changed source | Observable impact / inventory decision |
| --- | --- |
| `me.ts`, `factory.ts` | Anonymous constant replaces random/stored seed; explicit seed unaffected; namespace constructor/mount data, scope-handle API and identity lifecycle. Seed-ladder covers the seed change; configured-space/mount behavior is pending. |
| `core-index.ts`, `types.ts`, `kernel-state.ts` | Modern `(seq, hash)` order, legacy timestamp/hash, modern-wins mixed histories, clock continuation; persistent protected topology and extra diagnostics. LWW is pending, not included in old axioms coverage. |
| `core-snapshot.ts`, `core-write.ts`, `core-read.ts`, `core.ts`, `secret-storage.ts`, `secret-context.ts` | Redacted sessions/expressions, locked scopes, v4 selection, scope/cache invalidation, tombstone forwarding, historical protected replay and root guest barrier. P0 covers redaction only; broader identity/v4 contracts stay pending. Old public replay vectors remain narrow. |
| `crypto.ts` | v4 KDF/codec added; v3 primitive and proof derivation remain. KDF vectors are covered; full codec remains pending. Seed spelling aliases are not changed. |
| `identity-root.ts`, `identity-context.ts`, `identity-migration.ts` | Wrapped random roots, explicit lock/unlock, password rewrap vs rotation, resumable branch/value migration. The existing four v4 pending entries account for these. |
| `derivation.ts`, `evaluator.ts` | Topological recomputation/cycles, missing inputs, early cutoff, pointer trajectories, aggregate inputs and per-kernel compiled formula memo. Added `derivation-current` pending; existing Rust tests do not prove this broader scope. |
| `aggregate.ts`, `aggregate-index.ts`, `path-expr.ts`, `handleCall.ts`, `proxy.ts`, `utils.ts` | Count/sum `[]`, exact sum rounded once, public-only context, grammar-driven rejected forms, quoted literal handling and historical secret scope normalization. Added `aggregates` pending; old selectors coverage is explicitly narrowed. |
| `audience.ts` | OR/AND coalitions, canonical groups/minus and composed sealed envelopes. Recipient wrapping tests remain valid but do not prove composition: `audiences` pending. |
| `me-uri.ts` | Runtime-declared roots, single-label spaces and bare-space addresses; added `configured-space-uri` pending. No inference from host to authority. |
| `index.ts`, `package.json` | New exports/lifecycle/audience helpers and expanded TS test scripts; version 5.0.0 is the current source reference, not a publication claim. |

No TS source was changed. `check.mjs --test` now checks all three source fixture
generators (v4 KDF, seed ladder, snapshot redaction) using the installed tsx
loader, then executes the manifest's Rust tests. Using the loader avoids tsx's
CLI IPC socket dependency in the sandbox. Pending entries remain visible; changing
the fingerprint does not promote them to covered.

Validation: `node compatibility/check.mjs --test` exited 0: audited fingerprint
matches, all three generator checks passed, and 51 covered Rust tests passed.
The full Rust suite remains 172/172 from P0; P1 changes no Rust/TS kernel source.
Inventory: 8 covered, 10 pending. No TS source edit, so no TS suite rerun required.

## P2 — stopped on a reference/acceptance-criterion contradiction

The comparator exists as reported (`Typescript/src/core-index.ts:58`): modern
seq/hash, legacy timestamp/hash, modern wins mixed. However, the plan's claim
that reordering the input of **replayMemories** preserves the final value is
false for the current reference. With the exact same two real TS memories:

| Input order | Original seqs | `hydrate()` balance | `replayMemories()` balance | Replay's new seqs |
| --- | --- | --- | --- | --- |
| 10, 20 | 0, 1 | 20 | 20 | 0, 1 |
| 20, 10 | 1, 0 | 20 | 10 | 0, 1 |

`core-write.ts:418` dispatches generic replay to `applyGenericReplayWrite`,
which calls `postulate` at line 470. `commitMemoryOnly` then allocates a new
`seq` at line 493. Rebuilding the index at line 420 cannot recover the discarded
original order. This also contradicts `kernel-state.ts:40-41`'s comment that
already-sequenced replay entries retain their own original seq.

Evidence comes directly from TS source, with a fixed public seed and timestamp:
`compatibility/reproduce-lww-replay.ts`, persisted in
`compatibility/lww-reference-observations.json`. Generation and `--check` both
reproduced the table. No `dist` imports or TS changes.

Following rules 1 and 8 of the plan, P2 remains pending and work stops here.
Making Rust's public replay retain original seq would differ from TS; copying
TS's current replay would fail the requested order-invariant replay criterion.
The owner must settle whether P2 means snapshot/index reconstruction only (keeping
public replay as new writes), or whether TS replay must preserve original history
first. This is an API/contract choice, not a Rust optimization.

P3–P6 have not been started. In particular no v4, audience composition or vector
search support has been claimed on the strength of the P0/P1 results.

Final validation after the P0 review: full Rust suite 172 passed, 0 failed;
`check.mjs --test` exited 0 with 51 covered tests and all three source-vector
checks; strict Clippy passed. P2's reproduction and `--check` exited 0 while
asserting the mismatch above. No TS kernel source was changed and no `npm test`
run is claimed. The manifest remains 8 covered / 10 pending at revision 5.
