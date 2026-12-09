---
image: https://neurons-me.github.io/.me/docs/assets/og-seed.jpg
layout: gui-doc
title: "SEED — .me"
description: "The root of .me: how it is generated, derived, and stored."
mepath:
  - text: Docs
    url: https://neurons-me.github.io/.me/docs/
crumb: Seed
scripts:
  - /assets/me-kernel/me-kernel.js?v=1
  - /assets/me-live/me-live.js?v=40
related:
  - me.html
  - Primitives.html
  - Axioms.html
  - Architecture.html
view_content_name: "Doc - SEED — .me"
view_content_category: "Docs"
---
# 𓇗 SEED

Everything derives from a seed: the same seed always gives the same root.

<div data-live="MeCtorIntro">
<pre><code class="language-ts">new ME(seed)</code></pre>
</div>

<h3 id="determinism" hidden>Determinism</h3>

<div data-live="MeSeedDemo" data-demo="determinism"></div>

### Sensitivity

Change one character, and the Hash changes completely.

<div data-live="MeSeedDemo" data-demo="sensitivity"></div>

<h3 id="compound" hidden>Compound</h3>

<div data-live="MeSeedInput" data-mode="compound">
<div data-me-ctor-fallback>
<h3 id="the-three-constructors">The three constructors</h3>
<pre><code class="language-ts">new ME()                  // the void seed: one public constant
new ME("seed")            // literal seed
new ME(username, secret)  // compound seed, derived
</code></pre>
</div>
</div>

### Local

Nothing leaves this browser. Derivation makes no network call, and typing does not change localStorage.

<div data-live="MeSeedDemo" data-demo="local"></div>

Each seed is its own root; what all roots share is the rule. The rule is the derivation itself. A shared space, such as an [audience](./Audiences.html), is where roots meet; that is a later page.

---

## Four concepts

| Concept | What it means in `.me` |
|---|---|
| **Seed** | The string the kernel holds as its root (`#seed`). |
| **Generation** | Creating a new root from randomness. Happens once; the result is unpredictable. |
| **Derivation** | Computing a value from inputs with a fixed function. Same inputs, same output, on any device. |
| **Storage** | Where a root is kept between sessions, and in what form (plaintext or encrypted). |

A root can be generated once and then reproduced by derivation every time after. Generation and derivation are not alternatives; most identities use both.

---

## Constructor details

### `new ME("seed")` — literal seed

The string is used directly as the seed (`normalizeSeedInput` only converts non-strings with `String()`). Anyone who knows the text can construct the same kernel and reproduce `identityHash` and the `prove()` signing key.

### `new ME(username, secret)` — compound seed

```ts
const COMPOUND_SEED_DOMAIN = "me.seed/compound:v1::";

function deriveCompoundSeed(who: string, secret: string): string {
  return keccak256(COMPOUND_SEED_DOMAIN + who + "::" + secret);
}
```
{: .doc-input-width}

The `::` separators mean `aa` + `b` and `a` + `ab` give a different Hash even though the concatenated text is the same. The secret is not sent and is not written to `localStorage`.

An existing kernel can be re-seeded the same way at runtime through the internal `ME_RESEED` symbol. It re-derives `seed` and `identityHash`, clears the identity root and any `_()`/`~()` values held from the previous identity, and rebuilds the index.

This is one way to obtain a seed, not the only one. In this form the name and the secret are the recipe for the seed: whoever knows both can rebuild it, and changing the secret changes the identity. That is different from a name that *identifies* and a secret that *unlocks* a root created earlier (see [Recoverable identity](#a-generated-identity-recoverable-by-phrase) below).

### `new ME()` — the void seed

With no seed, the kernel uses one fixed, public name: `ANONYMOUS_SEED = "this.me/anonymous:v1"`. `new ME()`, `new ME(undefined)` and `new ME(null)` are the same seed. Nothing is random and nothing is stored: every runtime, on every device, gets the same `identityHash`.

```ts
new ME()        // void:  identityHash of "this.me/anonymous:v1"
new ME(null)    // void, the same hash
new ME("a")     // the hash of "a"
new ME("b")     // the hash of "b"
new ME("ab")    // the hash of "ab", unrelated to "a" and "b"
```

**The same identity is not the same tree.** Two `new ME()` share the hash, but each instance keeps its own memories: a write in one is not visible in the other.

**The void identity proves nothing.** Anyone can derive it, and anyone can produce its `prove()` signatures, so it is a local tree to look and compute with, never a credential. The same holds for any public seed (`"a"`, a name, a word): a namespace that accepts such an identity cannot tell who signed, so a claim made with it protects nothing. Randomness is explicit and the caller's: `new ME(randomHex)`.

The Rust kernel is the same: `Kernel::new()` starts on `ANONYMOUS_SEED` (this-me, unreleased after 0.3.3). The seed ladder (void, `""`, `a`, `b`, `c`, `ab`, `abc`, `ñ`, `0xab`) gives the same `identityHash`, proof key and signature in both, checked by `Rust/tests/seed_ladder_contract.rs` against vectors generated from the TypeScript source. `""` is a seed of length 0, not void: it has its own hash, and both kernels refuse to sign with it.

The root is constant; the tree is not. A runtime that needs its own universe gives the kernel its own seed, as the monad does with `SEED` at start.

Earlier versions (up to 4.5.0) generated a random 32-byte seed for `new ME()` and kept it in plaintext `localStorage` under `this.me.seed:v1`, so each browser origin had its own anonymous identity. The kernel no longer reads or writes that key; a value an older version left there is ignored, not deleted.

---

## A generated identity, recoverable by phrase {: #a-generated-identity-recoverable-by-phrase}

The `.GUI` registration flow (`Claim.tsx`, `core/identity/recoveryPhrase.ts`) uses randomness once and derivation afterward:

1. **Generation, once.** `generateRecoveryPhrase()` creates a 12-word BIP-39 phrase from 128 bits of CSPRNG entropy (`@scure/bip39`). It is generated once per registration form and kept for retries.
2. **Derivation, always.** `deriveIdentityRootBytesFromPhrase(words)` turns the phrase into a 32-byte root:

   ```ts
   const bip39Seed = await mnemonicToSeedWebcrypto(phrase, "");
   return deriveHkdfBytes(bip39Seed, "this.me/bip39-recovery:v1", "this.me/bip39-auth-root:v1", 32);
   ```

   The same 12 words always give the same root. The hex form is passed to the kernel as a literal seed: `new ME(identityRootHex)`, followed by `me["@"](username)`.
3. **Storage, encrypted.** After the backup is confirmed, the root is wrapped under the user's password with `wrapIdentityRoot` (PBKDF2-SHA-256, 600,000 iterations by default, AES-256-GCM) and stored per namespace under `this.me.identity-vault:v1:<namespace>`. The raw root is never written to `localStorage`.

Here the password does not create the identity. It unlocks a local copy of a root that was generated earlier. Changing the password re-wraps the same root; the identity stays the same. If the vault is lost, `RecoverAccount.tsx` re-derives the same root from the phrase and stores it under a new password.

Compare the two mechanisms:

| | Name + secret (`new ME(who, secret)`) | Generated root, recoverable by phrase |
|---|---|---|
| Where the root comes from | Derived from name and secret | Generated once from random entropy (the phrase) |
| What reproduces it | The same name and secret | The same 12 words |
| What the password does | It is part of the recipe | It only unlocks the locally stored copy |
| Changing the password | Changes the identity | Keeps the identity |

In `createCleakerSession`, if no `identityRootHex` is passed, the session falls back to `new ME(username, password, { namespace })`; the code notes that in that case the identity is the password, with no independent backup.

---

## Storage: what the kernel persists

Nothing. The kernel never writes a seed anywhere.

```ts
export const ANONYMOUS_SEED = "this.me/anonymous:v1";

function resolveSeed(seed: unknown): string {
  const normalized = normalizeSeedInput(seed);
  if (normalized !== undefined) return normalized;   // explicit: literal, or compound
  return ANONYMOUS_SEED;                              // void: deterministic, never stored, never random
}
```

- An explicit seed, literal or compound, is returned directly and never written to `localStorage`.
- With no seed, the void constant is returned. No storage is read or written.

History: versions before commit `4b46d1d` wrote every seed, explicit and compound included, in plaintext to the shared slot `this.me.seed:v1`. After `4b46d1d` only the anonymous random seed was written there. Since `90832cb` (unreleased after 4.5.0) nothing is. Covered by `tests/Security/seed-persistence.test.ts`.

Keeping an explicit root between sessions is the caller's job, in encrypted form: for example `wrapIdentityRoot` / `unwrapIdentityRoot`, as the `.GUI` vault does.

---

## What grows from the seed

### Public identity fingerprint

```ts
identityHash = keccak256("this.me/identity:v1::" + seed)
```

A one-way hash of the seed. It can be shared: it shows two kernels come from the same seed without revealing the seed. See it live in the [.me README demo](https://neurons-me.github.io/.me/): type any name and watch the `identityHash` update.

### Signing key for `prove()`

```ts
branchSeed = deriveHkdfBytes(seed, "me.prove.v1", activeExpression, 32)  // deriveBranchProofSeed
```

`prove()` signs a payload with an Ed25519 key derived from the seed and the active expression. This is why the seed must stay private when it is used as an identity: whoever has the seed can produce the same signatures.

The two labels are fixed and distinct — `"this.me/identity:v1::"` in `keccak256("this.me/identity:v1::" + seed)`, and `"me.prove.v1"` as the HKDF-SHA-256 salt (with the active name as info) for the Ed25519 key — so the same seed yields unrelated values. Seeing `identityHash` does not reveal the signing key.

### What the seed does *not* protect

The kernel seed is not an input to secret-branch encryption, in any blob format.

```ts
me.wallet["_"]("vault-key")
```

How a secret branch is encrypted depends on the blob format. The kernel picks it per write (`encryptForWrite`) and detects it per read (`detectBlobVersion`):

- **v3, the default.** Used when no identity root is unlocked. Keys come from `deriveSecretMaterialV3` over `collectSecretChainV3`: a domain label, the mode, the scope path, the anchor path, the noise boundary, and the `_()` / `~()` values along the path. Nothing private other than those scope secrets is in the chain. For v3, branch secrecy depends only on the scope secrets, so a public or guessable seed does not weaken it. (`computeEffectiveSecret`, which folds the same lineage into one string starting from the literal `"root"`, is the input for the legacy v2 format.)
- **v4, Identity-Bound Secrets.** Used for new writes when an identity root is unlocked in the session (`createIdentityRoot(password)` or `unlockIdentity(password)`). Keys come from `deriveSecretMaterialV4`, which uses that identity root as the HMAC key over the same kind of chain. Without the unlocked root, v4 blobs cannot be decrypted even with the right scope secrets. This identity root is generated by `generateIdentityRoot()` (CSPRNG, 32 bytes), wrapped under the password, and is **not** the kernel seed and not derived from username or password.

So in both formats, seed secrecy and branch secrecy are separate concerns. What changes is that v3 depends only on the scope secrets, while v4 also requires the unlocked identity root. Existing v3 data keeps decrypting as before; `migrateEncryptedBranchesToV4()` (and `migrateEncryptedValuesToV4()` for values) re-encrypts it into v4 when both the scope secret and the identity root are available. See [Axioms](https://neurons-me.github.io/.me/docs/Axioms.html) for the full model.

---

## Seed vs. namespace claim

A seed by itself proves nothing to anyone else — it's just math you can run alone. **Claiming a namespace** (binding a handle like `suign` to a specific running surface, so other people can find and verify "this is really suign") is a different, optional layer that lives in `cleaker` and `monad`, not in `.me`. The seed is the expression; the claim is what happens when you express it somewhere with witnesses.

| | Seed | Namespace claim |
|---|---|---|
| Where it lives | `.me` (pure, local) | `cleaker` + `monad` (namespace, network) |
| Needs a network? | No | Yes |
| Proves ownership to others? | No | Yes |
| Can exist without the other? | Yes — always | No — needs a seed/identity to claim |

---

## Summary

- The seed is the root a `.me` kernel starts from. `identityHash` and the `prove()` signing key are derived from it.
- Randomness can create a root once; determinism reproduces its results from that root. Both are used.
- `new ME("text")` uses the text as-is: fine for examples, not private. `new ME(who, secret)` derives the seed with `deriveCompoundSeed`. `new ME()` is the void seed, one public constant: the same identity everywhere, a separate tree per instance.
- The kernel persists no seed. Randomness, and keeping a root between sessions (encrypted), are the caller's.
- A phrase-generated root (the `.GUI` registration) is created once from randomness, reproduced from the same 12 words, and unlocked locally by a password. Name + secret is a different mechanism, where the two strings are the recipe.
- The seed does not encrypt secret branches. v3 depends on the scope secrets; v4 also requires an unlocked identity root, which is separate from the seed.
- Tying a seed to a namespace others can verify is a separate, optional step.
