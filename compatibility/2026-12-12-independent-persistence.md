# this.me 5.1.0 — independent declaration persistence

Release preparation updated 2026-12-13. This report supersedes the pre-commit
candidate report kept in the original persistence worktree.

## Source and integration

- Clean release worktree: `worktrees/me-release-5.1.0`.
- Branch: `release/this-me-5.1.0`, based on main `30f9456`.
- Only implementation imported: `715e3fb`, cherry-picked without conflicts as
  `83917f6`. The intervening main commit changes documentation only.
- The shared TS/Rust/DAG draft was preserved before advancing main: all 87 changed
  and new files were archived, restored and verified against their original
  contents, modes, index and status. Original index, staged/unstaged patches and
  the previous ignored TypeScript dist were backed up separately.
- The draft is committed locally as `6e9dd59` on `wip/dag-rust-2026-12-13` in
  `worktrees/me-dag-rust-draft`. This is unfinished work, not a release candidate.
  The safety stash `0c48edab5c29b9db4efcec2fae7272c373f70f23` is also retained.
- Backup: `backups/me-dag/20261213-before-5.1.0`, including a verified Git bundle
  for the draft and release commits (base prerequisite `30f9456`).
- Main was then fast-forwarded from `30f9456` to release `e4872e1`. No draft code
  was merged into it. The following documentation update records this handoff.
- Version 5.1.0 is prepared locally. No push, registry publication or deployment
  is performed by this release preparation.

## Contract and intentional compatibility change

Snapshots remain format 2 and memories retain the linear FNV/prevHash format.
No DAG, multi-parent admission, CBOR, new AEAD, per-version DEKs or Rust change
is included. Legacy replay still uses its existing linear convention.

New formula/template declarations and user-defined operators survive restoration.
Secret-dependent definitions require the author's configured, unlocked identity
root and reuse existing v4 encryption. Scope secrets remain separate; importing
a snapshot does not silently restore the owner's unlocked identity or scope keys.

Old bare `=` rows do not identify whether they came from a formula or a literal.
They are retained as historical records, but withheld from current reads until
explicitly redeclared. This deliberately affects old literals too. No formula is
invented, no legacy record is rehashed and no automatic migration is claimed.
New literal writes have explicit provenance. Owner diagnostics may describe
historical/unavailable values; public diagnostics do not expose private reasons.

`kernel.projectPublic(path)` returns the current public leaf/subtree or
`undefined`, never a historical fallback. An unauthorized public reader cannot
recompute a private-source producer or poison its owner's lazy cache.

## Monad integration boundary

Monad `8529daf1` contains `c5aeec85`, `4159f09c` and `cdc2f7bb`. It already calls
`projectPublic` for public semantic reads and refuses kernels lacking that method.
Its tracked dependency floor and REQUIRED_ME.version still say 5.0.0; Claude owns
the update to 5.1.0 after registry publication. This preparation changes neither.

Verification must install the actual npm-pack tarball into an isolated monad
checkout. A Vitest alias, source symlink or locally redirected dist is not package
validation. The installed module's version, resolution path and non-symlink
package directory must be checked before running the HTTP/A0 tests.

The published npm 5.0.0 package's missing projection capability is reported by
Claude's package inspection; no fresh registry inspection is claimed here.

## Deployment gate: production snapshot

The reported production snapshot is 157 MB. No production snapshot has been read
or copied by this preparation. No authorized local copy was found in the local
backup/worktree inventory; its location was requested from the owner.

Before deployment, restore an authorized copy in a disposable monad using the
installed 5.1.0 package. Report only permitted paths and counts of historical
legacy `=` entries; these cannot honestly be called recovered formula definitions.
Do not print values, definitions, credentials or paths hidden by secret scopes.
Confirm representative redeclarations and restart behavior without modifying the
source snapshot. This production-data gate remains separate from fixture tests.

## Explicitly excluded work

- The DAG/history-v2 work and Rust parity draft are preserved in the WIP commit
  above and remain outside this release. This report does not declare P2 or
  downstream parity done.
- `worktrees/me-audiences`, branch `fix/protected-scope-persistence`, base
  `fd181d5`, retains five staged/unstaged source/test changes. It is not merged.
  A complete `git diff HEAD --binary` backup is kept outside the repository at
  `backups/me-release-5.1.0/protected-scope-persistence-excluded.patch`.
  SHA-256: `fb725c4e48a0b0c5172346f4e0c08b0213cd54a1ae58cbe218b0cbaacef66b1a`.
- Existing known cases #5 (grammar) and #6 (path identity) remain explicitly
  reported by their contract suite. They are not newly fixed by this release.

## Verification record

The clean release build/prebuild passed, including Axioms 13/13, phases 11/11,
ESM/CJS/UMD and the type gate. Logs: `/private/tmp/me-5.1.0-build.log`.
The full `npm test` exited 0 on the release worktree, including persistence,
security, the million-node demos, disk and exact/IVF search. Log:
`/private/tmp/me-5.1.0-test.log`. Known #5/#6 are still visibly reported.
The tarball was installed with npm into the isolated monad worktree at
`worktrees/monad-me-5.1.0-validation`, detached at `8529daf1`. Its package directory
is a real directory, not a symlink. ESM resolves to that installed directory;
package.json, ESM/CJS bundles and declarations match the tarball byte-for-byte.
The installed version is 5.1.0 and a public-projection smoke check passes.
Proof: `backups/me-release-5.1.0/installed-package-proof.json`.

The initial sandboxed HTTP test run could not listen on loopback (EPERM) and was
stopped; it is not counted as a product result. With local listener permission,
the original monad suite ran 706 passing tests in 72 files, but 16 additional
files failed to import because they reach a sibling `me/Typescript/dist` rather
than the installed dependency. A0 and publicProjection already passed in that run.

For package validation only, those 16 imports in the isolated monad tests were
changed to `from "this.me"`, without changing assertions or production source.
Vitest has no package alias. The GUI sign-up integration test also needs its real
client helper at the expected sibling path: an unchanged copy of
`signedRequest.ts` from GUI commit `7c0b0604` was provisioned there, resolving its
dependencies against this same installed package tree. Helper SHA-256:
`75fbf6cab0fe8b13e7f3fef67ced5947a07f0bfee50af531b889e98671ed5eda`.

With that test-import correction, the full monad suite exited 0: 88 files,
822 passing tests and one todo. This includes publicProjection 3/3, secretScopeA0
10/10, crossNamespaceCommit 11/11 and rootClaim 8/8. The public HTTP regression
asserts that the old value 11 answers 404, not `200 public 11`.
TypeScript `tsc --noEmit` also exited 0, before and after correcting the imports.
Logs: `/private/tmp/monad-me-5.1.0-test-package-imports.log` and
`/private/tmp/monad-me-5.1.0-types-package-imports.log`.

No monad production code, package pin, version guard or shared checkout was
changed. Claude needs the test-import correction for reproducible package-based
validation; it is preserved as a separate, uncommitted handoff patch at
`backups/me-release-5.1.0/monad-tests-use-installed-package.patch`.
Patch SHA-256:
`877d0735d091494a146637ae1fa51182e962b37c817a82c65e4c1e7fa1ae8612`.

These monad results apply to `8529daf1`, not the later `76f40b45` root-hosting
change. Netget `2c30d4e` and its new domain e2e tests were not validated here.
Those changes, their package pins and their release notes remain Claude's handoff.

Packed artifact: `backups/me-release-5.1.0/this.me-5.1.0.tgz`, 231486 bytes,
51 packaged files. npm integrity:
`sha512-Ry1T7nmea8RQxxAL16oHJ3Yo04djnp+mh87TZm4CnOJYi17yUIUZ199AcsIfBHr9Ps4WOnClmAH3Prs4mJR6Fg==`.
The artifact contains dist and package metadata, not this report or source tests.
