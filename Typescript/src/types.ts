import type { InstanceStore } from "./instance-store.ts";
import type { IdentityRootEnvelope } from "./identity-root.ts";

export type { IdentityRootEnvelope } from "./identity-root.ts";

/** Per-scope / per-value-path v3->v4 migration status. Not secret. */
export type MEMigrationV4Status = "pending" | "migrated";

// -----------------------------
// Core runtime data shapes
// -----------------------------
export type OperatorToken =
  | "_" // secret scope declaration
  | "~" // noise scope declaration
  | "__" // pointer declaration
  | "->" // pointer declaration (alias)
  | "@" // identity declaration
  | "=" // eval/derive
  | "?" // collect/query
  | "-" // remove
  | "+" // operator define (kernel-only)
  | string;

export type OperatorKind =
  | "secret"
  | "noise"
  | "pointer"
  | "identity"
  | "eval"
  | "query"
  | "remove"
  | "custom";

export interface OperatorRegistryEntry {
  kind: OperatorKind;
}

export type OperatorRegistry = Record<OperatorToken, OperatorRegistryEntry>;
/**
 * Public semantic log item exposed by `.me` surfaces such as inspect(),
 * `me.memories`, and exported snapshots.
 */
export interface Memory {
  /** semantic destination path (where the write/claim lands). root is "" */
  path: string;
  /** operator used to produce this memory (null for normal writes) */
  operator: string | null;
  /** expression as provided by the user (pre-eval / pre-resolve). */
  expression?: any;
  /** value that was actually committed at `path` (post-eval / post-collect; may be encrypted) */
  value: any;
  /** portable hash (FNV-1a 32-bit in me.ts) */
  hash: string;
  /** previous memory hash for chain integrity (genesis = "") */
  prevHash?: string;
  timestamp: number;
  /**
   * Monotonic local logical order (Lamport-style scalar clock) — see
   * `compareLWW` in core-index.ts and typedocs/Axioms.md's A9 for why this
   * exists: `timestamp` alone (millisecond resolution) cannot tell two
   * writes issued moments apart on the SAME process apart from two writes
   * that are genuinely concurrent (different processes/nodes), and using
   * physical time to decide the former class silently breaks "the second
   * of two sequential writes wins" whenever they land in the same
   * millisecond, and is not robust to the physical clock moving backward.
   * Absent (`undefined`) on any memory persisted before this field existed
   * — `compareLWW` falls back to the original `(timestamp, hash)` rule
   * for comparisons where NEITHER side has a `seq`, preserving old logs'
   * already-established deterministic order exactly. A memory that DOES
   * have `seq` always outranks one that doesn't (real local writes are
   * causally after all pre-existing, pre-migration history, by
   * construction). Assigned once, at write time, from `self.seqCounter`;
   * restored after a snapshot import as `max(seq in _memories) + 1`
   * (`rebuildIndex()`) — the same rule a future merge of a genuinely
   * different node's history would use to advance past it (classic
   * Lamport-clock update), even though no such merge exists in this
   * codebase yet.
   */
  seq?: number;
}

/**
 * Internal kernel memory record.
 * This preserves forensic fields that should not cross the public API boundary.
 */
export interface KernelMemory extends Memory {
  /** computed by ME kernel (fractal secret chaining + noise override) */
  effectiveSecret?: string;
}

export type ReplayMemoryInput = Memory | KernelMemory;
// -----------------------------
// Structural marker values
// -----------------------------
export type MePointer = { __ptr: string };
export type MeIdentityRef = { __id: string };
export type MeMarker = MePointer | MeIdentityRef;
export type EncryptedBlob = string;
export type EncryptedScopeEntry = EncryptedBlob | Record<string, EncryptedBlob>;
export type EncryptedBranchPlane = Record<string, EncryptedScopeEntry>;

export interface MESearchExactOptions {
  k?: number;
  minScore?: number;
}

export interface MESearchHit {
  path: string;
  score: number;
  index: number;
  id: number;
  chunkId: string;
  chunkOffset: number;
}

export interface MESearchExactResult {
  scopePath: string;
  tookMs: number;
  scannedChunks: number;
  scannedVectors: number;
  dims: number;
  hits: MESearchHit[];
}

export interface MEVectorIndexBuildOptions {
  k?: number;
  nprobe?: number;
  maxTrainingVectors?: number;
  iterations?: number;
  normalize?: boolean;
  chunkRepresentativesPerChunk?: number;
}

export interface MEVectorSearchOptions {
  k?: number;
  nprobe?: number;
  maxCandidateChunks?: number;
  minScore?: number;
}

export interface MEVectorPostingEntry {
  chunkId: string;
  count: number;
}

export interface MEVectorIndexMeta {
  version: 1;
  scopePath: string;
  dims: number;
  k: number;
  nprobe: number;
  totalVectors: number;
  totalChunks: number;
  trainingVectors: number;
  normalize: boolean;
  builtAt: number;
}

export interface MEVectorIndex {
  meta: MEVectorIndexMeta;
  centroids: Float32Array;
  postingLists: MEVectorPostingEntry[][];
}

export interface MEVectorIndexBuildResult {
  scopePath: string;
  tookMs: number;
  dims: number;
  k: number;
  nprobe: number;
  totalVectors: number;
  totalChunks: number;
  trainingVectors: number;
  persisted: boolean;
  indexPath: string | null;
}

export interface MEVectorSearchResult {
  scopePath: string;
  tookMs: number;
  coarseMs: number;
  exactMs: number;
  dims: number;
  k: number;
  nprobe: number;
  candidateChunks: number;
  decryptedChunks: number;
  scannedVectors: number;
  hits: MESearchHit[];
}

export interface MEOptions {
  store?: InstanceStore;
  /**
   * Root namespace to mount on, at construction time (e.g. "cleaker.me").
   * `namespace` (read with me("namespace")) is where the `.me` is mounted:
   * who.root with the compound (who, secret, options) form, the root itself
   * without a who (a namespace exists without one). profile.rootNamespace
   * and profile.namespace are still written as before, for older readers;
   * deprecated. Written
   * via the same profile.rootNamespace/profile.namespace path convention
   * every other caller of this data already uses -- just another stored
   * value, not a distinct capability. Replaces the old bindNamespace()
   * method: that was a whole extra public verb on an otherwise abstract
   * kernel for something that's really just configuration data at
   * construction time.
   */
  namespace?: string;
}

// -----------------------------
// Wrapped secret envelopes (v1)
// -----------------------------
export type WrappedSecretClass = "identity-key" | "app-secret" | "data-key";
export type WrappedSecretUsage = "sign" | "decrypt" | "derive";

export interface P256PublicKeyCoordinates {
  kty: "EC";
  crv: "P-256";
  x: string;
  y: string;
}

export interface WrappedSecretPolicy {
  appId?: string;
  usage?: WrappedSecretUsage[];
  label?: string;
  /**
   * Declarative policy hint only.
   * This does not prove Secure Enclave / TPM attestation by itself.
   */
  hardwareBound?: boolean;
}

export interface WrappedSecretEncryptionV1 {
  kex: "ECDH-ES";
  kdf: "HKDF-SHA-256";
  aead: "AES-256-GCM";
  iv: string;
  salt: string;
  tag: string;
  ciphertext: string;
  ephemeralPK: P256PublicKeyCoordinates;
}

export interface WrappedSecretV1 {
  version: 1;
  class: WrappedSecretClass;
  kid: string;
  /**
   * Public key corresponding to the wrapped secret material when the secret
   * represents an asymmetric keypair. Optional for generic app/data secrets.
   */
  publicKey?: P256PublicKeyCoordinates;
  encryption: WrappedSecretEncryptionV1;
  policy?: WrappedSecretPolicy;
}

export interface StoredWrappedKey {
  envelope: WrappedSecretV1;
  recipientKeyId?: string;
}

// -----------------------------
// me:// executable targets
// -----------------------------
export interface MeTargetAst {
  scheme: "me";
  namespace: string;
  operation: string;
  path: string;
  raw?: string;
  /**
   * Optional raw context segment preserved for higher layers such as cleaker
   * and monad.ai. The `.me` kernel does not interpret transport context.
   */
  contextRaw?: string | null;
}
// -----------------------------
// Path / call representation
// -----------------------------
export type SemanticPath = string[];

// Opaque ME instance shape (runtime class lives in `me.ts`).
// Useful for typing APIs without importing the class type.
export type MEInstance = Record<string, any>;
// Proxy surface type used by ME's infinite chaining API.
// Note: we intentionally do NOT reference the concrete `ME` class here,
// so this types-only module can be imported without circular deps.
export type MEProxy = {
  [key: string]: any;
  name: any;
  length: any;
  (...args: any[]): any;
};

/**
 * What ME routing produces when a Proxy chain is invoked.
 */
export interface OperatorCall {
  /** Raw path array for the call site, including operator leaf if present. */
  path: SemanticPath;

  /**
   * The normalized expression passed into postulate.
   * - 0 args -> undefined
   * - 1 arg  -> that arg
   * - 2+ args -> packed array
   */
  expression: any;

  /**
   * When called at root path.length===0 and expression is a string that looks like a path,
   * ME biases to GET. Operators should not override that routing.
   */
  isRoot: boolean;
}

/**
 * Operator recognition can either match (and then execute) or pass.
 */
export type OperatorMatch =
  | { matched: false }
  | {
      matched: true;
      /** The operator token that matched (e.g. "_", "=") */
      token: OperatorToken;
      /** The operator kind from the registry */
      kind: OperatorKind;
      /**
       * The destination path that should receive the semantic write (operator leaf removed
       * or otherwise transformed). In me.ts this is typically `scope`.
       */
      targetPath: SemanticPath;
      /**
       * The expression to write after the operator transforms it.
       * e.g. pointer operator turns expression:string into {__ptr:string}
       */
      rewrittenExpression?: any;
      /**
       * If operator is producing a semantic memory, what should be recorded as `operator`.
       * (me.ts uses "__" for both "__" and "->" pointer calls).
       */
      memoryOperator?: string;
      /**
       * Some operators return a value instead of writing when invoked at root.
       * - root "=" thunk returns computed value
       * - root "?" returns collected/transformed output
       */
      returnsValueAtRoot?: boolean;
    };

// -----------------------------
// Kernel hooks (ME provides these)
// -----------------------------

/**
 * A minimal “kernel facade” for operator modules.
 * These are *capabilities* the ME kernel must expose so ops can behave exactly like me.ts.
 */
export interface OperatorKernel {
  // --- registry
  opKind(op: string): OperatorKind | null;
  operators?: OperatorRegistry;

  // --- path helpers
  splitPath(path: SemanticPath): { scope: SemanticPath; leaf: string | null };

  // --- storage planes (public + secret + config)
  localSecrets?: Record<string, string>;
  localNoises?: Record<string, string>;
  encryptedBranches?: EncryptedBranchPlane;

  // canonical log + index
  memories?: KernelMemory[];
  rebuildIndex(): void;

  // --- crypto & secret derivation
  computeEffectiveSecret(path: SemanticPath): string;
  xorEncrypt(value: any, secret: string, path: SemanticPath): EncryptedBlob;
  xorDecrypt(blob: EncryptedBlob, secret: string, path: SemanticPath): any;
  isEncryptedBlob(v: any): v is EncryptedBlob;

  // --- marker construction & tests
  makePointer(targetPath: string): MePointer;
  isPointer(v: any): v is MePointer;

  makeIdentityRef(id: string): MeIdentityRef;
  isIdentityRef(v: any): v is MeIdentityRef;

  // --- reads/writes
  /**
   * Read semantic data using the same rules as me.ts:
   * - Secret scope roots return undefined (stealth)
   * - Secret interior reads decrypt from encryptedBranches
   * - Public reads come from index and decrypt value-level blobs
   */
  readPath(path: SemanticPath): any;

  /**
   * Append an event to memories and rebuild index.
   * Operators that are “kernel-only” should avoid emitting memories.
   */
  commitMemory?(t: KernelMemory): void;

  /**
   * Remove a subtree: deletes matching localSecrets/localNoises/encryptedBranches and emits a "-" memory.
   */
  removeSubtree(targetPath: SemanticPath): void;

  /**
   * For ops that need username normalization.
   */
  normalizeAndValidateUsername(input: string): string;

  /**
   * Portable hash function used to populate Memory.hash
   */
  hashFn(input: string): string;

  /**
   * Current time. me.ts uses Date.now().
   */
  now(): number;
}

// -----------------------------
// Operator results
// -----------------------------

/**
 * Operators in me.ts can yield:
 * - a Memory (most writes)
 * - undefined (kernel-only or removals)
 * - a returned value for root "=" thunk and root "?" query
 */
export type OperatorResult = KernelMemory | any | undefined;

// -----------------------------
// Operator handler interface
// -----------------------------

export interface OperatorHandler {
  /**
   * Return a match if this operator applies to the call.
   * IMPORTANT: matching depends on:
   * - operator token at leaf
   * - operator registry kind
   * - argument shape (string / function / array)
   * - whether called at root vs non-root
   */
  match(call: OperatorCall, kernel: OperatorKernel): OperatorMatch;

  /**
   * Execute behavior.
   * This function may:
   * - mutate kernel config (define operator)
   * - write memories / encrypt branches / update secrets/noises
   * - return a value (root eval/query) or a Memory
   */
  execute(match: Extract<OperatorMatch, { matched: true }>, call: OperatorCall, kernel: OperatorKernel): OperatorResult;
}

export interface OperatorModule {
  /**
   * The operator tokens this module is responsible for.
   * (e.g. ["_"] or ["__", "->"]).
   */
  tokens: OperatorToken[];

  /**
   * Optional: kind(s) this module expects.
   */
  kinds?: OperatorKind[];

  handler: OperatorHandler;
}

// -----------------------------
// Pure mapping proposal types
// -----------------------------

/**
 * Canonical operation tags for blind kernel commits.
 * This coexists with legacy `operator` semantics during migration.
 */
export type MappingOp = "set" | "secret" | "noise" | "ptr" | "id" | "derive" | "query" | "remove";

/**
 * Proxy/router-level invocation before semantic normalization.
 */
export interface MappingIntent {
  path: SemanticPath;
  expression: any;
}

/**
 * Normalized mapping instruction ready for kernel commit.
 */
export interface MappingInstruction {
  path: SemanticPath;
  op: MappingOp;
  value: any;
  meta?: Record<string, any>;
}

/**
 * Output of the semantic normalization layer.
 * - "commit": produce one or more instructions for storage.
 * - "return": immediate runtime value (root eval/query-like paths), with optional side commits.
 */
export type NormalizedCall =
  | {
      kind: "commit";
      instructions: MappingInstruction[];
    }
  | {
      kind: "return";
      value: any;
      instructions?: MappingInstruction[];
    };

// -----------------------------
// Exact semantics (me.ts invariants)
// -----------------------------

/**
 * Invariants that MUST hold for an extracted-ops architecture to remain compatible with current me.ts.
 */
export const OperatorInvariants = {
  /**
   * Root GET bias:
   * - me("a.b") is always readPath
   * - me("username") is always readPath
   * - me("@foo") / me("_secret") / me("~noise") are always readPath-style routing
   */
  rootGetBias: true,

  /**
   * Secret scopes are structural and stealth:
   * - A non-root secret scope root (e.g. "wallet") must NOT appear in the public index.
   * - Reading the scope root returns undefined.
   * - Values under the scope are stored only inside encryptedBranches blob at the scope root.
   */
  secretScopesAreStealth: true,

  /**
   * Secret/noise declarations must not leak their raw string in Memory.
   * me.ts records expression/value as "***" for those operator memories.
   */
  scopeDeclarationRedaction: true,

  /**
   * Pointer/identity markers are structural and must not be encrypted.
   */
  markersAreNeverEncrypted: true,

  /**
   * "=" thunk:
   * - If invoked at root: returns computed value (no write)
   * - Else: assigns evaluated value into targetPath (operator "=")
   * "=" assign-string form stores expression string in <targetPath>.<name>
   */
  evalReturningAtRoot: true,

  /**
   * "?" collect:
   * - Root returns output (no write)
   * - Else assigns output at targetPath (operator "?")
   */
  queryReturningAtRoot: true,

  /**
   * "-" remove deletes:
   * - localSecrets entries at/under subtree
   * - localNoises entries at/under subtree
   * - encryptedBranches blobs at/under subtree
   * And emits a "-" memory.
   */
  removeIsDeep: true,

  /**
   * Operator define ("+") is kernel-only:
   * - Only at root
   * - Updates operator registry
   * - Emits NO memory
   */
  defineIsKernelOnly: true,
} as const;

// -----------------------------
// Optional helper typings for later extraction
// -----------------------------

export type BuiltinOperatorModules =
  | "define"
  | "secret"
  | "noise"
  | "pointer"
  | "identity"
  | "eval"
  | "query"
  | "remove";

export interface OperatorSystemSpec {
  registry: OperatorRegistry;
  modules: OperatorModule[];
}

// -----------------------------
// Internal ME kernel extraction types
// -----------------------------

export type MERecomputeMode = "eager" | "lazy";

/** Why a derivation currently has no value (it reads back as `undefined`). */
/**
 * Why a derivation (or an ad hoc aggregate) has no value. With aggregates, `reason` is the PRIMARY reason, chosen
 * by a fixed precedence that does not depend on evaluation or input order (contract v3 §11 I5):
 *   cycle > missing-input > incomplete > evaluation-failed.
 * `inputs` lists the inputs behind the primary reason; `causes` lists EVERY input that did not resolve, with its
 * own status, sorted by path. Formulas without aggregates keep the 4.1 shape (no `causes`).
 */
export type MEUnresolvedCause = { path: string; status: string };
export type MEDerivationUnresolved =
  | { reason: "missing-input"; inputs: string[]; causes?: MEUnresolvedCause[] }
  | { reason: "cycle"; cycle: string[] }
  | { reason: "incomplete"; inputs: string[]; causes: MEUnresolvedCause[] }
  /** `detail` names the parse error when the path itself is a rejected `[]` form (path-expr.ts RejectReason). */
  | { reason: "evaluation-failed"; inputs?: string[]; detail?: string; causes?: MEUnresolvedCause[] };

export interface MEDerivationRecord {
  privateDeclaration?: boolean;
  expression: string;
  evalScope: SemanticPath;
  /**
   * Each identifier in the expression and every path the evaluator may read for it (relative first, then root).
   * `via[i]`, when present, lists what reading `candidates[i]` currently goes through: each pointer location
   * followed and each path it leads to. The derivation is subscribed to these too.
   */
  refs: Array<{ label: string; candidates: string[]; via?: string[][] }>;
  /** Collection aggregate references (`x[]`, `x[].f`) in the expression, parsed (path-expr.ts). Absent when none. */
  /** The expression holds a path form the contract rejects (`z.[].w`, `z[ ].w`, `x[].y[]`): evaluation-failed. */
  rejectedPathForm?: boolean;
  aggregates?: Array<{ text: string; collection: SemanticPath; field: SemanticPath | null; op: "count" | "sum" }>;
  lastComputedAt: number;
  unresolved?: MEDerivationUnresolved;
  /** Every candidate path of every ref, deduplicated (cached). */
  refPaths?: string[];
  /** Value this derivation last wrote itself; absent when unknown (then the stored value is read). */
  lastValue?: any;
  /** A pointer was written on or above one of its paths: re-resolve `via` on the next commit. */
  viaStale?: boolean;
}

/** A `[i]` derivation kept as a template so children added later get it too. */
export interface MEIteratorRule {
  /** Declared target scope, still containing `[i]` (e.g. ["users[i]"]). */
  targetPath: SemanticPath;
  /** Collection whose direct children the rule applies to (e.g. ["users"]). */
  prefix: SemanticPath;
  name: string;
  expr: string;
}

export interface MEBranchScopeCacheEntry {
  epoch: number;
  scope: SemanticPath | null;
}

export interface MEEffectiveSecretCacheEntry {
  epoch: number;
  value: string;
}

export interface MEDecryptedBranchCacheEntry {
  epoch: number;
  blob: EncryptedBlob;
  data: any;
}

export interface MEDecryptedValueCacheEntry {
  epoch: number;
  blob: EncryptedBlob;
  data: any;
}

export interface MEBlobV3KeyCacheEntry {
  epoch: number;
  encKey: Uint8Array;
  macKey: Uint8Array;
  pathContext: Uint8Array;
}

export interface MEInspectResult {
  memories: Memory[];
  index: Record<string, any>;
  encryptedScopes: string[];
  secretScopes: string[];
  noiseScopes: string[];
  recomputeMode: MERecomputeMode;
  staleDerivations: number;
}

export interface MEExplainResult {
  path: string;
  value: any;
  expr: string | null;
  derivation: null | {
    expression: string;
    inputs: Array<{
      label: string;
      path: string;
      value: any;
      origin: "public" | "stealth";
      masked: boolean;
      /**
       * Per-input status (additive). Scalar: "resolved" | "missing" | "masked". Aggregate: the aggregate's status
       * ("resolved" | "absent" | "incomplete" | "deferred" | "non-finite" | "cycle" | "unsupported").
       */
      status?: string;
      /** Present on aggregate inputs only. */
      kind?: "aggregate";
      aggregate?: {
        collection: string;
        field: string | null;
        op: "count" | "sum";
        context: "public-view" | "authorized";
        coverage: "public-view" | "authorized";
        status: string;
        reason?: string;
        members: number | null;
        terms: number | null;
        domain: "number" | "boolean" | null;
      };
    }>;
  };
  meta: {
    dependsOn: string[];
    declaration?: {status: "blocked" | "pending" | "historical"; reason?: string; historicalValue?: unknown};
    lastComputedAt?: number;
    /** Derivations evaluated by the last wave that touched this path. */
    k?: number;
    recomputed?: string[];
    /** Subset of `recomputed` whose value changed and was written. */
    changed?: string[];
    sourcePath?: string;
    recomputedAt?: number;
    /** Present when the derivation has no value, with the reason. */
    unresolved?: MEDerivationUnresolved;
  };
}

export interface MERecomputeWave {
  sourcePath: string;
  recomputed: Set<string>;
  changed: Set<string>;
  at: number;
}

/**
 * Portable public snapshot shape.
 * Memory records exported here are redacted and never expose `effectiveSecret`.
 */
export interface MESnapshot {
  /** Snapshot payload shape version. 2 = redacted localSecrets/localNoises + identityRoot. */
  formatVersion?: number;
  memories: Memory[];
  /**
   * Topology only: every key that has (or had) a `_()`/`~()` declaration,
   * value always redacted to "***" — never the real secret. This is what
   * lets a fresh kernel know a path is protected after hydrate() without
   * silently recovering access to it (Option B — see
   * typedocs/Identity-Bound-Secrets.md §"Semántica del árbol").
   */
  localSecrets: Record<string, string>;
  localNoises: Record<string, string>;
  encryptedBranches: EncryptedBranchPlane;
  keySpaces: Record<string, StoredWrappedKey>;
  operators: Record<string, { kind: string }>;
  /** Wrapped (ciphertext) identity root envelope. Safe to persist. Never the raw root. */
  identityRoot: IdentityRootEnvelope | null;
  migrationV4: Record<string, MEMigrationV4Status>;
  migrationV4Values: Record<string, MEMigrationV4Status>;
}

/**
 * Snapshot import shape.
 * Accepts both modern redacted memories and legacy/internal memory payloads.
 * `localSecrets`/`localNoises` here MAY carry real values if the caller
 * explicitly constructs one that way (e.g. test fixtures, or a controlled
 * in-process transfer where the caller is deliberately supplying secrets it
 * already holds) — hydrate() does not distinguish "real value" from "***"
 * placeholder, it just stores what it's given. The disk-safe guarantee comes
 * from `exportSnapshot()` itself only ever emitting "***" (see above), not
 * from hydrate() refusing real values.
 */
export interface MESnapshotInput {
  formatVersion?: number;
  memories?: ReplayMemoryInput[];
  localSecrets?: Record<string, string>;
  localNoises?: Record<string, string>;
  encryptedBranches?: EncryptedBranchPlane;
  keySpaces?: Record<string, StoredWrappedKey>;
  operators?: Record<string, { kind: string }>;
  identityRoot?: IdentityRootEnvelope | null;
  migrationV4?: Record<string, MEMigrationV4Status>;
  migrationV4Values?: Record<string, MEMigrationV4Status>;
}

export interface MEWrappedKeyOpenOptions {
  recipientKeyId?: string;
  recipientPrivateKey?: CryptoKey;
  output?: "bytes" | "utf8";
}

export interface MEProofInput {
  rootNamespace: string;
  challenge?: string | null;
}

export interface MEProofResult {
  identityHash: string;
  expression: string;
  namespace: string;
  rootNamespace: string;
  publicKey: string;
  message: string;
  signature: string;
  timestamp: number;
}

export interface MERuntimeMethodDescriptor {
  kind: "method";
  path: string;
  docs: string;
  signature: string;
  call: (...args: any[]) => unknown;
}

export interface MEKernelLike extends Record<string, any> {
  localSecrets: Record<string, string>;
  localNoises: Record<string, string>;
  /** Durable topology of every scope key ever declared with `_()` — see kernel-state.ts. */
  protectedScopeKeys: Set<string>;
  branchStore: InstanceStore;
  encryptedBranches: EncryptedBranchPlane;
  /** Internal write preference. v3 is the default from Corte 4; v2 remains for compatibility and rollback. */
  secretBlobVersion: "v2" | "v3";
  keySpaces: Record<string, StoredWrappedKey>;
  recipientKeyring: Record<string, CryptoKey>;
  index: Record<string, any>;
  /** Which entry currently backs each `index` key — see kernel-state.ts. */
  indexWinner: Record<string, { timestamp: number; seq?: number; hash: string }>;
  /** Next `seq` to assign to a new memory — see kernel-state.ts. */
  seqCounter: number;
  _memories: KernelMemory[];
  declarationStatus: Record<string, import('./declaration-state.ts').DeclarationStatus>;
  declarationBarriers: Array<{pattern:Array<string|null>;reason:string}>;
  declarationValues: Record<string, any>;
  historicalValues: Record<string, any>;
  derivations: Record<string, MEDerivationRecord>;
  iteratorRules: Record<string, MEIteratorRule>;
  refSubscribers: Record<string, Set<string>>;
  recomputeMode: MERecomputeMode;
  refVersions: Record<string, number>;
  derivationRefVersions: Record<string, Record<string, number>>;
  staleDerivations: Set<string>;
  lastRecomputeWaveByTarget: Record<string, MERecomputeWave>;
  activeRecomputeWave: MERecomputeWave | null;
  secretEpoch: number;
  scopeCache: Map<string, MEBranchScopeCacheEntry>;
  compiledEvalMemo?: Map<string, unknown>;
  effectiveSecretCache: Map<string, MEEffectiveSecretCacheEntry>;
  decryptedBranchCache: Map<string, MEDecryptedBranchCacheEntry>;
  writeBranchCache: Map<string, MEDecryptedBranchCacheEntry>;
  decryptedValueCache: Map<string, MEDecryptedValueCacheEntry>;
  v3KeyCache: Map<string, MEBlobV3KeyCacheEntry>;
  v4KeyCache: Map<string, MEBlobV3KeyCacheEntry>;
  vectorIndexes: Map<string, MEVectorIndex>;
  readonly secretChunkSize: number;
  readonly secretHashBuckets: number;
  readonly unsafeEval: boolean;
  operators: Record<string, { kind: string }>;
  memories: Memory[];
  identityRootEnvelope: IdentityRootEnvelope | null;
  identityRootUnwrapped: Uint8Array | null;
  identityRootId: string | null;
  migrationV4: Record<string, MEMigrationV4Status>;
  migrationV4Values: Record<string, MEMigrationV4Status>;

  inspect(opts?: { last?: number }): MEInspectResult;
  explain(path: string): MEExplainResult;
  searchExact(
    scopePath: string | SemanticPath,
    query: ArrayLike<number>,
    options?: MESearchExactOptions,
  ): MESearchExactResult;
  buildVectorIndex(
    scopePath: string | SemanticPath,
    options?: MEVectorIndexBuildOptions,
  ): MEVectorIndexBuildResult;
  searchVector(
    scopePath: string | SemanticPath,
    query: ArrayLike<number>,
    options?: MEVectorSearchOptions,
  ): MEVectorSearchResult;
  setRecomputeMode(mode: MERecomputeMode): this;
  getRecomputeMode(): MERecomputeMode;
  installRecipientKey(recipientKeyId: string, privateKey: CryptoKey): this;
  uninstallRecipientKey(recipientKeyId: string): this;
  storeWrappedKey(keyId: string, envelope: WrappedSecretV1, options?: { recipientKeyId?: string }): this;
  execute(rawTarget: string | MeTargetAst, body?: any, operator?: string | null): any;
  exportSnapshot(): MESnapshot;
  hydrate(snapshot: MESnapshotInput): void;
  importSnapshot(snapshot: MESnapshotInput): void;
  rehydrate(snapshot: MESnapshotInput): void;
  learn(memory: unknown): void;
  replayMemories(memories: ReplayMemoryInput[]): void;
  prove(input: MEProofInput): Promise<MEProofResult>;
  cloneValue<T>(value: T): T;
  normalizeArgs(args: any[]): any;
  opKind(op: string): string | null;
  postulate(path: SemanticPath, expression: any, operator?: string | null): any;
  readPath(path: SemanticPath): any;
  getIndex(path: SemanticPath): any;
  setIndex(path: SemanticPath, value: any): void;
  normalizeSelectorPath(path: SemanticPath): SemanticPath;
  resolveBranchScope(path: SemanticPath): SemanticPath | null;
  computeEffectiveSecret(path: SemanticPath): string;
  getChunkId(path: SemanticPath, scope: SemanticPath): string;
  getDecryptedChunk(scope: SemanticPath, scopeSecret: string, chunkId: string): any | undefined;
  setChunkBlob(scope: SemanticPath, chunkId: string, blob: EncryptedBlob, scopeSecret: string): void;
  clearScopeChunkCache(scopeKey: string): void;
  ensureTargetFresh(targetKey: string): boolean;
  tryEvaluateAssignExpression(evalScopePath: SemanticPath, expr: string): { ok: true; value: number | boolean } | { ok: false };
  registerDerivation(targetPath: SemanticPath, evalScope: SemanticPath, expr: string): void;
  clearDerivationsByPrefix(prefixPath: SemanticPath): void;
  invalidateFromPath(path: SemanticPath): void;
  commitMemoryOnly(targetPath: SemanticPath, operator: string | null, expression: any, value: any): KernelMemory;
  commitValueMapping(targetPath: SemanticPath, expression: any, operator?: string | null): KernelMemory;
  commitMapping(instruction: MappingInstruction, fallbackOperator?: string | null): KernelMemory | undefined;
  applyMemoryToIndex(memory: KernelMemory): void;
  removeIndexPrefix(prefixPath: SemanticPath): void;
  rebuildIndex(): void;
  resolveIndexPointerPath(path: SemanticPath, maxHops?: number): { path: SemanticPath; raw: any };
  parseFilterExpression(expr: string): { left: string; op: ">" | "<" | ">=" | "<=" | "==" | "!="; right: string } | null;
  parseLogicalFilterExpression(expr: string): {
    clauses: Array<{ left: string; op: ">" | "<" | ">=" | "<=" | "==" | "!="; right: string }>;
    ops: Array<"&&" | "||">;
  } | null;
  compareValues(left: any, op: ">" | "<" | ">=" | "<=" | "==" | "!=", right: any): boolean;
  parseLiteralOrPath(raw: string): { kind: "literal"; value: any } | { kind: "path"; parts: SemanticPath };
  resolveRelativeFirst(scope: SemanticPath, parts: SemanticPath): any;
  evaluateFilterClauseForScope(
    scope: SemanticPath,
    clause: { left: string; op: ">" | "<" | ">=" | "<=" | "==" | "!="; right: string },
  ): boolean;
  evaluateLogicalFilterForScope(scope: SemanticPath, expr: string): boolean;
  collectChildrenForPrefix(prefix: SemanticPath): string[];
  parseSelectorSegment(segment: string): { base: string; selector: string } | null;
  parseSelectorKeys(selector: string): string[] | null;
  parseTransformSelector(selector: string): { varName: string; expr: string } | null;
  evaluateTransformPath(path: SemanticPath): any;
  evaluateSelectionPath(path: SemanticPath): any;
  buildPublicSubtree(prefix: SemanticPath): any;
  evaluateFilterPath(path: SemanticPath): any;
  pathContainsFilterSelector(path: SemanticPath): boolean;
  collectFilteredScopes(path: SemanticPath): SemanticPath[];
  pathContainsIterator(path: SemanticPath): boolean;
  substituteIteratorInPath(path: SemanticPath, indexValue: string): SemanticPath;
  substituteIteratorInExpression(expr: string, indexValue: string): string;
  collectIteratorIndices(path: SemanticPath): string[];
  extractExpressionRefs(expr: string): string[];
  resolveRefPath(label: string, evalScope: SemanticPath): string | null;
  unregisterDerivation(targetKey: string): void;
  getRefVersion(refPath: string): number;
  bumpRefVersion(refPath: string): void;
  snapshotDerivationRefVersions(targetKey: string): void;
  recomputeTarget(targetKey: string): boolean;
  isDerivationVersionStale(targetKey: string): boolean;
  removeSubtree(targetPath: SemanticPath): void;
}
