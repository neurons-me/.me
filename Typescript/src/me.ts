/**
 * 𓋹 .me Semantic Kernel
 * ---------------------------------------------------------
 * Core Logic & O(k) Complexity Architecture
 * Designed and Authored by: J. Abella Eggleton (suiGn)
 * Location: Cordoba, Veracruz, Mexico | 2026
 *
 * Intellectual Property Note:
 * This kernel implements a custom Inverted Dependency Index
 * and a Hermetic RPN Evaluator for deterministic inference.
 * Licensed under MIT.
 * ---------------------------------------------------------
 */
import sha3 from "js-sha3";
import { evaluateAggregate } from "./aggregate.ts";
import {
  deriveBranchProofSeed,
  detectBlobVersion,
  enableBlobCryptoDebug,
  encryptBlobV3,
  exportEd25519PublicKey,
  exportP256PublicKey,
  generateP256KeyPair,
  importP256PublicKey,
  importEd25519SigningKey,
  normalizeProofMessage,
  signEd25519Proof,
  takeBlobCryptoDebugWindow,
  unwrapSecretV1,
  wrapSecretV1,
} from "./crypto.ts";
import * as Core from "./core.ts";
import type { PathExprClass } from "./path-expr.ts";
import * as Derivation from "./derivation.ts";
import * as Evaluator from "./evaluator.ts";
import { createInitialKernelFields } from "./kernel-state.ts";
import { toPublicMemories } from "./memory-redaction.ts";
import {
  isDefineOpCall,
  isEvalCall,
  isIdentityCall,
  isNoiseScopeCall,
  isPointerCall,
  isQueryCall,
  isRemoveCall,
  isSecretScopeCall,
  opKind,
} from "./operators.ts";
import * as ProxyRuntime from "./proxy.ts";
import * as Secret from "./secret.ts";
import { collectSecretChainV3 } from "./secret-context.ts";
import {
  changeIdentityPassword as changeIdentityPasswordImpl,
  createIdentityRoot as createIdentityRootImpl,
  currentIdentityRootId,
  exportIdentityRootBackup as exportIdentityRootBackupImpl,
  hasIdentityRoot as hasIdentityRootImpl,
  importIdentityRootBackup as importIdentityRootBackupImpl,
  isIdentityUnlocked as isIdentityUnlockedImpl,
  lockIdentity as lockIdentityImpl,
  resetIdentityRootForIdentityTransition,
  rotateIdentityRoot as rotateIdentityRootImpl,
  unlockIdentity as unlockIdentityImpl,
} from "./identity-context.ts";
import type { RotateIdentityRootResult } from "./identity-context.ts";
import { migrateBranchesToV4, migrateValuesToV4 } from "./identity-migration.ts";
import type { MigrateBranchesToV4Report, MigrateValuesToV4Report } from "./identity-migration.ts";
import { enableDiskStoreDebug, takeDiskStoreDebugWindow } from "./instance-store.ts";
import { buildVectorIndex as buildVectorIndexSidecar, searchVector as searchVectorSidecar } from "./vector-index.ts";
import { searchExact as searchExactVectors } from "./vector-scan.ts";
import {
  ME_EXPRESSION_SYMBOL,
  ME_IDENTITY_SYMBOL,
  ME_RESEED_SYMBOL,
  ME_SEED_SYMBOL,
  ME_SET_ACTIVE_EXPRESSION_SYMBOL,
  NODE_INSPECT_CUSTOM,
} from "./kernel-symbols.ts";
import type {
  EncryptedBlob,
  EncryptedBranchPlane,
  IdentityRootEnvelope,
  KernelMemory,
  MappingInstruction,
  MEBranchScopeCacheEntry,
  MEBlobV3KeyCacheEntry,
  MEDecryptedBranchCacheEntry,
  MEDecryptedValueCacheEntry,
  MEDerivationRecord,
  MEIteratorRule,
  MEEffectiveSecretCacheEntry,
  MEKernelLike,
  MEOptions,
  MERecomputeWave,
  MEVectorIndex,
  MEVectorIndexBuildOptions,
  MEVectorIndexBuildResult,
  MEVectorSearchOptions,
  MEVectorSearchResult,
  MESearchExactOptions,
  MESearchExactResult,
  MEProxy,
  MEProofInput,
  MEProofResult,
  MESnapshot,
  MESnapshotInput,
  MeTargetAst,
  Memory,
  OperatorRegistry,
  ReplayMemoryInput,
  P256PublicKeyCoordinates,
  SemanticPath,
  StoredWrappedKey,
  WrappedSecretClass,
  WrappedSecretPolicy,
  WrappedSecretV1,
} from "./types.ts";
import * as Utils from "./utils.ts";

export type { MEProxy } from "./types.ts";

const DEFAULT_SEED_STORAGE_KEY = "this.me.seed:v1";
const IDENTITY_HASH_DOMAIN = "this.me/identity:v1::";
const COMPOUND_SEED_DOMAIN = "me.seed/compound:v1::";

const { keccak256 } = sha3;

let runtimeDefaultSeed: string | null = null;

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function generateSeed(): string {
  const cryptoRef = globalThis.crypto;
  if (!cryptoRef?.getRandomValues) {
    throw new Error("Secure random values are required to initialize .me.");
  }
  const bytes = new Uint8Array(32);
  cryptoRef.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function normalizeSeedInput(seed: unknown): string | undefined {
  if (seed === undefined || seed === null) return undefined;
  return typeof seed === "string" ? seed : String(seed);
}

function deriveIdentityHash(seed: string): string {
  return keccak256(IDENTITY_HASH_DOMAIN + seed);
}

function deriveCompoundSeed(who: string, secret: string): string {
  return keccak256(COMPOUND_SEED_DOMAIN + who + "::" + secret);
}

function normalizeRootNamespace(rootNamespace: string): string {
  return String(rootNamespace || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/g, "")
    .replace(/^\.+/, "")
    .replace(/\.+$/g, "");
}

function readStoredSeed(): string | undefined {
  if (runtimeDefaultSeed !== null) return runtimeDefaultSeed;
  try {
    const stored = globalThis.localStorage?.getItem(DEFAULT_SEED_STORAGE_KEY);
    if (stored !== null) {
      runtimeDefaultSeed = stored;
      return stored;
    }
  } catch {
    // Storage access is best-effort only; ephemeral runtimes fall back to memory.
  }
  return undefined;
}

function persistSeed(seed: string): void {
  runtimeDefaultSeed = seed;
  try {
    globalThis.localStorage?.setItem(DEFAULT_SEED_STORAGE_KEY, seed);
  } catch {
    // Ignore storage failures; the current runtime still retains the active seed.
  }
}

function resolveSeed(seed: unknown): string {
  const normalized = normalizeSeedInput(seed);
  // An explicit seed — either the raw 1-arg `new ME(seed)` form, or the
  // compound seed `new ME(who, secret)` derives before ever reaching here
  // (see the constructor: `resolveSeed(deriveCompoundSeed(...))`) — IS the
  // caller's private identity root. It must never be written to
  // `DEFAULT_SEED_STORAGE_KEY`: that key is a single, unnamespaced,
  // plaintext localStorage slot meant only to give an ANONYMOUS `new ME()`
  // (no seed, no compound secret) a stable identity across page reloads —
  // every explicit-seed construction used to fall through the same
  // `persistSeed()` call and silently overwrite it with real key material
  // in plaintext, readable by any script with localStorage access on that
  // origin. Returning immediately here also leaves `runtimeDefaultSeed`
  // (the in-memory cache backing the anonymous path) untouched, so an
  // explicit identity can never leak into becoming a later anonymous
  // `new ME()`'s fallback seed either.
  if (normalized !== undefined) return normalized;

  // Anonymous fallback only: no seed and no compound secret were given, so
  // this instance's identity IS whatever was previously cached for this
  // origin (or a freshly generated one) — persisting it here is the whole
  // point, and is unchanged from before this fix. `readStoredSeed()` keeps
  // reading the SAME `DEFAULT_SEED_STORAGE_KEY` a pre-fix runtime already
  // wrote to, so an anonymous kernel created before this fix still resolves
  // to its same seed after upgrading — no migration step needed for that
  // case, only explicit-seed callers stop being persisted going forward.
  const resolved = readStoredSeed() ?? generateSeed();
  persistSeed(resolved);
  return resolved;
}

/**
 * The `.me` Semantic Kernel.
 *
 * This is the core class of `.me`. When you do `new ME(seed?)` or
 * `new ME(who, secret)`, you get much more than
 * a normal class instance:
 *
 * - a stateful semantic kernel that manages memories, indexes, secrets, and derivations
 * - a callable proxy that lets you interact with infinite semantic paths like
 *   `me.profile.name("Jose")`, `me("profile.name")`, or `me.wallet["_"]("key")`
 *
 * Important:
 *
 * - this generated page only shows the explicit class API documented below
 * - the main user experience is the callable proxy / DSL, documented in
 *   [Runtime Surface](/Runtime-Surface),
 *   [Proxy Calls](/Proxy-Calls),
 *   [Operators](/Operators), and
 *   [Syntax](/Syntax)
 */

/** One-time process warning for deprecated {@link ME.withScope}. */
let withScopeDeprecationWarned = false;
function warnWithScopeDeprecatedOnce(): void {
  if (withScopeDeprecationWarned) return;
  withScopeDeprecationWarned = true;
  console.warn(
    "[this.me] ME#withScope is deprecated and does not restrict reads on existing handles. " +
      "Migrate to me.as(key|null) and read through the returned handle. See CHANGELOG / TypeDoc.",
  );
}

export class ME {
  [key: string]: any;
  private static readonly RUNTIME_ESCAPE_TOKEN = ProxyRuntime.RUNTIME_ESCAPE_TOKEN;
  #seed!: string;
  #identityHash!: string;
  #activeExpression: string | null = null;

  /** @internal Low-level crypto helper kept out of the main public docs surface. */
  static generateP256KeyPair = generateP256KeyPair;
  /** @internal Low-level crypto helper kept out of the main public docs surface. */
  static exportP256PublicKey = exportP256PublicKey;
  /** @internal Low-level crypto helper kept out of the main public docs surface. */
  static importP256PublicKey = importP256PublicKey;
  /** @internal Low-level crypto helper kept out of the main public docs surface. */
  static wrapSecretV1(input: {
    secret: Uint8Array | string;
    recipientPublicKey: CryptoKey | P256PublicKeyCoordinates;
    kid: string;
    class: WrappedSecretClass;
    publicKey?: P256PublicKeyCoordinates;
    policy?: WrappedSecretPolicy;
  }): Promise<WrappedSecretV1> {
    return wrapSecretV1(input);
  }
  /** @internal Low-level crypto helper kept out of the main public docs surface. */
  static unwrapSecretV1(
    envelope: WrappedSecretV1,
    recipientPrivateKey: CryptoKey,
    output: "bytes" | "utf8" = "bytes",
  ): Promise<Uint8Array | string> {
    return unwrapSecretV1(envelope, recipientPrivateKey, output);
  }

  private localSecrets!: Record<string, string>;
  private localNoises!: Record<string, string>;
  private branchStore!: NonNullable<MEOptions["store"]>;
  private secretBlobVersion!: "v2" | "v3";
  private keySpaces!: Record<string, StoredWrappedKey>;
  private recipientKeyring!: Record<string, CryptoKey>;
  private index!: Record<string, any>;
  private _memories!: KernelMemory[];
  private derivations!: Record<string, MEDerivationRecord>;
  private iteratorRules!: Record<string, MEIteratorRule>;
  private refSubscribers!: Record<string, Set<string>>;
  private recomputeMode!: "eager" | "lazy";
  private refVersions!: Record<string, number>;
  private derivationRefVersions!: Record<string, Record<string, number>>;
  private staleDerivations!: Set<string>;
  private lastRecomputeWaveByTarget!: Record<string, MERecomputeWave>;
  private activeRecomputeWave!: MERecomputeWave | null;
  private secretEpoch!: number;
  private scopeCache!: Map<string, MEBranchScopeCacheEntry>;
  private compiledEvalMemo!: Map<string, unknown>;
  private effectiveSecretCache!: Map<string, MEEffectiveSecretCacheEntry>;
  private decryptedBranchCache!: Map<string, MEDecryptedBranchCacheEntry>;
  private writeBranchCache!: Map<string, MEDecryptedBranchCacheEntry>;
  private decryptedValueCache!: Map<string, MEDecryptedValueCacheEntry>;
  private v3KeyCache!: Map<string, MEBlobV3KeyCacheEntry>;
  private vectorIndexes!: Map<string, MEVectorIndex>;
  private readonly secretChunkSize!: number;
  private readonly secretHashBuckets!: number;
  private readonly unsafeEval!: boolean;
  private operators!: Record<string, { kind: string }>;
  _ownerScope: string | null = null;
  _currentCallerScope: string | null | undefined = undefined;

  /**
   * Public redacted memory log.
   * This never exposes internal forensic fields such as `effectiveSecret`.
   */
  get memories(): Memory[] {
    return toPublicMemories(this._memories);
  }

  get encryptedBranches(): EncryptedBranchPlane {
    return this.branchStore.view();
  }

  set encryptedBranches(value: EncryptedBranchPlane) {
    this.branchStore.importData(value && typeof value === "object" ? value : {});
  }

  constructor(seed?: string, options?: MEOptions);
  constructor(who: string, secret: string, options?: MEOptions);
  constructor(seed?: string, secretOrOptions: string | MEOptions = {}, options: MEOptions = {}) {
    const hasCompoundSecret = typeof secretOrOptions === "string";
    if (hasCompoundSecret && typeof seed !== "string") {
      throw new Error("COMPOUND_SEED_WHO_REQUIRED");
    }
    const compoundWho = hasCompoundSecret ? seed as string : null;
    const compoundSecret = hasCompoundSecret ? secretOrOptions as string : null;
    const runtimeOptions: MEOptions = hasCompoundSecret ? options : secretOrOptions;
    Object.assign(this, createInitialKernelFields(runtimeOptions));
    this.#seed = hasCompoundSecret ? resolveSeed(deriveCompoundSeed(compoundWho!, compoundSecret!)) : resolveSeed(seed);
    this.#identityHash = deriveIdentityHash(this.#seed);
    this.#activeExpression = compoundWho;
    this.bumpSecretEpoch();
    this.rebuildIndex();
    Object.defineProperty(this as object, ME_SEED_SYMBOL, {
      configurable: true,
      enumerable: false,
      get: () => this.#seed,
    });
    Object.defineProperty(this as object, ME_EXPRESSION_SYMBOL, {
      configurable: true,
      enumerable: false,
      get: () => this.#activeExpression,
    });
    Object.defineProperty(this as object, ME_IDENTITY_SYMBOL, {
      configurable: true,
      enumerable: false,
      get: () => ({
        hash: this.#identityHash,
        expression: this.#activeExpression,
      }),
    });
    Object.defineProperty(this as object, ME_SET_ACTIVE_EXPRESSION_SYMBOL, {
      configurable: true,
      enumerable: false,
      value: (expression: string | null) => {
        this.#activeExpression = expression;
      },
    });
    // me("ana", "luna") → seed = keccak256("me.seed/compound:v1::" + who + "::" + secret)
    // Derives a deterministic compound seed and re-initialises the kernel identity.
    Object.defineProperty(this as object, ME_RESEED_SYMBOL, {
      configurable: true,
      enumerable: false,
      value: (who: string, secret: string) => {
        this.#seed = deriveCompoundSeed(who, secret);
        this.#identityHash = deriveIdentityHash(this.#seed);
        this.#activeExpression = who;
        // Full identity transition: per the Identity-Bound Secrets design
        // (decision #2), switching (who, secret) must not carry over any
        // access from the previous identity — neither its private root nor
        // the raw `_()`/`~()` values that were sitting in localSecrets/
        // localNoises (those aren't bound to #seed today and would
        // otherwise keep decrypting the old identity's v3 branches).
        resetIdentityRootForIdentityTransition(this as unknown as MEKernelLike);
        this.localSecrets = {};
        this.localNoises = {};
        this.protectedScopeKeys.clear();
        (this as any)._ownerScope = null;
        this.bumpSecretEpoch();
        this.rebuildIndex();
      },
    });
    const rootProxy = this.createProxy([]);
    Object.setPrototypeOf(rootProxy as any, ME.prototype);
    Object.assign(rootProxy as any, this);
    Object.defineProperty(rootProxy as object, NODE_INSPECT_CUSTOM, {
      configurable: true,
      enumerable: false,
      value: () => ({
        seed: this.#seed,
        expression: this.#activeExpression,
      }),
    });
    Object.defineProperty(rootProxy as object, ME_SEED_SYMBOL, {
      configurable: true,
      enumerable: false,
      get: () => this.#seed,
    });
    Object.defineProperty(rootProxy as object, ME_EXPRESSION_SYMBOL, {
      configurable: true,
      enumerable: false,
      get: () => this.#activeExpression,
    });
    Object.defineProperty(rootProxy as object, ME_IDENTITY_SYMBOL, {
      configurable: true,
      enumerable: false,
      get: () => ({
        hash: this.#identityHash,
        expression: this.#activeExpression,
      }),
    });
    Object.defineProperty(rootProxy as object, ME_RESEED_SYMBOL, {
      configurable: true,
      enumerable: false,
      value: (who: string, secret: string) => {
        this.#seed = deriveCompoundSeed(who, secret);
        this.#identityHash = deriveIdentityHash(this.#seed);
        this.#activeExpression = who;
        // Full identity transition: per the Identity-Bound Secrets design
        // (decision #2), switching (who, secret) must not carry over any
        // access from the previous identity — neither its private root nor
        // the raw `_()`/`~()` values that were sitting in localSecrets/
        // localNoises (those aren't bound to #seed today and would
        // otherwise keep decrypting the old identity's v3 branches).
        resetIdentityRootForIdentityTransition(this as unknown as MEKernelLike);
        this.localSecrets = {};
        this.localNoises = {};
        this.protectedScopeKeys.clear();
        (this as any)._ownerScope = null;
        this.bumpSecretEpoch();
        this.rebuildIndex();
      },
    });
    // Namespace binding, at construction time, as plain configuration
    // data -- not a separate public method (see MEOptions.namespace's own
    // doc comment for why this replaced bindNamespace()). The option is
    // the root to mount on. `namespace` (top level: me("namespace")) is
    // where this `.me` is mounted: who.root when there is a who (the
    // compound-secret form, which already set #activeExpression above),
    // the root itself when there is none -- a namespace exists without a
    // who. An anonymous `.me` can look; prove() still requires an
    // expression, so it cannot act.
    // Deprecated, still written exactly as 4.3.0 wrote them, for readers
    // that use them (e.g. cleaker <= 4.0.0 bundled in this.gui):
    // profile.rootNamespace (the root) and, with a who, profile.namespace.
    if (runtimeOptions.namespace) {
      const rootNamespace = normalizeRootNamespace(runtimeOptions.namespace);
      if (!rootNamespace) throw new Error("ROOT_NAMESPACE_REQUIRED");
      const expression = String(this.#activeExpression || "").trim();
      const mount = expression ? `${expression}.${rootNamespace}` : rootNamespace;
      rootProxy.profile.rootNamespace(rootNamespace);
      if (expression) rootProxy.profile.namespace(mount);
      rootProxy.namespace(mount);
    }
    return rootProxy as unknown as ME;
  }

  /**
   * Inspect the current runtime state.
   * Returned memories are always public/redacted.
   */
  inspect(opts?: { last?: number }) {
    return Core.inspect(this as unknown as MEKernelLike, opts);
  }

  /**
   * Explain how a semantic path is derived.
   * Useful for debugging pointers, operators, and derived values.
   */
  explain(path: string) {
    return Derivation.explain(this as unknown as MEKernelLike, path);
  }

  /**
   * Execute a raw target string or parsed target AST without going through proxy property access.
   * Useful for tooling, explicit runtime dispatch, and tests.
   */
  execute(rawTarget: string | MeTargetAst, body?: any, operator?: string | null): any {
    return Core.execute(this as unknown as MEKernelLike, rawTarget, body, operator);
  }

  /**
   * Exact vector search over a collection-scoped secret branch backed by chunked columnar storage.
   * This is the correctness baseline used before approximate indexes such as IVF.
   */
  searchExact(
    scopePath: string | SemanticPath,
    query: ArrayLike<number>,
    options: MESearchExactOptions = {},
  ): MESearchExactResult {
    return searchExactVectors(this as unknown as MEKernelLike, scopePath, query, options);
  }

  /**
   * Build an approximate IVF sidecar for a collection-scoped secret vector corpus.
   * The sidecar lives outside the kernel log and is intended to reduce chunk decrypts during search.
   */
  buildVectorIndex(
    scopePath: string | SemanticPath,
    options: MEVectorIndexBuildOptions = {},
  ): MEVectorIndexBuildResult {
    return buildVectorIndexSidecar(this as unknown as MEKernelLike, scopePath, options);
  }

  /**
   * Approximate vector search backed by the IVF sidecar.
   * Uses centroids for coarse routing and exact scan only on the selected candidate chunks.
   */
  searchVector(
    scopePath: string | SemanticPath,
    query: ArrayLike<number>,
    options: MEVectorSearchOptions = {},
  ): MEVectorSearchResult {
    return searchVectorSidecar(this as unknown as MEKernelLike, scopePath, query, options);
  }

  private cloneValue<T>(value: T): T {
    return Utils.cloneValue(value);
  }

  private handleSelfTarget(operation: string, rawPath: string, body?: any): any {
    return Core.handleSelfTarget(this as unknown as MEKernelLike, operation, rawPath, body);
  }

  private handleKernelTarget(operation: string, rawPath: string, body?: any): any {
    return Core.handleKernelTarget(this as unknown as MEKernelLike, operation, rawPath, body);
  }

  private handleKernelRead(key: string): any {
    return Core.handleKernelRead(this as unknown as MEKernelLike, key);
  }

  private handleKernelExport(key: string): any {
    return Core.handleKernelExport(this as unknown as MEKernelLike, key);
  }

  private handleKernelImport(key: string, body: any): any {
    return Core.handleKernelImport(this as unknown as MEKernelLike, key, body);
  }

  private handleKernelReplay(key: string, body: any): any {
    return Core.handleKernelReplay(this as unknown as MEKernelLike, key, body);
  }

  private handleKernelRehydrate(key: string, body: any): any {
    return Core.handleKernelRehydrate(this as unknown as MEKernelLike, key, body);
  }

  private handleKernelGet(key: string): any {
    return Core.handleKernelGet(this as unknown as MEKernelLike, key);
  }

  private handleKernelSet(key: string, body: any): any {
    return Core.handleKernelSet(this as unknown as MEKernelLike, key, body);
  }

  private handleKeySpaceTarget(operation: string, keyId: string | null, body?: any): any {
    return Core.handleKeySpaceTarget(this as unknown as MEKernelLike, operation, keyId, body);
  }

  private inspectAtPath(scopeKey: string) {
    return Core.inspectAtPath(this as unknown as MEKernelLike, scopeKey);
  }

  private parseKeySpacePath(rawPath: string): { isKeySpace: boolean; keyId: string | null } {
    return Core.parseKeySpacePath(rawPath);
  }

  private readWrappedKey(keyId: string): WrappedSecretV1 {
    return Core.readWrappedKey(this as unknown as MEKernelLike, keyId);
  }

  private writeWrappedKey(keyId: string, body: any): WrappedSecretV1 {
    return Core.writeWrappedKey(this as unknown as MEKernelLike, keyId, body);
  }

  private openWrappedKey(
    keyId: string,
    body?: { recipientKeyId?: string; recipientPrivateKey?: CryptoKey; output?: "bytes" | "utf8" },
  ): Promise<Uint8Array | string> {
    return Core.openWrappedKey(this as unknown as MEKernelLike, keyId, body);
  }

  private normalizeExecutableTarget(rawTarget: string | MeTargetAst): MeTargetAst {
    return Core.normalizeExecutableTarget(this as unknown as MEKernelLike, rawTarget);
  }

  private parseExecutableTarget(rawTarget: string): MeTargetAst {
    return Core.parseExecutableTarget(rawTarget);
  }

  private splitTargetNamespace(
    namespaceWithContext: string,
    rawTarget: string,
  ): { namespace: string; contextRaw: string | null } {
    return Core.splitTargetNamespace(namespaceWithContext, rawTarget);
  }

  private normalizeExecutablePath(rawPath: string): { key: string; parts: SemanticPath } {
    return Core.normalizeExecutablePath(rawPath);
  }

  private findTopLevelIndex(input: string, needle: string): number {
    return Utils.findTopLevelIndex(input, needle);
  }

  /**
   * Export a portable public snapshot.
   * Snapshot memories are redacted and omit internal forensic fields.
   */
  exportSnapshot(): MESnapshot {
    return Core.exportSnapshot(this as unknown as MEKernelLike);
  }

  /**
   * Hydrate the runtime from a snapshot payload.
   * This is the primary restore API for bringing a saved kernel back to life in memory.
   */
  hydrate(snapshot: MESnapshotInput): void {
    return Core.hydrate(this as unknown as MEKernelLike, snapshot);
  }

  /**
   * Import a snapshot into the current runtime.
   * Accepts both redacted public snapshots and legacy/internal payloads.
   * Prefer `hydrate()` in user-facing code.
   */
  importSnapshot(snapshot: MESnapshotInput): void {
    return Core.importSnapshot(this as unknown as MEKernelLike, snapshot);
  }

  /**
   * Rehydrate the runtime from a snapshot payload.
   * Backward-compatible alias for `hydrate()`.
   */
  rehydrate(snapshot: MESnapshotInput): void {
    return Core.rehydrate(this as unknown as MEKernelLike, snapshot);
  }

  /**
   * Replay a memory log into the current runtime.
   * Accepts both public `Memory[]` and legacy/internal memory payloads.
   */
  replayMemories(memories: ReplayMemoryInput[]): void {
    return Core.replayMemories(this as unknown as MEKernelLike, memories);
  }

  /**
   * Ingest a single memory-like payload into the runtime.
   * Useful for tools that already operate at the memory-log layer.
   */
  learn(memory: unknown): void {
    return Core.learn(this as unknown as MEKernelLike, memory);
  }

  /**
   * Derive a branch-scoped proof for the current active expression.
   * This signs a canonical payload with an Ed25519 key deterministically derived
   * from the root seed and active branch expression.
   */
  async prove(input: MEProofInput): Promise<MEProofResult> {
    const expression = String(this.#activeExpression || "").trim();
    if (!expression) throw new Error("ACTIVE_EXPRESSION_REQUIRED");

    const rootNamespace = normalizeRootNamespace(input.rootNamespace);
    if (!rootNamespace) throw new Error("ROOT_NAMESPACE_REQUIRED");

    const timestamp = Date.now();
    const challenge = input.challenge == null ? null : String(input.challenge);
    const namespace = `${expression}.${rootNamespace}`;
    const branchSeed = await deriveBranchProofSeed(this.#seed, expression);
    const { privateKey, publicKey } = await importEd25519SigningKey(branchSeed);
    const payload = {
      identityHash: this.#identityHash,
      expression,
      namespace,
      rootNamespace,
      challenge,
      timestamp,
    };
    const message = normalizeProofMessage(payload);
    const signature = await signEd25519Proof(privateKey, message);
    const publicKeyRaw = await exportEd25519PublicKey(publicKey);

    return {
      identityHash: this.#identityHash,
      expression,
      namespace,
      rootNamespace,
      publicKey: publicKeyRaw,
      message,
      signature,
      timestamp,
    };
  }

  /**
   * Control whether derivations recompute eagerly or lazily.
   */
  setRecomputeMode(mode: "eager" | "lazy"): this {
    return Core.setRecomputeMode(this as unknown as MEKernelLike, mode) as unknown as this;
  }

  /**
   * Read the current derivation recompute mode.
   */
  getRecomputeMode(): "eager" | "lazy" {
    return Core.getRecomputeMode(this as unknown as MEKernelLike);
  }

  /** @internal Low-level keyring helper kept out of the main public docs surface. */
  installRecipientKey(recipientKeyId: string, privateKey: CryptoKey): this {
    return Core.installRecipientKey(this as unknown as MEKernelLike, recipientKeyId, privateKey) as unknown as this;
  }

  /** @internal Low-level keyring helper kept out of the main public docs surface. */
  uninstallRecipientKey(recipientKeyId: string): this {
    return Core.uninstallRecipientKey(this as unknown as MEKernelLike, recipientKeyId) as unknown as this;
  }

  /** @internal Low-level keyring helper kept out of the main public docs surface. */
  storeWrappedKey(keyId: string, envelope: WrappedSecretV1, options?: { recipientKeyId?: string }): this {
    return Core.storeWrappedKey(this as unknown as MEKernelLike, keyId, envelope, options) as unknown as this;
  }

  /**
   * Re-encrypt existing secret branch chunks into blob v3.
   * This remains useful after v3 became the default write path because older snapshots
   * and mixed runtimes may still carry branch blobs in v2 or legacy layouts.
   * It only touches `encryptedBranches`; it never rewrites historical memories.
   *
   * @internal Maintenance helper for secret-blob upgrades.
   */
  migrateEncryptedBranchesToV3(): {
    migratedScopes: number;
    migratedChunks: number;
    skipped: number;
    errors: number;
  } {
    const report = {
      migratedScopes: 0,
      migratedChunks: 0,
      skipped: 0,
      errors: 0,
    };

    for (const scopeKey of this.branchStore.listScopes()) {
      const scope = scopeKey.split(".").filter(Boolean);
      const scopeSecret = this.computeEffectiveSecret(scope);
      if (!scopeSecret) {
        report.skipped++;
        continue;
      }

      let migratedInScope = 0;
      try {
        const chunks = this.ensureScopeChunks(scope, scopeSecret);
        const chain = collectSecretChainV3(this as unknown as MEKernelLike, scope, "branch");
        for (const [chunkId, blob] of Object.entries(chunks)) {
          if (detectBlobVersion(blob as EncryptedBlob) === "v3") {
            report.skipped++;
            continue;
          }

          const data = this.getDecryptedChunk(scope, scopeSecret, chunkId);
          if (!data || typeof data !== "object") {
            report.errors++;
            continue;
          }

          this.setChunkBlob(scope, chunkId, encryptBlobV3(data, chain, "branch", scope), scopeSecret);
          migratedInScope++;
          report.migratedChunks++;
        }
      } catch {
        report.errors++;
      } finally {
        this.clearScopeChunkCache(scopeKey);
      }

      if (migratedInScope > 0) {
        report.migratedScopes++;
      }
    }

    return report;
  }

  // --- Identity-Bound Secrets: private root lifecycle ---
  // See typedocs/Identity-Bound-Secrets.md. These are thin delegations to
  // identity-context.ts (lifecycle) and identity-migration.ts (v3->v4);
  // the crypto itself lives in identity-root.ts / crypto.ts.

  /** Whether this kernel has ever created/imported an identity root (locked or not). */
  hasIdentityRoot(): boolean {
    return hasIdentityRootImpl(this as unknown as MEKernelLike);
  }

  /** Whether the identity root is currently unwrapped in this session. */
  isIdentityUnlocked(): boolean {
    return isIdentityUnlockedImpl(this as unknown as MEKernelLike);
  }

  /**
   * The current root's public, non-secret identifier — or null if none.
   * Named `currentIdentityRootId` (not `identityRootId`) because the raw
   * `identityRootId` string field already lives directly on kernel state
   * (see kernel-state.ts) — a same-named method would be shadowed by that
   * own data property the moment the instance is constructed.
   */
  currentIdentityRootId(): string | null {
    return currentIdentityRootId(this as unknown as MEKernelLike);
  }

  /**
   * Create a brand-new identity root, wrap it under `password`, and leave it
   * unlocked for the remainder of this session. Throws if a root already
   * exists — use `rotateIdentityRoot()` to replace one explicitly.
   */
  async createIdentityRoot(password: string, iterations?: number): Promise<{ rootId: string }> {
    return createIdentityRootImpl(this as unknown as MEKernelLike, password, iterations);
  }

  /**
   * Unlock the identity root for this session. Per Option B this never
   * restores branch `_()`/`~()` secrets — only `_()`/`~()` themselves do
   * that, explicitly, per scope. Throws on a wrong password.
   */
  async unlockIdentity(password: string): Promise<{ rootId: string }> {
    return unlockIdentityImpl(this as unknown as MEKernelLike, password);
  }

  /**
   * Lock the identity: wipe the unwrapped root and every derived-key /
   * decrypted-plaintext cache, and clear session-supplied `_()`/`~()`
   * values. See identity-context.ts for the documented limits of
   * JavaScript memory scrubbing this relies on.
   */
  lockIdentity(): void {
    return lockIdentityImpl(this as unknown as MEKernelLike);
  }

  /**
   * Change the password protecting the identity root. Re-wraps the SAME
   * root under the new password; branch ciphertext is untouched. Distinct
   * from `rotateIdentityRoot()` — never treat the two as interchangeable.
   */
  async changeIdentityPassword(oldPassword: string, newPassword: string): Promise<void> {
    return changeIdentityPasswordImpl(this as unknown as MEKernelLike, oldPassword, newPassword);
  }

  /**
   * Replace the identity root with a brand-new, independently-random one.
   * A real "rotate + re-encrypt every scope" migration platform is out of
   * scope for this phase (see typedocs/Identity-Bound-Secrets.md) — this
   * mints the new root/rootId and requires the caller to acknowledge that
   * v4 ciphertext under the OLD root becomes undecryptable from the new
   * one. v3 ciphertext is unaffected either way.
   */
  async rotateIdentityRoot(
    newPassword: string,
    options: { acknowledgeExistingV4CiphertextBecomesUnreadable: boolean; iterations?: number },
  ): Promise<RotateIdentityRootResult> {
    return rotateIdentityRootImpl(this as unknown as MEKernelLike, newPassword, options);
  }

  /**
   * Export the wrapped (ciphertext) root envelope for backup. Never returns
   * the raw root. Safe to persist/transmit; it is still password-protected.
   */
  exportIdentityRootBackup(): IdentityRootEnvelope {
    return exportIdentityRootBackupImpl(this as unknown as MEKernelLike);
  }

  /**
   * Restore a previously-exported envelope. Per Option B this never
   * auto-unlocks or auto-restores branch secrets — call `unlockIdentity()`
   * afterward. Refuses to overwrite a different existing root unless
   * `{ force: true }` is passed explicitly.
   */
  importIdentityRootBackup(envelope: IdentityRootEnvelope, options?: { force?: boolean }): { rootId: string } {
    return importIdentityRootBackupImpl(this as unknown as MEKernelLike, envelope, options);
  }

  /**
   * Re-encrypt existing v3 branch chunks into v4, scope by scope. Only
   * touches scopes whose secret is currently available AND whose identity
   * is unlocked; anything else is recorded pending and left untouched.
   * Resumable and idempotent — safe to call repeatedly as more secrets
   * become available in later sessions.
   * @internal Maintenance helper for the v3->v4 migration.
   */
  migrateEncryptedBranchesToV4(): MigrateBranchesToV4Report {
    return migrateBranchesToV4(this as unknown as MEKernelLike);
  }

  /**
   * Re-encrypt existing v3 root-scope value blobs into v4. Does not mutate
   * historical memory-log entries (would break hash-chain integrity,
   * axiom A8) — instead re-asserts each plaintext through the normal write
   * path, appending a new v4-encrypted memory entry. See
   * identity-migration.ts for the full reasoning.
   * @internal Maintenance helper for the v3->v4 migration.
   */
  migrateEncryptedValuesToV4(): MigrateValuesToV4Report {
    return migrateValuesToV4(this as unknown as MEKernelLike);
  }

  private bumpSecretEpoch(): void {
    return Secret.bumpSecretEpoch(this as unknown as MEKernelLike);
  }

  private normalizeArgs(args: any[]): any {
    return ProxyRuntime.normalizeArgs(args);
  }

  /**
   * Internal escape hatch for tests and controlled rollback verification.
   * Not part of the public runtime surface.
   */
  private setSecretBlobVersionForTesting(version: "v2" | "v3"): void {
    this.secretBlobVersion = version;
  }

  private opKind(op: string): string | null {
    return opKind(this.operators as OperatorRegistry, op);
  }

  private isSecretScopeCall(path: SemanticPath, expression: any): { scopeKey: string } | null {
    return isSecretScopeCall(this.operators as OperatorRegistry, path, expression);
  }

  private isNoiseScopeCall(path: SemanticPath, expression: any): { scopeKey: string } | null {
    return isNoiseScopeCall(this.operators as OperatorRegistry, path, expression);
  }

  private isPointerCall(path: SemanticPath, expression: any): { targetPath: string } | null {
    return isPointerCall(this.operators as OperatorRegistry, path, expression);
  }

  private isIdentityCall(path: SemanticPath, expression: any): { id: string; targetPath: SemanticPath } | null {
    return isIdentityCall(this.operators as OperatorRegistry, path, expression);
  }

  private isEvalCall(path: SemanticPath, expression: any) {
    return isEvalCall(this.operators as OperatorRegistry, path, expression);
  }

  private isQueryCall(path: SemanticPath, expression: any) {
    return isQueryCall(this.operators as OperatorRegistry, path, expression);
  }

  private isDefineOpCall(path: SemanticPath, expression: any): { op: string; kind: string } | null {
    return isDefineOpCall(path, expression);
  }

  private getPrevMemoryHash(): string {
    return Utils.getPrevMemoryHash(this as unknown as MEKernelLike);
  }

  private extractExpressionRefs(expr: string): string[] {
    return Derivation.extractExpressionRefs(expr);
  }

  private resolveRefPath(label: string, evalScope: SemanticPath): string | null {
    return Derivation.resolveRefPath(this as unknown as MEKernelLike, label, evalScope);
  }

  private unregisterDerivation(targetKey: string): void {
    return Derivation.unregisterDerivation(this as unknown as MEKernelLike, targetKey);
  }

  private getRefVersion(refPath: string): number {
    return Derivation.getRefVersion(this as unknown as MEKernelLike, refPath);
  }

  private bumpRefVersion(refPath: string): void {
    return Derivation.bumpRefVersion(this as unknown as MEKernelLike, refPath);
  }

  private snapshotDerivationRefVersions(targetKey: string): void {
    return Derivation.snapshotDerivationRefVersions(this as unknown as MEKernelLike, targetKey);
  }

  private registerDerivation(targetPath: SemanticPath, evalScope: SemanticPath, expr: string): void {
    return Derivation.registerDerivation(this as unknown as MEKernelLike, targetPath, evalScope, expr);
  }

  private recomputeTarget(targetKey: string): boolean {
    return Derivation.recomputeTarget(this as unknown as MEKernelLike, targetKey);
  }

  private isDerivationVersionStale(targetKey: string): boolean {
    return Derivation.isDerivationVersionStale(this as unknown as MEKernelLike, targetKey);
  }

  private ensureTargetFresh(targetKey: string): boolean {
    return Derivation.ensureTargetFresh(this as unknown as MEKernelLike, targetKey);
  }

  private invalidateFromPath(path: SemanticPath): void {
    return Derivation.invalidateFromPath(this as unknown as MEKernelLike, path);
  }

  private clearDerivationsByPrefix(prefixPath: SemanticPath): void {
    return Derivation.clearDerivationsByPrefix(this as unknown as MEKernelLike, prefixPath);
  }

  private commitMemoryOnly(
    targetPath: SemanticPath,
    operator: string | null,
    expression: any,
    value: any,
  ): KernelMemory {
    return Core.commitMemoryOnly(this as unknown as MEKernelLike, targetPath, operator, expression, value);
  }

  private commitValueMapping(
    targetPath: SemanticPath,
    expression: any,
    operator: string | null = null,
  ): KernelMemory {
    return Core.commitValueMapping(this as unknown as MEKernelLike, targetPath, expression, operator);
  }

  /**
   * @internal Escape hatch for controlled benchmarks that need the real batch writer
   * without going through the semantic proxy surface.
   */
  private _commitIndexedBatch(
    basePath: SemanticPath,
    startIndex: number,
    items: any[],
    operator: string | null = null,
  ): KernelMemory[] {
    return Core.commitIndexedBatch(this as unknown as MEKernelLike, basePath, startIndex, items, operator);
  }

  /**
   * @internal Benchmark hook: enable per-persist sizing metrics without routing
   * through the semantic proxy plane.
   */
  private _enablePersistSecretBranchDebug(enabled = true): this {
    (this as any).__persistSecretBranchDebug = {
      enabled,
      window: {
        writes: 0,
        columnarWrites: 0,
        maxBranchBytes: 0,
        maxCacheSeedBytes: 0,
        maxEncryptableBytes: 0,
        maxBlobBytes: 0,
        totalLoadChunkMs: 0,
        totalMaterializeMs: 0,
        totalCloneMs: 0,
        totalColumnarMaterializeMs: 0,
        totalPrepareColumnarMs: 0,
        totalKeyDeriveMs: 0,
        totalEncryptMs: 0,
        totalSetBlobMs: 0,
        maxLoadChunkMs: 0,
        maxMaterializeMs: 0,
        maxCloneMs: 0,
        maxColumnarMaterializeMs: 0,
        maxPrepareColumnarMs: 0,
        maxKeyDeriveMs: 0,
        maxEncryptMs: 0,
        maxSetBlobMs: 0,
        writeCacheHits: 0,
        writeCacheMisses: 0,
        totalWriteCacheHitMs: 0,
        maxWriteCacheHitMs: 0,
      },
    };
    return this;
  }

  /**
   * @internal Benchmark hook: drain the current persistSecretBranch window.
   */
  private _takePersistSecretBranchDebugWindow(): {
    writes: number;
    columnarWrites: number;
    maxBranchBytes: number;
    maxCacheSeedBytes: number;
    maxEncryptableBytes: number;
    maxBlobBytes: number;
    totalLoadChunkMs: number;
    totalMaterializeMs: number;
    totalCloneMs: number;
    totalColumnarMaterializeMs: number;
    totalPrepareColumnarMs: number;
    totalKeyDeriveMs: number;
    totalEncryptMs: number;
    totalSetBlobMs: number;
    maxLoadChunkMs: number;
    maxMaterializeMs: number;
    maxCloneMs: number;
    maxColumnarMaterializeMs: number;
    maxPrepareColumnarMs: number;
    maxKeyDeriveMs: number;
    maxEncryptMs: number;
    maxSetBlobMs: number;
    writeCacheHits: number;
    writeCacheMisses: number;
    totalWriteCacheHitMs: number;
    maxWriteCacheHitMs: number;
  } {
    const empty = {
      writes: 0,
      columnarWrites: 0,
      maxBranchBytes: 0,
      maxCacheSeedBytes: 0,
      maxEncryptableBytes: 0,
      maxBlobBytes: 0,
      totalLoadChunkMs: 0,
      totalMaterializeMs: 0,
      totalCloneMs: 0,
      totalColumnarMaterializeMs: 0,
      totalPrepareColumnarMs: 0,
      totalKeyDeriveMs: 0,
      totalEncryptMs: 0,
      totalSetBlobMs: 0,
      maxLoadChunkMs: 0,
      maxMaterializeMs: 0,
      maxCloneMs: 0,
      maxColumnarMaterializeMs: 0,
      maxPrepareColumnarMs: 0,
      maxKeyDeriveMs: 0,
      maxEncryptMs: 0,
      maxSetBlobMs: 0,
      writeCacheHits: 0,
      writeCacheMisses: 0,
      totalWriteCacheHitMs: 0,
      maxWriteCacheHitMs: 0,
    };
    const debug = (this as any).__persistSecretBranchDebug;
    const window = debug?.window ? { ...debug.window } : empty;
    if (debug) debug.window = { ...empty };
    return window;
  }

  /**
   * @internal Benchmark hook: configure the write-path chunk cache used only by
   * mutation flows. Disabled by default.
   */
  private _configureWriteBranchCache(enabled = true, limit = 8): this {
    (this as any).__writeBranchCacheConfig = {
      enabled,
      limit: Math.max(1, Math.floor(limit || 1)),
    };
    if (!enabled) {
      this.writeBranchCache.clear();
    }
    return this;
  }

  /**
   * @internal Benchmark hook: enable blob crypto allocation telemetry.
   */
  private _enableBlobCryptoDebug(enabled = true): this {
    enableBlobCryptoDebug(enabled);
    return this;
  }

  /**
   * @internal Benchmark hook: drain the current blob crypto telemetry window.
   */
  private _takeBlobCryptoDebugWindow(): {
    encryptCalls: number;
    decryptCalls: number;
    totalEncryptJsonMs: number;
    totalEncryptAsciiMs: number;
    totalEncryptKeystreamMs: number;
    totalEncryptXorMs: number;
    totalEncryptEncodeMs: number;
    maxEncryptJsonMs: number;
    maxEncryptAsciiMs: number;
    maxEncryptKeystreamMs: number;
    maxEncryptXorMs: number;
    maxEncryptEncodeMs: number;
    maxJsonBytes: number;
    maxClearBytes: number;
    maxKeystreamBytes: number;
    maxCiphertextBytes: number;
    maxHexBytes: number;
    maxEncryptResidentBytes: number;
    maxDecodedBytes: number;
    maxDecryptClearBytes: number;
    maxDecryptJsonBytes: number;
    maxDecryptResidentBytes: number;
    maxEncryptHeapDelta: number;
    maxEncryptExternalDelta: number;
    maxEncryptArrayBuffersDelta: number;
    maxDecryptHeapDelta: number;
    maxDecryptExternalDelta: number;
    maxDecryptArrayBuffersDelta: number;
  } {
    return takeBlobCryptoDebugWindow();
  }

  /**
   * @internal Benchmark hook: enable DiskStore serialization/allocation telemetry.
   */
  private _enableDiskStoreDebug(enabled = true): this {
    enableDiskStoreDebug(enabled);
    return this;
  }

  /**
   * @internal Benchmark hook: drain the current DiskStore telemetry window.
   */
  private _takeDiskStoreDebugWindow(): {
    appendCalls: number;
    readCalls: number;
    flushCalls: number;
    totalRecordStringifyMs: number;
    totalAppendMs: number;
    totalReadMs: number;
    totalFlushMs: number;
    maxRecordStringifyMs: number;
    maxAppendMs: number;
    maxReadMs: number;
    maxFlushMs: number;
    maxBlobBytes: number;
    maxRecordBytes: number;
    maxAppendResidentBytes: number;
    maxReadBufferBytes: number;
    maxReadResidentBytes: number;
    maxFlushIndexBytes: number;
    maxAppendHeapDelta: number;
    maxAppendExternalDelta: number;
    maxAppendArrayBuffersDelta: number;
    maxReadHeapDelta: number;
    maxReadExternalDelta: number;
    maxReadArrayBuffersDelta: number;
    maxFlushHeapDelta: number;
    maxFlushExternalDelta: number;
    maxFlushArrayBuffersDelta: number;
  } {
    return takeDiskStoreDebugWindow();
  }

  /**
   * @internal Benchmark hook: enable getDecryptedChunk cache/decrypt metrics.
   */
  private _enableDecryptedChunkDebug(enabled = true): this {
    (this as any).__decryptedChunkDebug = {
      enabled,
      window: {
        calls: 0,
        hits: 0,
        misses: 0,
        v2Misses: 0,
        v3Misses: 0,
        totalHitMs: 0,
        totalMissMs: 0,
        totalDecryptMs: 0,
        totalDecodeMs: 0,
        maxHitMs: 0,
        maxMissMs: 0,
        maxDecryptMs: 0,
        maxDecodeMs: 0,
      },
    };
    return this;
  }

  /**
   * @internal Benchmark hook: drain the current getDecryptedChunk window.
   */
  private _takeDecryptedChunkDebugWindow(): {
    calls: number;
    hits: number;
    misses: number;
    v2Misses: number;
    v3Misses: number;
    totalHitMs: number;
    totalMissMs: number;
    totalDecryptMs: number;
    totalDecodeMs: number;
    maxHitMs: number;
    maxMissMs: number;
    maxDecryptMs: number;
    maxDecodeMs: number;
  } {
    const empty = {
      calls: 0,
      hits: 0,
      misses: 0,
      v2Misses: 0,
      v3Misses: 0,
      totalHitMs: 0,
      totalMissMs: 0,
      totalDecryptMs: 0,
      totalDecodeMs: 0,
      maxHitMs: 0,
      maxMissMs: 0,
      maxDecryptMs: 0,
      maxDecodeMs: 0,
    };
    const debug = (this as any).__decryptedChunkDebug;
    const window = debug?.window ? { ...debug.window } : empty;
    if (debug) debug.window = { ...empty };
    return window;
  }

  private commitMapping(instruction: MappingInstruction, fallbackOperator: string | null = null): KernelMemory | undefined {
    return Core.commitMapping(this as unknown as MEKernelLike, instruction, fallbackOperator);
  }

  private tryResolveEvalTokenValue(
    token: string,
    evalScopePath: SemanticPath,
  ): { ok: true; value: any } | { ok: false } {
    return Evaluator.tryResolveEvalTokenValue(this as unknown as MEKernelLike, token, evalScopePath);
  }

  private tokenizeEvalExpression(raw: string) {
    return Evaluator.tokenizeEvalExpression(raw);
  }

  private tryEvaluateAssignExpression(
    evalScopePath: SemanticPath,
    expr: string,
  ): { ok: true; value: number | boolean } | { ok: false } {
    return Evaluator.tryEvaluateAssignExpression(this as unknown as MEKernelLike, evalScopePath, expr);
  }

  private postulate(path: SemanticPath, expression: any, operator: string | null = null): any {
    return Core.postulate(this as unknown as MEKernelLike, path, expression, operator);
  }

  private removeSubtree(targetPath: SemanticPath) {
    return Core.removeSubtree(this as unknown as MEKernelLike, targetPath);
  }

  private computeEffectiveSecret(path: SemanticPath): string {
    return Secret.computeEffectiveSecret(this as unknown as MEKernelLike, path);
  }

  private applyMemoryToIndex(t: KernelMemory): void {
    return Core.applyMemoryToIndex(this as unknown as MEKernelLike, t);
  }

  private removeIndexPrefix(prefixPath: SemanticPath): void {
    return Core.removeIndexPrefix(this as unknown as MEKernelLike, prefixPath);
  }

  private rebuildIndex() {
    return Core.rebuildIndex(this as unknown as MEKernelLike);
  }

  private getIndex(path: SemanticPath): any {
    return Core.getIndex(this as unknown as MEKernelLike, path);
  }

  private setIndex(path: SemanticPath, value: any): void {
    return Core.setIndex(this as unknown as MEKernelLike, path, value);
  }

  private resolveIndexPointerPath(path: SemanticPath, maxHops = 8): { path: SemanticPath; raw: any } {
    return Core.resolveIndexPointerPath(this as unknown as MEKernelLike, path, maxHops);
  }

  private chunkCacheKey(scopeKey: string, chunkId: string): string {
    return Secret.chunkCacheKey(scopeKey, chunkId);
  }

  private clearScopeChunkCache(scopeKey: string): void {
    return Secret.clearScopeChunkCache(this as unknown as MEKernelLike, scopeKey);
  }

  private getChunkId(path: SemanticPath, scope: SemanticPath): string {
    return Secret.getChunkId(this as unknown as MEKernelLike, path, scope);
  }

  private setAtPath(obj: any, rel: SemanticPath, value: any): void {
    return Secret.setAtPath(obj, rel, value);
  }

  private flattenLeaves(node: any, rel: SemanticPath, out: Array<{ rel: SemanticPath; value: any }>): void {
    return Secret.flattenLeaves(node, rel, out);
  }

  private migrateLegacyScopeToChunks(scope: SemanticPath, legacyBlob: EncryptedBlob, scopeSecret: string): void {
    return Secret.migrateLegacyScopeToChunks(this as unknown as MEKernelLike, scope, legacyBlob, scopeSecret);
  }

  private ensureScopeChunks(scope: SemanticPath, scopeSecret: string): Record<string, EncryptedBlob> {
    return Secret.ensureScopeChunks(this as unknown as MEKernelLike, scope, scopeSecret);
  }

  private getChunkBlob(scope: SemanticPath, chunkId: string): EncryptedBlob | undefined {
    return Secret.getChunkBlob(this as unknown as MEKernelLike, scope, chunkId);
  }

  private setChunkBlob(scope: SemanticPath, chunkId: string, blob: EncryptedBlob, scopeSecret: string): void {
    return Secret.setChunkBlob(this as unknown as MEKernelLike, scope, chunkId, blob, scopeSecret);
  }

  private getDecryptedChunk(scope: SemanticPath, scopeSecret: string, chunkId: string): any | undefined {
    return Secret.getDecryptedChunk(this as unknown as MEKernelLike, scope, scopeSecret, chunkId);
  }

  private resolveBranchScope(path: SemanticPath): SemanticPath | null {
    return Secret.resolveBranchScope(this as unknown as MEKernelLike, path);
  }

  private normalizeSelectorPath(path: SemanticPath): SemanticPath {
    return Utils.normalizeSelectorPath(path);
  }

  private pathContainsIterator(path: SemanticPath): boolean {
    return Utils.pathContainsIterator(path);
  }

  private substituteIteratorInPath(path: SemanticPath, indexValue: string): SemanticPath {
    return Utils.substituteIteratorInPath(path, indexValue);
  }

  private substituteIteratorInExpression(expr: string, indexValue: string): string {
    return Utils.substituteIteratorInExpression(expr, indexValue);
  }

  private collectIteratorIndices(path: SemanticPath): string[] {
    return Core.collectIteratorIndices(this as unknown as MEKernelLike, path);
  }

  private parseFilterExpression(
    expr: string,
  ): { left: string; op: ">" | "<" | ">=" | "<=" | "==" | "!="; right: string } | null {
    return Utils.parseFilterExpression(expr);
  }

  private parseLogicalFilterExpression(
    expr: string,
  ): {
    clauses: Array<{ left: string; op: ">" | "<" | ">=" | "<=" | "==" | "!="; right: string }>;
    ops: Array<"&&" | "||">;
  } | null {
    return Utils.parseLogicalFilterExpression(expr);
  }

  private compareValues(left: any, op: ">" | "<" | ">=" | "<=" | "==" | "!=", right: any): boolean {
    return Utils.compareValues(left, op, right);
  }

  private parseLiteralOrPath(raw: string): { kind: "literal"; value: any } | { kind: "path"; parts: SemanticPath } {
    return Utils.parseLiteralOrPath(raw);
  }

  private resolveRelativeFirst(scope: SemanticPath, parts: SemanticPath): any {
    return Core.resolveRelativeFirst(this as unknown as MEKernelLike, scope, parts);
  }

  private evaluateFilterClauseForScope(
    scope: SemanticPath,
    clause: { left: string; op: ">" | "<" | ">=" | "<=" | "==" | "!="; right: string },
  ): boolean {
    return Core.evaluateFilterClauseForScope(this as unknown as MEKernelLike, scope, clause);
  }

  private evaluateLogicalFilterForScope(scope: SemanticPath, expr: string): boolean {
    return Core.evaluateLogicalFilterForScope(this as unknown as MEKernelLike, scope, expr);
  }

  private collectChildrenForPrefix(prefix: SemanticPath): string[] {
    return Core.collectChildrenForPrefix(this as unknown as MEKernelLike, prefix);
  }

  private parseSelectorSegment(segment: string): { base: string; selector: string } | null {
    return Utils.parseSelectorSegment(segment);
  }

  private parseSelectorKeys(selector: string): string[] | null {
    return Utils.parseSelectorKeys(selector);
  }

  private parseTransformSelector(selector: string): { varName: string; expr: string } | null {
    return Utils.parseTransformSelector(selector);
  }

  private evaluateTransformPath(path: SemanticPath): any {
    return Core.evaluateTransformPath(this as unknown as MEKernelLike, path);
  }

  private evaluateSelectionPath(path: SemanticPath): any {
    return Core.evaluateSelectionPath(this as unknown as MEKernelLike, path);
  }

  private buildPublicSubtree(prefix: SemanticPath): any {
    return Core.buildPublicSubtree(this as unknown as MEKernelLike, prefix);
  }

  private evaluateFilterPath(path: SemanticPath): any {
    return Core.evaluateFilterPath(this as unknown as MEKernelLike, path);
  }

  private pathContainsFilterSelector(path: SemanticPath): boolean {
    return Core.pathContainsFilterSelector(this as unknown as MEKernelLike, path);
  }

  private collectFilteredScopes(path: SemanticPath): SemanticPath[] {
    return Core.collectFilteredScopes(this as unknown as MEKernelLike, path);
  }

  private isStealthBlocked(path: SemanticPath, callerScope: string | null | undefined): boolean {
    if (callerScope === undefined) return false;
    const normalized = Utils.normalizeSelectorPath(path);
    // i >= 0 so the root scope key "" (bare me["_"](...)) is checked too.
    // The previous bound i > 0 skipped it, so guests could read root-scoped
    // leaves in the clear (see tests/Security/root-secret-stealth.test.ts).
    for (let i = normalized.length; i >= 0; i--) {
      const ancestorKey = normalized.slice(0, i).join(".");
      const secretScope = this.localSecrets[ancestorKey];
      if (secretScope !== undefined && secretScope !== callerScope) {
        return true;
      }
    }
    return false;
  }

  /**
   * Root string read for a string the path-expression parser classified (path-expr.ts, handleCall.ts):
   * - aggregate (`x[]`, `x[].f`): evaluated in the public-view context for EVERY caller (contract v4.1 §2.3), so
   *   the owner, `me.as(null)` and `me.as(key)` get the same value; nothing is written;
   * - rejected form (any route): `undefined`; nothing is written.
   * Plain and quoted-literal strings never come here: they keep the 4.1 route (readPath).
   */
  private readPathExpression(parsed: PathExprClass, _raw: string): any {
    if (parsed.kind !== "aggregate") return undefined;
    return evaluateAggregate(this as unknown as MEKernelLike, parsed.ref, "public-view").value;
  }

  private readPath(path: SemanticPath): any {
    const callerScope = this._currentCallerScope;
    const normalized = Utils.normalizeSelectorPath(path);
    if (this.isStealthBlocked(normalized, callerScope)) {
      return undefined;
    }
    return Core.readPath(this as unknown as MEKernelLike, path);
  }

  /**
   * Return a handle bound to a caller scope for stealth reads.
   *
   * - `me.as(null)` — guest: paths under a `_()` secret are indistinguishable from
   *   paths that do not exist (`undefined`). **Public** paths remain readable.
   * - `me.as("scope-key")` — key holder: paths under that `_()` secret are readable.
   * - Omit / use the owner `me` — full session privileges (`_currentCallerScope` unset).
   *
   * Always read through the **returned** handle. This is the supported audience API
   * (see axiom A3b). Prefer this over {@link ME.withScope}, which is deprecated.
   *
   * @example
   * ```ts
   * me.shop.label("Cafe");
   * me.ops["_"]("downtown-ops-key");
   * me.ops.beansKg(3);
   *
   * const guest = me.as(null);
   * guest("shop.label");   // "Cafe" — public, still readable
   * guest("ops.beansKg");  // undefined — protected (same as a missing path)
   * guest("ops.missing");  // undefined — does not exist (indistinguishable)
   * me("ops.beansKg");     // 3 — owner
   * ```
   */
  as(scope: string | null): ME {
    const prev = this._currentCallerScope;
    this._currentCallerScope = scope;
    try {
      return this.createProxy([]) as unknown as ME;
    } finally {
      this._currentCallerScope = prev;
    }
  }

  /**
   * @deprecated Does **not** restrict reads the way its name suggests. Prefer {@link ME.as}.
   *
   * `withScope(scope, fn)` only assigns `_currentCallerScope` for the duration of `fn`.
   * Reads through an existing handle (including the owner `me` proxy) re-apply the
   * scope captured when that handle was created, so
   * `withScope(null, () => me("secret.leaf"))` still returns the secret on the owner
   * handle. Guests are not escalated, but the owner is not demoted either.
   *
   * **Do not use this as an authorization boundary.** Migrate to `me.as(key | null)`
   * and perform restricted reads through the returned handle. A guest handle still
   * reads **public** paths; `undefined` means the path is protected *or* absent
   * (those two cases are not distinguishable):
   *
   * ```ts
   * // before (ineffective demotion — do not rely on this)
   * me.withScope(null, () => me("ops.beansKg"));
   *
   * // after
   * const guest = me.as(null);
   * guest("shop.label");  // public value — still readable
   * guest("ops.beansKg"); // undefined — protected or missing (indistinguishable)
   * ```
   *
   * Kept exported for compatibility only; runtime behavior is unchanged (aside from a
   * one-time `console.warn` per process).
   */
  withScope<T>(scope: string | null, fn: () => T): T {
    warnWithScopeDeprecatedOnce();
    const prev = this._currentCallerScope;
    this._currentCallerScope = scope;
    try {
      return fn();
    } finally {
      this._currentCallerScope = prev;
    }
  }

  private isRemoveCall(path: SemanticPath, expression: any): { targetPath: SemanticPath } | null {
    return isRemoveCall(this.operators as OperatorRegistry, path, expression);
  }

  private createProxy(path: SemanticPath): MEProxy {
    return ProxyRuntime.createProxy(this as unknown as MEKernelLike, path);
  }

  private describeRuntimeMethod(
    path: string,
    call: (...args: any[]) => unknown,
    docs: string,
    signature: string,
  ) {
    return ProxyRuntime.describeRuntimeMethod(this as unknown as MEKernelLike, path, call, docs, signature);
  }

  private buildRuntimeSurface(): Record<string, any> {
    return ProxyRuntime.buildRuntimeSurface(this as unknown as MEKernelLike);
  }

  private createRuntimeProxy(path: string[]): any {
    return ProxyRuntime.createRuntimeProxy(this as unknown as MEKernelLike, path);
  }

  private describeRuntimeSurface() {
    return ProxyRuntime.describeRuntimeSurface();
  }

  private resolveRuntimeValue(path: string[]): unknown {
    return ProxyRuntime.resolveRuntimeValue(this as unknown as MEKernelLike, path);
  }
}
