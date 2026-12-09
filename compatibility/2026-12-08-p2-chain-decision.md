# P2 preflight: preserving imported histories conflicts with linear A8

Status: blocked before kernel edits, under the owner's explicit stop condition in
`release-notes/2026-12-08-codex-p2-decision.md`. The three previous commits remain
unchanged. TS 5.0.0 / Rust 0.4.0 remain unchanged; no push or publication.

The owner has resolved the first blocker: TS replay is a bug and must be corrected
before Rust. This report does not reopen that decision or propose hydrate-only P2.
It identifies the further hash-chain conflict the new instruction asks us to check.

## Verified counterexample

Two source TS kernels hydrate the same initial snapshot and independently write
the same path. Each source history is individually valid and uses its original
logical clock. The resulting records are:

| Value | seq | hash | prevHash |
| --- | --- | --- | --- |
| 0 | 0 | `380ef0a0` | empty |
| 10 | 1 | `23c7236f` | `380ef0a0` |
| 20 | 1 | `3a774421` | `380ef0a0` |

All three hashes recompute correctly from the source hash function. These are
public disposable records, not real user data. The last two records are siblings,
not consecutive links. Of all **six permutations**, **zero** satisfy today's A8
while retaining the original records. The second sibling cannot point both to its
original parent and to the preceding sibling in one linear list.

The experiment checks all six orders with each of hydrate, replay and learn:

| Current API | Winner across all orders | Original hash/prevHash/seq retained | Linear A8 |
| --- | --- | --- | --- |
| hydrate | 20 | yes | fails |
| replayMemories | last arrival (0, 10 or 20) | no | passes |
| learn one at a time | last arrival (0, 10 or 20) | no | passes |

This is more than the earlier 10/20 reversal in one linear history. A complete
single-chain history can be reconstructed from its links; concurrent branches
cannot be linearized by sorting without rewriting records or changing A8.

Evidence and sources:

- `compatibility/reproduce-p2-chain-conflict.ts` imports TS source, fixes time,
  recomputes the original hashes, and checks 18 API/order observations.
- `compatibility/p2-chain-conflict-observations.json` persists the exact records,
  observations, and source SHA-256 fingerprints. Generation and `--check` pass.
- `docs/Axioms.md:176` requires every memory to link to the preceding memory.
  `Typescript/tests/axioms.test.ts:494-508` checks continuity and recomputation.
- `Typescript/src/core-write.ts:482-491` includes `prevHash` in the hashed payload.
  Changing a parent therefore changes the record's hash.
- `Typescript/src/utils.ts:301-303` chooses the last array record as the next
  parent, not the heads of all source histories.
- `Typescript/src/core-snapshot.ts:75-76` preserves imported records.
  `Typescript/src/core-index.ts:165-185` sorts only the index projection and
  restores the logical clock; it does not establish a linear imported history.

## Complete design options requiring an owner decision

Both designs below have one replay semantics and one LWW comparator. Neither
rehashes an imported record to disguise it as the original event. These are design
options, not implemented guarantees.

### A. Immutable source events plus a local receipt chain

Keep each imported event's original hash, parent and logical order. A distinct
local receipt references that event and links to the previous local receipt.
LWW compares the immutable event's seq and hash, never the receipt hash. A8's
single linear chain applies to local receipts; original lineage remains separately
verifiable when its parent records are available. Receiving an event twice must
have an explicit deduplication rule shared by replay and learn.

Cost: introduce a receipt/event representation, version its snapshot encoding,
define import validation and deduplication, and distinguish event IDs from receipt
IDs in memory/event exports. Port both encodings to Rust; audit cleaker/GUI/monad
consumers that transport or compare memory IDs. Existing source hashes can remain
unchanged. A9 does not need to compare newly minted local hashes.

### B. Immutable event graph with explicit merge parents

Retain source records as branches in a graph. A new local write after observing
multiple heads records all those parents, so it joins their histories. The index
is the deterministic LWW projection over admitted events. A8 states graph lineage
integrity rather than adjacency in a serialized array; array order is transport.
Incomplete parent sets, forks and duplicate events need explicit admission rules.

Cost: a versioned multi-parent memory/hash encoding, frontier tracking, snapshot
migration, lineage validation, and corresponding TS/Rust implementations and
consumer checks. Old single-parent records can be imported without changing their
original hash; new multi-parent records need their own canonical hash contract.
This changes the normative A8 demonstration and the memory wire contract.

For the stated multi-monad product, B is the more direct model if new writes must
record all histories they have observed. A fits if the product specifically wants
a separate linear audit of each runtime's imports. Neither choice is authorized by
the current P2 instruction's prohibition on unapproved hash-chain/format changes.

Sorting by seq alone, silently rechaining imports, preserving only seq while
replacing the hash, or restricting P2 to hydrate is not a complete solution to
these requirements.

## Work state and validation

No TS/Rust kernel edits, source fingerprint updates, version changes or consumer
changes. P2 remains pending; P3 has not started. Existing passing test results from
the previous work are not presented as a new run. Consumer/full TS/Rust suites
have not been run on a proposed fix because no fix was made before this stop.

Run the evidence from the me repository root:

```sh
node --import ./Typescript/node_modules/tsx/dist/loader.mjs compatibility/reproduce-p2-chain-conflict.ts --check
```

Actual output: `{"chainPreservingPermutations":0,"permutationsChecked":6,"observationsChecked":18}`.
