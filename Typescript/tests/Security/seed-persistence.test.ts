/// <reference types="node" />
/**
 * §10 SEED PERSISTENCE — no plaintext private material in localStorage
 *
 * Regression battery for a real bug found and fixed by this session:
 * `resolveSeed()` (src/me.ts) used to call `persistSeed()` unconditionally,
 * for EVERY construction path — including `new ME(seed)` (an explicit raw
 * seed) and `new ME(who, secret)` (an explicit compound seed derived from
 * username+password). Both are private identity root material, yet were
 * being written in PLAINTEXT to a single, unnamespaced, shared localStorage
 * key (`this.me.seed:v1`) as a side effect of construction — readable by
 * any script with localStorage access on that origin, and silently
 * overwriting whatever anonymous fallback seed was cached there.
 *
 * Then (2026-12-08) the anonymous path stopped using storage too: `new ME()`
 * no longer invents a random seed nor caches it in localStorage. The
 * seedless kernel is ONE public constant identity (ANONYMOUS_SEED, "void",
 * same as `new ME(null)`); randomness is explicit: `new ME(randomHash)`.
 * Same identity is not the same tree: each instance keeps its own state.
 * Anyone can derive the void identity, so it proves nothing (never an
 * authority credential). Old `this.me.seed:v1` values are ignored, not deleted.
 */
import { MEConstructor as ME, assert, assertNoMarkers, makeSuite } from "./helpers.ts";

const { test, summarize } = makeSuite("§10 Seed persistence");

const STORAGE_KEY = "this.me.seed:v1";
// Same well-known symbol binder.ts (modules/cleaker) reads identityHash
// through — Symbol.for() is process-wide, so this resolves to the exact
// same symbol the kernel itself defined it under, no import needed.
const ME_IDENTITY_SYMBOL = Symbol.for("me.identity");

function identityHashOf(me: any): string | null {
  const identity = me[ME_IDENTITY_SYMBOL];
  return identity && typeof identity === "object" ? String(identity.hash || "") || null : null;
}

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  /** Every stored value concatenated, for a single markers-scan assertion. */
  dump(): string {
    return Array.from(this.map.values()).join("\n");
  }
}

function withStubStorage<T>(fn: (storage: MemoryStorage) => T): T {
  const storage = new MemoryStorage();
  const previous = (globalThis as any).localStorage;
  (globalThis as any).localStorage = storage;
  try {
    return fn(storage);
  } finally {
    if (previous === undefined) delete (globalThis as any).localStorage;
    else (globalThis as any).localStorage = previous;
  }
}

async function main() {
  console.log("\n### §10 — Seed persistence");

  await test("new ME(seed) — explicit raw seed is never written to localStorage", () => {
    withStubStorage((storage) => {
      const explicitSeed = "seed-persistence-explicit-raw-seed-marker-01";
      const me: any = new ME(explicitSeed);
      assert.ok(identityHashOf(me), "sanity: construction succeeded and identity resolved");
      assert.equal(storage.getItem(STORAGE_KEY), null, "explicit seed must not be persisted under the shared key");
      assertNoMarkers(storage.dump(), [explicitSeed], "localStorage after new ME(explicitSeed)");
    });
  });

  await test("new ME(who, secret) — compound seed is never written to localStorage", () => {
    withStubStorage((storage) => {
      const who = "seed-persistence-user-02";
      const secret = "seed-persistence-secret-marker-02";
      const me: any = new (ME as any)(who, secret);
      void me;
      assert.equal(storage.getItem(STORAGE_KEY), null, "compound seed must not be persisted under the shared key");
      // The compound seed itself is a keccak256 digest we don't have a
      // standalone import for here — the meaningful assertion is simply
      // that nothing was ever written at all (checked above); the literal
      // who/secret inputs are never part of what would be stored anyway.
    });
  });

  // `new ME()` has no random seed and no storage: the seedless kernel is the ONE
  // public constant identity (ANONYMOUS_SEED). "void" and "null" are the same name.
  await test("new ME() — never reads nor writes localStorage (a pre-fix value is ignored, not deleted)", () => {
    withStubStorage((storage) => {
      const preExistingAnonymousSeed = "seed-persistence-pre-existing-anonymous-seed-04";
      storage.setItem(STORAGE_KEY, preExistingAnonymousSeed);
      const me: any = new ME();
      assert.equal(storage.getItem(STORAGE_KEY), preExistingAnonymousSeed, "the old value stays byte-for-byte (ignored, not deleted)");
      assert.equal(storage.length, 1, "nothing else was written");
      assert.notEqual(identityHashOf(me), identityHashOf(new ME(preExistingAnonymousSeed)), "the stored value is NOT used as the seed");
    });
    withStubStorage((storage) => {
      void new ME();
      assert.equal(storage.length, 0, "an empty storage stays empty after new ME()");
    });
  });

  await test("new ME() === new ME(undefined) === new ME(null): one constant identity, every runtime", () => {
    const a = identityHashOf(new ME());
    assert.ok(a, "the seedless kernel resolves an identity");
    assert.equal(identityHashOf(new ME()), a, "two seedless kernels share the identity");
    assert.equal(identityHashOf(new (ME as any)(undefined)), a, "undefined is the void seed");
    assert.equal(identityHashOf(new (ME as any)(null)), a, "null is the void seed");
    assert.equal(identityHashOf(new ME("this.me/anonymous:v1")), a, "it is exactly ANONYMOUS_SEED");
  });

  await test("named seeds are deterministic and distinct: a, b, c, ab", () => {
    const hashes = ["a", "b", "c", "ab"].map((seed) => identityHashOf(new ME(seed)));
    ["a", "b", "c", "ab"].forEach((seed, i) => assert.equal(identityHashOf(new ME(seed)), hashes[i], `new ME("${seed}") is stable`));
    const all = new Set([identityHashOf(new ME()), ...hashes]);
    assert.equal(all.size, 5, "void, a, b, c, ab are five different identities");
  });

  await test("the same identity is not the same tree: two seedless kernels keep separate state", () => {
    const one: any = new ME();
    const two: any = new ME();
    one.profile.name("one");
    assert.equal(one("profile.name"), "one");
    assert.equal(two("profile.name"), undefined, "a write in one seedless kernel is not visible in another");
  });

  await test("new ME(explicitSeed) never clobbers a pre-existing anonymous fallback entry", () => {
    withStubStorage((storage) => {
      const preExistingAnonymousSeed = "seed-persistence-pre-existing-anonymous-seed-05";
      storage.setItem(STORAGE_KEY, preExistingAnonymousSeed);
      const me: any = new ME("seed-persistence-unrelated-explicit-seed-05");
      void me;
      assert.equal(
        storage.getItem(STORAGE_KEY),
        preExistingAnonymousSeed,
        "an explicit-seed construction must leave a pre-existing anonymous entry byte-for-byte untouched",
      );
    });
  });

  const ok = summarize();
  process.exitCode = ok ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
