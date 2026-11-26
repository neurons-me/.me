import assert from "node:assert/strict";
import ME from "../dist/index.js";

// me("namespace") is where the .me is mounted; profile.rootNamespace / profile.namespace are still written as in 4.3.0, deprecated.

// No who (the 1-arg-less form: new ME(undefined, options)): the namespace exists without one. Mounted at the root itself.
const anon: any = new ME(undefined, { namespace: "cleaker.me" });
assert.equal(anon("namespace"), "cleaker.me");
assert.equal(anon("profile.namespace"), undefined); // 4.3.0 never wrote it without a who
assert.equal(anon("profile.rootNamespace"), "cleaker.me");

// A raw seed (still no who): the same.
const seeded: any = new ME("raw-seed-no-who", { namespace: "cleaker.me" });
assert.equal(seeded("namespace"), "cleaker.me");
assert.equal(seeded("profile.rootNamespace"), "cleaker.me");

// With a who: what 4.3.0 wrote, plus namespace.
const ana: any = new ME("ana", "test-secret-not-real", { namespace: "cleaker.me" });
assert.equal(ana("namespace"), "ana.cleaker.me");
assert.equal(ana("profile.namespace"), "ana.cleaker.me"); // as in 4.3.0
assert.equal(ana("profile.rootNamespace"), "cleaker.me");

// An empty root is still refused.
assert.throws(() => new ME(undefined, { namespace: "   " }), /ROOT_NAMESPACE_REQUIRED/);

// Looking is not acting: an anonymous .me still cannot prove.
await assert.rejects(() => anon["!"].prove({ rootNamespace: "cleaker.me" }), /ACTIVE_EXPRESSION_REQUIRED/);

// A bound namespace is a label, not authority: ana's .me still proves only with ana's own key.
const proof = await ana["!"].prove({ rootNamespace: "cleaker.me" });
assert.equal(proof.namespace, "ana.cleaker.me");

console.log("namespace-without-who.test.ts: all assertions passed");
