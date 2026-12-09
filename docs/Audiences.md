---
layout: gui-doc
title: "Audiences"
description: "Who can open a value, as a small algebra: OR (any member), AND (the whole coalition, XOR shares), minus (drop a member at seal time), nesting and groups. Every operator runs live on this page on this.me."
mepath:
  - text: Docs
    url: https://neurons-me.github.io/.me/docs/
canonical: https://neurons-me.github.io/.me/docs/Audiences.html
permalink: /docs/Audiences.html
crumb: audiences
topbar_qr: true
image: https://neurons-me.github.io/.me/docs/assets/me-og.jpg
scripts:
  - /assets/me-kernel/me-kernel.js?v=3
  - /assets/me-run/me-run.js?v=3
  - /assets/audience-venn/audience-venn.js?v=5
  - /assets/audience-ops/audience-ops.js?v=5
related:
  - Algebra-of-Contexts.html
  - Seed.html
  - Axioms.html
  - https://neurons-me.github.io/encrypted-audiences/
  - https://suign.github.io/SetChemistry.html
view_content_name: "Doc - Audiences"
view_content_category: "Docs"
---

# ∪ Audiences

Who can open a value: the set of keys that can decrypt it, not a list checked at the door.

Kernel: **this.me 5.0.0** ([npm](https://www.npmjs.com/package/this.me)) · Rust: **this-me 0.4.0** ([crates.io](https://crates.io/crates/this-me)) ⓘ
{: .doc-kernel}

Each circle you toggle wraps a fresh content key `K` for every member (`ME.wrapSecretV1`), then every party tries to open it (`ME.unwrapSecretV1`): members get `K`, the others the kernel's real error. Everything on this page runs the unmodified kernel from npm in your browser, its sha256 checked before import. In Operators, each person is a user: `new ME(handle, secret)` with a local claim on `handle.cleaker.me` signed by `me.prove()`, binding the fingerprint of their P-256 encryption key (random, made in your browser; the kernel does not derive it from the seed). A member is kept in your `me.users` only if the claim verifies. The value lives in your namespace, so the widget adds you to every audience; the kernel itself seals exactly the formula it is given. Claims here have no cleaker witness. Theory: [Encrypted Audiences](https://neurons-me.github.io/encrypted-audiences/), [Cryptographic Set-Chemistry](https://suign.github.io/SetChemistry.html).
{: .doc-kernel-more}

<div class="audience-venn"></div>

## Operators

<div data-live="AudienceOps" markdown="0"></div>

No NOT and no threshold-k; removing someone means sealing again with a new key. [Source](https://github.com/neurons-me/.me/blob/v4.5.0/Typescript/src/audience.ts) · [tests](https://github.com/neurons-me/.me/blob/v4.5.0/Typescript/tests/Security/audience-algebra.test.ts)

## The smallest audience: `{self}`

A secret scope is an audience of one. The owner reads; a guest gets nothing.

```ts
import { ME } from "this.me";
const me = new ME() as any;

me.wallet["_"]("vault-key");
me.wallet.note("private");
me("wallet.note")              // "private"
me.as(null)("wallet.note")     // undefined (guest)
```
{: .me-run}

## Status by implementation

| | OR / AND / minus / group | Wrapped secret (one recipient) |
|---|---|---|
| **TypeScript** this.me 5.0.0 | implemented, tested, exported (`sealAudience`, `openAudience`, `minus`, `group`, `audienceId`, `canonicalize`) | exported (`ME.wrapSecretV1`, `ME.unwrapSecretV1`) |
| **Rust** this-me 0.4.0 | none | implemented and tested |
| **Python** | no implementation yet | no implementation yet |

Sealed format: `{ version, audience, epoch, ciphertext, tree }`, tree nodes `leaf` (one wrap), `or`, `and`.

## Implementations

<div class="doc-cards" markdown="0">
<a class="card" href="https://neurons-me.github.io/.me/Typescript/typedocs/guides/Secrets.html"><img src="https://neurons-me.github.io/.me/docs/assets/card-seed.webp" alt="Secrets guide"><span class="card-kind">TypeScript</span><span class="card-title">Secrets</span><span class="card-desc">Secret scopes: what <code>["_"]</code> seals and who can read it.</span></a>
<a class="card" href="https://neurons-me.github.io/.me/Typescript/typedocs/Identity-Bound-Secrets.html"><img src="https://neurons-me.github.io/.me/docs/assets/card-tests.webp" alt="Identity-bound secrets"><span class="card-kind">TypeScript</span><span class="card-title">Identity-Bound Secrets</span><span class="card-desc">Seed, identity hash and keys bound to an identity.</span></a>
<a class="card" href="https://github.com/neurons-me/.me/blob/main/Rust/docs/API.md"><img src="https://neurons-me.github.io/.me/docs/assets/card-rust-api.webp" alt="Rust API"><span class="card-kind">Rust</span><span class="card-title">Rust API</span><span class="card-desc">Wrapped secrets; no audience algebra yet.</span></a>
</div>

Python: no implementation yet.
