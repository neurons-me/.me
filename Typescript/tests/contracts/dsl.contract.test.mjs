import assert from "node:assert/strict";
import ME from "../../dist/me.es.js";
import {
  clone,
  flipLastHexNibble,
  hashFn,
  legacyXorEncrypt,
} from "./_fixtures/secret-blobs.fixture.mjs";

async function test(name, fn) {
  try {
    await fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    console.error(`❌ ${name}`);
    throw err;
  }
}

// Guarantees the next memory record gets a strictly later `Date.now()`
// millisecond than whatever just committed. Without this, two synchronous
// writes to the SAME path can tie in timestamp on fast hardware, and
// Axiom A9 ("Deterministic LWW: timestamp, then hash") then resolves the
// tie by comparing freshly-recomputed hashes — which is deterministic, but
// NOT guaranteed to preserve call order. That's correct/by-design for A9's
// own test, but it makes a same-path set-then-remove sequence flaky in an
// unrelated test unless the timestamps are forced apart.
function waitNextMs() {
  const start = Date.now();
  while (Date.now() === start) {
    // intentionally empty
  }
}

console.log("\n### DSL Contract Tests (Phase 6)");

await test("boot + basic set/get", () => {
  const me = new ME();
  assert.equal(typeof me, "function");
  me.profile.name("Abella");
  me.profile.age(30);
  assert.equal(me("profile.name"), "Abella");
  assert.equal(me("profile.age"), 30);
});

await test("constructor bootstrap preserves callable proxy after hydrate", () => {
  const me = new ME();
  me.profile.name("Bootstrap");
  me.wallet["_"]("ctor-steel-door");
  me.wallet.balance(7);

  const snapshot = me.exportSnapshot();
  const restored = new ME();

  assert.equal(typeof restored, "function");
  assert.equal(typeof restored["!"].inspect, "function");

  restored.hydrate(snapshot);

  assert.equal(restored("profile.name"), "Bootstrap");
  // Identity-Bound Secrets, Option B (deliberate contract — see
  // typedocs/Identity-Bound-Secrets.md): exportSnapshot() never carries the
  // real "_()" value, so a closed branch stays closed until the secret is
  // resupplied in the new session — it is not silently restored.
  assert.equal(restored("wallet.balance"), undefined);
  restored.wallet["_"]("ctor-steel-door");
  assert.equal(restored("wallet.balance"), 7);
  assert.equal(typeof restored["!"].snapshot.export, "function");
});

await test("execute dispatch keeps kernel and keyspace routes stable", () => {
  const me = new ME();

  me.execute("me://self:write/profile/name", "Dispatch");
  assert.equal(me.execute("me://self:read/profile/name"), "Dispatch");

  assert.equal(me.execute("me://kernel:get/recompute.mode"), "eager");
  assert.equal(me.execute("me://kernel:set/recompute.mode", "lazy"), "lazy");
  assert.equal(me.execute("me://kernel:read/recompute.mode"), "lazy");

  const envelope = { version: 1, kid: "app-key" };
  me.execute("me://self:write/keys/app", envelope);
  assert.deepEqual(me.execute("me://self:read/keys/app"), envelope);
});

await test("mutation helpers preserve learn + replay semantics", () => {
  const me = new ME();

  me.learn({ path: "profile.name", expression: "Writer" });
  me.learn({ path: "vault", operator: "_", expression: "steel-door" });
  me.learn({ path: "vault.balance", expression: 25 });
  me.learn({ path: "profile.primary", operator: "__", value: { __ptr: "vault" } });
  me.learn({ path: "profile.legacy", expression: "remove-me" });
  me.learn({ path: "profile.legacy", operator: "-" });

  const memories = me.execute("me://kernel:export/memory");

  // Replaying a full memory log recomputes every hash fresh (prevHash
  // chains through `restored`'s own state, not the original's), and
  // `replayMemories()` re-timestamps every entry with `Date.now()` as it
  // goes. On fast hardware, the set-then-remove pair for "profile.legacy"
  // can land in the SAME millisecond during replay, and Axiom A9's
  // deterministic (timestamp, then hash) tie-break then picks a winner by
  // comparing those freshly-recomputed hashes — correct and deterministic
  // by A9's own contract, but not guaranteed to preserve call order. That's
  // not what this test is about, so the removal is replayed as a separate
  // `learn()` call a real tick later, guaranteeing it lands strictly after
  // the set with no possible tie.
  const removeIndex = memories.findIndex((m) => m.path === "profile.legacy" && m.operator === "-");
  assert.ok(removeIndex >= 0, "expected an exported '-' memory for profile.legacy");
  const finalRemove = memories[removeIndex];
  const withoutFinalRemove = memories.slice(0, removeIndex).concat(memories.slice(removeIndex + 1));

  const restored = new ME();
  restored.execute("me://kernel:replay/memory", withoutFinalRemove);
  assert.equal(restored("profile.legacy"), "remove-me", "sanity: legacy value present before the removal replays");
  waitNextMs();
  restored.learn(finalRemove);

  assert.equal(restored("profile.name"), "Writer");
  assert.equal(restored("vault"), undefined);
  // Identity-Bound Secrets §9.1: `vault.balance`'s memory.expression is
  // redacted ("***") in the exported/replayed log, so replaying the memory
  // log ALONE can no longer reconstruct branch-secret content — this is the
  // new, correct, secure contract (core-write.ts's `applyGenericReplayWrite`).
  assert.equal(restored("vault.balance"), undefined);
  assert.equal(restored("profile.primary.balance"), undefined);

  // Full reconstruction is still possible via the same two-plane transport
  // hydrate()/exportSnapshot() already use: memories (public/audit log) +
  // encryptedBranches (real ciphertext). Copying it over and resupplying the
  // secret (Option B — no silent recovery) recovers the exact value.
  restored.encryptedBranches = me.encryptedBranches;
  assert.equal(restored("vault.balance"), undefined, "restoring encryptedBranches alone must not silently decrypt");
  restored.vault["_"]("steel-door");
  assert.equal(restored("vault.balance"), 25);
  assert.equal(restored("profile.primary.balance"), 25);
  assert.notEqual(restored("profile.legacy"), "remove-me");
});

await test("public memory surfaces redact effectiveSecret and stay replayable", () => {
  const me = new ME();
  me.profile.name("Public");
  me.vault["_"]("steel-door");
  me.vault.balance(33);

  const inspected = me.inspect().memories;
  const snapshot = me.exportSnapshot();

  assert.equal(inspected.some((memory) => Object.hasOwn(memory, "effectiveSecret")), false);
  assert.equal(snapshot.memories.some((memory) => Object.hasOwn(memory, "effectiveSecret")), false);

  const replayed = new ME();
  replayed.replayMemories(inspected);

  assert.equal(replayed("profile.name"), "Public");
  assert.equal(replayed("vault"), undefined);
  // Identity-Bound Secrets §9.1: memory.expression is redacted for a
  // branch-scoped write, so replaying the public memory log ALONE no
  // longer reconstructs branch-secret content — the new, correct, secure
  // contract. Full recovery still works via the same two-plane transport
  // hydrate()/exportSnapshot() use: encryptedBranches + resupplying the
  // secret (Option B — no silent recovery).
  assert.equal(replayed("vault.balance"), undefined);
  replayed.encryptedBranches = me.encryptedBranches;
  assert.equal(replayed("vault.balance"), undefined, "restoring encryptedBranches alone must not silently decrypt");
  replayed.vault["_"]("steel-door");
  assert.equal(replayed("vault.balance"), 33);
});

await test("snapshot import accepts both public and legacy memory payloads", () => {
  const me = new ME();
  me.profile.name("Legacy");
  me.vault["_"]("steel-door");
  me.vault.balance(44);

  const publicSnapshot = me.exportSnapshot();
  const publicRestored = new ME();
  publicRestored.hydrate(publicSnapshot);

  assert.equal(publicRestored("profile.name"), "Legacy");
  assert.equal(publicRestored("vault"), undefined);
  // Option B (see typedocs/Identity-Bound-Secrets.md): exportSnapshot() redacts the
  // real "_()" value, so the branch stays closed until the secret is resupplied.
  assert.equal(publicRestored("vault.balance"), undefined);
  publicRestored.vault["_"]("steel-door");
  assert.equal(publicRestored("vault.balance"), 44);

  const legacySnapshot = clone(publicSnapshot);
  legacySnapshot.memories = clone(me._memories);

  const legacyRestored = new ME();
  legacyRestored.importSnapshot(legacySnapshot);

  assert.equal(legacyRestored("profile.name"), "Legacy");
  assert.equal(legacyRestored("vault"), undefined);
  assert.equal(legacyRestored("vault.balance"), undefined);
  legacyRestored.vault["_"]("steel-door");
  assert.equal(legacyRestored("vault.balance"), 44);
});

await test("phase1 selector [] fixed id", () => {
  const me = new ME();
  me.finca.lote[1].kilos(100);
  me.finca.lote[1].precio(45);
  assert.equal(me("finca.lote[1].kilos"), 100);
  assert.equal(me("finca.lote[1].precio"), 45);
});

await test("phase2 iterator broadcast [i] with '='", () => {
  const me = new ME();
  me.finca.lote[1].kilos(100);
  me.finca.lote[1].precio(45);
  me.finca.lote[2].kilos(120);
  me.finca.lote[2].precio(50);

  me.finca["lote[i]"]["="]("total", "finca.lote[i].kilos * finca.lote[i].precio");

  assert.equal(me("finca.lote[1].total"), 4500);
  assert.equal(me("finca.lote[2].total"), 6000);
});

await test("phase3 filter read + phase3.1 logical filters", () => {
  const me = new ME();
  me.finca.lote[1].kilos(100);
  me.finca.lote[1].precio(45);
  me.finca.lote[2].kilos(120);
  me.finca.lote[2].precio(50);
  me.finca.lote[3].kilos(130);
  me.finca.lote[3].precio(40);

  const andFilter = me("finca.lote[kilos > 100 && precio >= 50].kilos");
  const orFilter = me("finca.lote[kilos > 125 || precio == 45].precio");
  assert.deepEqual(andFilter, { "2": 120 });
  assert.deepEqual(orFilter, { "1": 45, "3": 40 });
});

await test("phase3.1 filtered broadcast for '='", () => {
  const me = new ME();
  me.transporte.camion[1].km(500);
  me.transporte.camion[1].diesel(100);
  me.transporte.camion[2].km(1000);
  me.transporte.camion[2].diesel(350);
  me.transporte.camion[3].km(700);
  me.transporte.camion[3].diesel(120);

  me.transporte["camion[diesel > 200]"]["="]("alerta", "true");

  assert.equal(me("transporte.camion[1].alerta"), undefined);
  assert.equal(me("transporte.camion[2].alerta"), true);
  assert.equal(me("transporte.camion[3].alerta"), undefined);
});

await test("phase4 multi-select and range", () => {
  const me = new ME();
  me.finca.lote[1].kilos(100);
  me.finca.lote[2].kilos(120);
  me.finca.lote[3].kilos(80);
  me.finca.lote[4].kilos(130);

  assert.deepEqual(me("finca.lote[[1,3,4]].kilos"), { "1": 100, "3": 80, "4": 130 });
  assert.deepEqual(me("finca.lote[2..4].kilos"), { "2": 120, "3": 80, "4": 130 });
});

await test("phase5 transform projection", () => {
  const me = new ME();
  me.finca.lote[1].kilos(100);
  me.finca.lote[2].kilos(120);
  me.finca.lote[3].kilos(80);

  const projected = me("finca.lote[x => x.kilos * 0.9]");
  assert.deepEqual(projected, { "1": 90, "2": 108, "3": 72 });
});

await test("runtime escape plane exposes reflective kernel helpers", () => {
  const me = new ME();
  me.profile.name("Abella");

  assert.equal(me["!"].docs.kind, "runtime-surface");
  assert.deepEqual(me["!"].docs.namespaces, [
    "inspect",
    "explain",
    "identity",
    "currentExpression",
    'prove',
    "memories",
    "snapshot",
    "runtime",
    "methods",
  ]);

  const inspect = me["!"].inspect();
  assert.equal(Array.isArray(inspect.memories), true);
  assert.equal(inspect.index["profile.name"], "Abella");

  assert.equal(me["!"].methods.inspect.path, "inspect");
  assert.equal(typeof me["!"].methods.inspect.docs, "string");
  assert.equal(me["!"].methods.identity.path, "identity");
  assert.equal(me["!"].methods.currentExpression.path, "currentExpression");
  assert.equal(me["!"].runtime.getRecomputeMode(), "eager");
  assert.equal(me["!"].methods.hydrate.path, "snapshot.hydrate");

  me["!"].runtime.setRecomputeMode("lazy");
  assert.equal(me["!"].runtime.getRecomputeMode(), "lazy");

  const snapshot = me["!"].snapshot.export();
  const me2 = new ME();
  me2["!"].snapshot.hydrate(snapshot);
  assert.equal(me2("profile.name"), "Abella");
  assert.equal(typeof me2["!"].snapshot.rehydrate, "function");
});

await test("explicit guest scope does not collapse back to owner scope", () => {
  const me = new ME();
  me.finance["_"]("k-2026");
  me.finance.fuel_price(99);
  me.finance.public_note("visible only to owner scope");

  assert.equal(me("finance.fuel_price"), 99);
  assert.equal(me("finance.public_note"), "visible only to owner scope");
  assert.equal(me.as(null)("finance.fuel_price"), undefined);
  assert.equal(me.as(null)("finance.public_note"), undefined);
});

await test("explain() masks stealth inputs while keeping public inputs visible", async () => {
  const me = new ME();
  await me.createIdentityRoot("dsl-contract-owner-fixture");
  me.finance["_"]("k-2026");
  me.finance.fuel_price(24.5);
  me.fleet.trucks[1].fuel(100);
  me.fleet.trucks[1]["="]("cost", "fuel * finance.fuel_price");
  me("fleet.trucks[1].cost");

  const explanation = me.explain("fleet.trucks.1.cost");
  assert.ok(explanation.derivation);

  const fuelInput = explanation.derivation.inputs.find((input) => input.path === "fleet.trucks.1.fuel");
  const priceInput = explanation.derivation.inputs.find((input) => input.path === "finance.fuel_price");

  assert.ok(fuelInput);
  assert.equal(fuelInput.origin, "public");
  assert.equal(fuelInput.masked, false);
  assert.equal(fuelInput.value, 100);

  assert.ok(priceInput);
  assert.equal(priceInput.origin, "stealth");
  assert.equal(priceInput.masked, true);
  assert.equal(priceInput.value, "●●●●");
});

await test("explain() exposes expr plus recompute wave metadata for the selected target", () => {
  const me = new ME();
  me.units[1].seed(1);
  me.units[1]["="]("mid", "seed + 1");
  me.units[1]["="]("out", "mid * 2");

  me.units[1].seed(2);

  const trace = me.explain("units.1.out");

  assert.equal(trace.expr, "mid * 2");
  assert.deepEqual(trace.meta.dependsOn, ["units.1.mid"]);
  assert.equal(trace.meta.k, 2);
  assert.deepEqual(trace.meta.recomputed, ["units.1.mid", "units.1.out"]);
  assert.equal(trace.meta.sourcePath, "units.1.seed");
});

await test("secret branch blobs are non-deterministic across identical writes", () => {
  const me = new ME();
  me.wallet["_"]("steel-door");
  me.wallet.balance(100);

  const firstBlob = me.encryptedBranches.wallet.balance_root;
  assert.equal(typeof firstBlob, "string");

  me.wallet.balance(100);
  const secondBlob = me.encryptedBranches.wallet.balance_root;

  assert.notEqual(secondBlob, firstBlob);
  assert.equal(me("wallet"), undefined);
  assert.equal(me("wallet.balance"), 100);
});

await test("tampered v2 secret blobs fail closed", () => {
  const me = new ME();
  me.setSecretBlobVersionForTesting("v2");
  me.wallet["_"]("steel-door");
  me.wallet.balance(100);

  const snapshot = clone(me.exportSnapshot());
  const chunks = snapshot.encryptedBranches.wallet;
  const chunkKey = Object.keys(chunks)[0];
  chunks[chunkKey] = flipLastHexNibble(chunks[chunkKey]);

  const me2 = new ME();
  me2.rehydrate(snapshot);

  assert.equal(me2("wallet"), undefined);
  assert.equal(me2("wallet.balance"), undefined);
});

await test("legacy xor secret snapshots still decrypt after v2 hardening", () => {
  const rawSecret = "legacy-steel-door";
  const effectiveScopeSecret = hashFn(`root::${rawSecret}`);
  const legacyBlob = legacyXorEncrypt({ payload: 42 }, effectiveScopeSecret, ["vault"]);

  const snapshot = {
    memories: [],
    localSecrets: { vault: rawSecret },
    localNoises: {},
    encryptedBranches: {
      vault: {
        payload_root: legacyBlob,
      },
    },
    keySpaces: {},
  };

  const me = new ME();
  me.rehydrate(snapshot);

  assert.equal(me("vault"), undefined);
  assert.equal(me("vault.payload"), 42);
});

await test("secret caches stay bounded under broad secret traversal", () => {
  const me = new ME();
  const total = 320;
  me.vault["_"]("bounded-cache");

  for (let i = 0; i < total; i++) {
    me.vault[`entry_${i}`].payload(i);
  }

  for (let i = 0; i < total; i++) {
    assert.equal(me(`vault.entry_${i}.payload`), i);
  }

  assert.equal(me("vault"), undefined);
  assert.ok(me.scopeCache.size <= 256);
  assert.ok(me.effectiveSecretCache.size <= 256);
  assert.ok(me.decryptedBranchCache.size <= 64);
});

console.log("✅ Phase 6 contract suite passed");
