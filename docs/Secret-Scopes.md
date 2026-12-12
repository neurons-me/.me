---
layout: gui-doc
title: "Secret Scopes"
description: "Secret scopes in .me: the _ operator seals everything under a path, the scope root stays stealth, guests read a protected path as a missing one, and a public derivation can disclose a result computed from secret inputs. Who can read what, run on this.me 5.0.0, and A0 on the wire."
mepath:
  - text: Docs
    url: https://neurons-me.github.io/.me/docs/
canonical: https://neurons-me.github.io/.me/docs/Secret-Scopes.html
permalink: /docs/Secret-Scopes.html
crumb: secret scopes
image: https://neurons-me.github.io/.me/docs/assets/me-og.jpg
related:
  - Operators.html
  - Axioms.html
  - Audiences.html
  - Seed.html
  - Benchmarks/Secret-Scope/
view_content_name: "Doc - Secret Scopes"
view_content_category: "Docs"
---

# _ Secret Scopes

A secret scope belongs to a path: declare `["_"]` on it, and everything under that path is stored encrypted and read by its full path.

NPM: [**.me 5.0.0**](https://www.npmjs.com/package/this.me/v/5.0.0) · Rust: [**.me 0.4.0**](https://crates.io/crates/this-me/0.4.0) ⓘ
{: .doc-kernel}

Each example below ran on the published this.me 5.0.0 in a fresh `new ME()`; the comment is what it returned.
{: .doc-kernel-more}

## Declare a scope

```ts
import { ME } from "this.me";
const me = new ME();

me.wallet["_"]("vault-key");
me.wallet.balance(500);
me.wallet.note("Private savings");

me("wallet")          // undefined
me("wallet.balance")  // 500
me("wallet.note")     // "Private savings"
```

The scope is declared on `wallet`, so `wallet.balance` and `wallet.note` are written under it. Paths outside it are untouched: [A7 | Public + Secret Coexistence](./Axioms.html).

## The root stays stealth (A0)

[A0 | Secret Root Stealth](./Axioms.html): the root of a secret scope does not resolve. Its leaves resolve by their full path, and public paths are unaffected.

Reading the root gives `undefined`, the same as a path that was never written. Knowing the leaves does not make the root list them, so a reader cannot enumerate the private subtree by reading its root.

## Secrecy belongs to a path (A2)

[A2 | Path-Bound Secret Scopes (_)](./Axioms.html): secrecy belongs to a path, not to the instance. Declaring `_` on a path hides that path's root and leaves the rest of the tree as it was.

A secret scope can also sit at the root of the instance, with a bare `me["_"]("rootkey")`. Then `me("a")` is still `"x"` for the owner and `undefined` for a guest.

## Who can read: owner, guest, key holder

The owner handle `me` reads its own scopes. `me.as(scope)` returns a handle bound to a caller scope, and restricted reads go through that handle:

- `me.as(null)`: a guest. Paths under a `_()` secret are indistinguishable from paths that do not exist (`undefined`). Public paths stay readable.
- `me.as("scope-key")`: a key holder. A path is readable when every secret scope on it, or above it, was declared with that same key.

```ts
const guest = me.as(null);
guest("wallet.balance")   // undefined
guest("wallet.missing")   // undefined

me.as("vault-key")("wallet.balance")  // 500
me.as("nope")("wallet.balance")       // undefined
me("wallet.balance")                  // 500 (owner)
```

A guest cannot tell a protected path from a missing one. `withScope` is deprecated and is not an authorization boundary: reads through an existing owner handle keep the owner's scope. Use `me.as`.

A secret scope is an audience of one: the owner reads, a guest gets nothing. Larger audiences (OR, AND, minus) are on [Audiences](./Audiences.html).

## Nested scopes

Scopes nest. Each scope root stays stealth, and the owner still reads the deepest leaf.

```ts
me.wallet["_"]("KEY-A");
me.wallet.hidden["_"]("KEY-B");
me.wallet.hidden.seed("deep-secret");

me("wallet")              // undefined
me("wallet.hidden")       // undefined
me("wallet.hidden.seed")  // "deep-secret"

me.as("KEY-A")("wallet.hidden.seed")  // undefined
me.as("KEY-B")("wallet.hidden.seed")  // undefined
me.as(null)("wallet.hidden.seed")     // undefined
```

A key holder must match every scope above the leaf. With `KEY-A` on `wallet` and `KEY-B` on `wallet.hidden`, neither key alone opens the leaf for an `as` handle. When both scopes are declared with the same key, `me.as("same")("wallet.hidden.seed")` returns `"deep"`.

## Noise reset (~)

`~` cuts secret inheritance at a path: a secret declared after it derives a different effective secret than the one before it ([A3](./Axioms.html)).

```ts
me.wallet["_"]("alpha");
me.wallet.hidden.notes("alpha-note");
me.wallet["~"]("noise");
me.wallet["_"]("beta");
me.wallet.hidden.seed("beta-seed");

me("wallet")               // undefined
me("wallet.hidden.notes") !== "alpha-note"  // true
me("wallet.hidden.seed")   // "beta-seed"
```

Under the new context, the pre-noise ciphertext no longer opens. The axioms test restores the earlier snapshot, declares `alpha` again, and reads `"alpha-note"`: the retained ciphertext still opens in its original context.

## Pointers into a scope

A pointer is stored as data and followed when a path is read through it ([A4](./Axioms.html)). It can reach a secret leaf, and the scope root stays stealth.

```ts
me.wallet["_"]("secret");
me.wallet.balance(1000);
me.profile.card["->"]("wallet");

me("profile.card")          // { "__ptr": "wallet" }
me("profile.card.balance")  // 1000
me.as(null)("profile.card.balance")  // undefined
me("wallet")                // undefined
```

The guest is still a guest when the read arrives through the pointer.

## Public results from secret inputs

A public path can be derived from a secret one. The result is public; the secret input stays masked in `explain()`.

```ts
me.secure["_"]("k");
me.secure.rate(3);
me.pub.base(10);
me.pub["="]("score", "base * secure.rate");

me("pub.score")          // 30
me.as(null)("pub.score") // 30
```

`me.explain("pub.score")` lists `pub.base` as `origin: "public"` with value `10`, and `secure.rate` as `origin: "stealth"`, `masked: true`, value `"●●●●"`. The guest sees the same trace.

Declaring the public formula is the owner's disclosure: whoever can read `pub.score` can reason from it, while the input itself stays masked. Someone without the key cannot open `secure.rate` by reading the derived result's inputs.

## How the keys are derived

The kernel seed does not encrypt secret branches. See [SEED](./Seed.html).

- **v3, the default** when no identity root is unlocked. `collectSecretChainV3` gathers a domain label, the mode (branch or value), the scope path, the anchor path, the active noise boundary, and the `_()` / `~()` lineage. `deriveSecretMaterialV3` folds that chain into the key material. Branch secrecy depends on the scope secrets.
- **v4, Identity-Bound Secrets**, for new writes when an identity root is unlocked (`createIdentityRoot(password)` or `unlockIdentity(password)`). `deriveSecretMaterialV4` uses that identity root as the HMAC key over the chain, so v4 blobs need the unlocked root as well as the scope secrets. The identity root is generated (`generateIdentityRoot()`), wrapped under the password, and is not the kernel seed.

## Snapshots

On this.me 5.0.0, `exportSnapshot()` is disk-safe: scope secrets and secret-scope rows are written as `"***"`. In the wallet example above, the snapshot contains neither `vault-key` nor `"Private savings"`. `inspect()` lists the scope names in `secretScopes` (`["wallet"]`), not their keys.

A fresh kernel hydrated from that snapshot does not read `wallet.balance` until the scope secret is declared again in the session: after `hydrate`, `wallet["_"]("vault-key")`, as the A3 test does.

## A0 on the wire

When a `.me` is served by a monad, the same rule applies to readers without the key. The [Namespace Resolution Protocol](https://neurons-me.github.io/NRP/), revised 2026-12-11, says a stealth root, a secret leaf with a wrong or absent key, and a path that does not exist all get the same answer: over HTTP a 404 `PATH_NOT_FOUND`, over `/nrp` the error `PATH_NOT_FOUND`. A distinct "closed" answer would tell the reader that a secret scope is there. An owner who wants to announce that something encrypted exists declares it explicitly (`blurred`); it is never inferred from a status code.

The monad fixes for that rule are in the local commit `c5aeec85` on monad `main` (not pushed, not deployed):

| Rule | Behavior in `c5aeec85` |
|---|---|
| Scopes are created on the client | `POST /` and `/api/v1/commit` refuse operator `_` with 400 `SECRET_SCOPE_LOCAL_ONLY`. |
| The public tree | A public parent's tree carries no name from under a secret scope. |
| One answer | A scope root, anything under it, a name beside it, and an absent path answer the same 404 `PATH_NOT_FOUND`. |
| The raw log | `GET /`, `/blocks` and `/blockchain` carry no secret-scope row or `_` for a caller without the internal token. |

Scopes are found from the secrets held locally and from the log's own `_` rows, because a restart empties the local secrets. Covered by `modules/monad/Typescript/tests/Security/secretScopeA0.test.ts`.

## See also

- [Operators](./Operators.html): `_` next to the other operators.
- [Axioms](./Axioms.html): A0, A2, A3 and A7, with live proofs.
- [Audiences](./Audiences.html): a secret scope as an audience of one.
- [SEED](./Seed.html): why the seed does not encrypt secret branches.
- [Secret scope benchmarks](./Benchmarks/Secret-Scope/): what a secret scope costs next to a public branch.
- [Secrets (TypeScript guide)](https://neurons-me.github.io/.me/Typescript/typedocs/guides/Secrets.html) · [Identity-Bound Secrets](https://neurons-me.github.io/.me/Typescript/typedocs/Identity-Bound-Secrets.html)
