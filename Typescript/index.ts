// me/npm/index.ts
// .me = local crypto runtime (it can exist with no ledger)
// Runtime entry stays default-export-first so CommonJS consumers can do:
//   const ME = require("this.me")
// without having to reach through `.default`.
//
// Patch 3 note:
// The caller-scope enforcement surface does NOT live in this barrel file.
// This file should remain a thin export boundary.
// The actual public API behavior for owner vs guest reads must be wired in
// `./src/me.ts`, where the callable ME surface is constructed.
//
// Expected public contract after Patch 3:
// - default owner reads keep working
// - guest reads can be simulated with an explicit caller scope
// - ergonomic sugar like `.as(null)` can be layered on top afterward
import { ME } from "./src/me.ts";
import {
  deriveBranchProofSeed,
  deriveHkdfBytes,
  exportEd25519PublicKey,
  importEd25519SigningKey,
  normalizeProofMessage,
  signEd25519Proof,
  verifyEd25519Signature,
} from "./src/crypto.ts";
import { DiskStore, MemoryStore } from "./src/instance-store.ts";
import {
  changeIdentityRootPassword,
  generateIdentityRoot,
  unwrapIdentityRoot,
  wrapIdentityRoot,
} from "./src/identity-root.ts";
import type { IdentityRootEnvelope } from "./src/identity-root.ts";
import { audienceId, canonicalize, group, minus, openAudience, sealAudience } from "./src/audience.ts";
import { createMe, write, define, subscribe } from "./src/kernel/cascade.ts";
import { createThisMe } from "./src/factory.ts";
import {
  canonicalizeLegacyAtOperator,
  canonicalizeHumanIdentity,
  formatCanonicalMeUri,
  formatMeSpaceUri,
  normalizeCanonicalHandle,
  normalizeCanonicalSpace,
  parseCanonicalMeUri,
  parseMeSpaceUri,
  parseMeUri,
  projectDnsHostToNamespace,
  tryParseMeSpaceUri,
  tryParseMeUri,
  validateKnownSpaces,
} from "./src/me-uri.ts";
import type { MEOptions } from "./src/types.ts";
export {
  PROOF_V2,
  PROOF_V2_TAG,
  EMPTY_BODY_SHA256,
  ProofCodecError,
  V2_FIELD_KEYS,
  agentKeyId,
  base64urlDecode,
  base64urlEncode,
  bodyHash,
  buildV1Bytes,
  buildV2Bytes,
  canonicalJson,
  decodeProofHeader,
  ed25519PublicKeyBytes,
  ed25519PublicKeyPem,
  ed25519PublicKeyRaw,
  encodeProofHeader,
  keychainKeyId,
  parseV2Bytes,
  sha256Bytes,
  sha256Hex,
  signProofBytes,
  signV2,
  utf8Bytes,
  utf8Text,
  verifyEd25519,
  verifyProof,
} from "./src/proof-codec.ts";
export type { V2CallFields, V2Fields, V2Proof, V2ReadFields, V2RegisterFields } from "./src/proof-codec.ts";
import type { ThisMeInput, ThisMeKernel } from "./src/factory.ts";

function ThisMe(input?: ThisMeInput, secretOrOptions?: string | MEOptions, options?: MEOptions) {
  return createThisMe(input as any, secretOrOptions as any, options);
}

Object.setPrototypeOf(ThisMe, ME);
ThisMe.prototype = ME.prototype;

export type ThisMeFactory = typeof ME & {
  (input?: ThisMeInput, options?: MEOptions): ThisMeKernel;
  (who: string, secret: string, options?: MEOptions): ThisMeKernel;
  ME: typeof ME;
  createThisMe: typeof createThisMe;
  parseMeUri: typeof parseMeUri;
  tryParseMeUri: typeof tryParseMeUri;
  parseCanonicalMeUri: typeof parseCanonicalMeUri;
  formatCanonicalMeUri: typeof formatCanonicalMeUri;
  canonicalizeLegacyAtOperator: typeof canonicalizeLegacyAtOperator;
  canonicalizeHumanIdentity: typeof canonicalizeHumanIdentity;
  projectDnsHostToNamespace: typeof projectDnsHostToNamespace;
  normalizeCanonicalHandle: typeof normalizeCanonicalHandle;
  normalizeCanonicalSpace: typeof normalizeCanonicalSpace;
  validateKnownSpaces: typeof validateKnownSpaces;
  parseMeSpaceUri: typeof parseMeSpaceUri;
  tryParseMeSpaceUri: typeof tryParseMeSpaceUri;
  formatMeSpaceUri: typeof formatMeSpaceUri;
  DiskStore: typeof DiskStore;
  MemoryStore: typeof MemoryStore;
  createMe: typeof createMe;
  write: typeof write;
  define: typeof define;
  subscribe: typeof subscribe;
  normalizeProofMessage: typeof normalizeProofMessage;
  verifyEd25519Signature: typeof verifyEd25519Signature;
  deriveHkdfBytes: typeof deriveHkdfBytes;
  generateIdentityRoot: typeof generateIdentityRoot;
  wrapIdentityRoot: typeof wrapIdentityRoot;
  unwrapIdentityRoot: typeof unwrapIdentityRoot;
  changeIdentityRootPassword: typeof changeIdentityRootPassword;
  sealAudience: typeof sealAudience;
  openAudience: typeof openAudience;
  audienceId: typeof audienceId;
};

const MERuntime: ThisMeFactory = ThisMe as unknown as ThisMeFactory;

MERuntime.ME = ME;
MERuntime.createThisMe = createThisMe;
MERuntime.parseMeUri = parseMeUri;
MERuntime.tryParseMeUri = tryParseMeUri;
MERuntime.parseCanonicalMeUri = parseCanonicalMeUri;
MERuntime.formatCanonicalMeUri = formatCanonicalMeUri;
MERuntime.canonicalizeLegacyAtOperator = canonicalizeLegacyAtOperator;
MERuntime.canonicalizeHumanIdentity = canonicalizeHumanIdentity;
MERuntime.projectDnsHostToNamespace = projectDnsHostToNamespace;
MERuntime.normalizeCanonicalHandle = normalizeCanonicalHandle;
MERuntime.normalizeCanonicalSpace = normalizeCanonicalSpace;
MERuntime.validateKnownSpaces = validateKnownSpaces;
MERuntime.parseMeSpaceUri = parseMeSpaceUri;
MERuntime.tryParseMeSpaceUri = tryParseMeSpaceUri;
MERuntime.formatMeSpaceUri = formatMeSpaceUri;
MERuntime.DiskStore = DiskStore;
MERuntime.MemoryStore = MemoryStore;
MERuntime.createMe = createMe;
MERuntime.write = write;
MERuntime.define = define;
MERuntime.subscribe = subscribe;
MERuntime.normalizeProofMessage = normalizeProofMessage;
MERuntime.verifyEd25519Signature = verifyEd25519Signature;
MERuntime.deriveHkdfBytes = deriveHkdfBytes;
MERuntime.generateIdentityRoot = generateIdentityRoot;
MERuntime.wrapIdentityRoot = wrapIdentityRoot;
MERuntime.unwrapIdentityRoot = unwrapIdentityRoot;
MERuntime.changeIdentityRootPassword = changeIdentityRootPassword;
// Audiences (src/audience.ts): who can open a value, sealed and opened on the client.
MERuntime.sealAudience = sealAudience;
MERuntime.openAudience = openAudience;
MERuntime.audienceId = audienceId;

export default MERuntime;
export {
  ME,
  canonicalizeLegacyAtOperator,
  canonicalizeHumanIdentity,
  createThisMe,
  deriveBranchProofSeed,
  exportEd25519PublicKey,
  formatCanonicalMeUri,
  importEd25519SigningKey,
  normalizeCanonicalHandle,
  normalizeCanonicalSpace,
  normalizeProofMessage,
  parseCanonicalMeUri,
  parseMeUri,
  projectDnsHostToNamespace,
  validateKnownSpaces,
  parseMeSpaceUri,
  tryParseMeSpaceUri,
  formatMeSpaceUri,
  signEd25519Proof,
  tryParseMeUri,
  verifyEd25519Signature,
  deriveHkdfBytes,
  generateIdentityRoot,
  wrapIdentityRoot,
  unwrapIdentityRoot,
  changeIdentityRootPassword,
  sealAudience,
  openAudience,
  audienceId,
  canonicalize,
  group,
  minus,
};
export type { IdentityRootEnvelope } from "./src/identity-root.ts";
export type { AudienceEnvelopeV1, AudienceFormula, AudienceIdentity, AudienceKey, AudienceNodeV1, CanonicalAudience } from "./src/audience.ts";
export type {
  EncryptedBranchPlane,
  EncryptedScopeEntry,
  Memory,
  MESearchExactOptions,
  MESearchExactResult,
  MESearchHit,
  MEOptions,
  MEVectorIndex,
  MEVectorIndexBuildOptions,
  MEVectorIndexBuildResult,
  MEVectorIndexMeta,
  MEVectorPostingEntry,
  MEVectorSearchOptions,
  MEVectorSearchResult,
  MeTargetAst,
  SemanticPath,
  StoredWrappedKey,
  EncryptedBlob,
  OperatorToken,
  OperatorKind,
  OperatorRegistry,
  OperatorRegistryEntry,
  MEInstance,
  MEProxy,
  OperatorCall,
  OperatorMatch,
  OperatorKernel,
  OperatorResult,
  OperatorHandler,
} from "./src/types.ts";
export type { ThisMeInit, ThisMeInput, ThisMeKernel } from "./src/factory.ts";
export type { MeDB } from "./src/kernel/cascade.ts";
export type {
  CanonicalizeLegacyAtOperatorOptions,
  CanonicalizeHumanIdentityOptions,
  FormatCanonicalMeUriInput,
  FormatMeSpaceUriInput,
  MeCanonicalSpaceUri,
  ParseMeSpaceUriOptions,
  MeCanonicalNamespace,
  MeCanonicalPath,
  MeCanonicalSelector,
  MeCanonicalSelectorKind,
  MeCanonicalUri,
  MeDnsProjectionFailureReason,
  MeDnsProjectionResult,
  MeHumanIdentity,
  ParseCanonicalMeUriOptions,
  ParseMeUriOptions,
} from "./src/me-uri.ts";
export type {
  DiskStoreOptions,
  InstanceStore,
} from "./src/instance-store.ts";

/*
▄ ▄▄▄▄  ▗▞▀▚▖
  █ █ █ ▐▛▀▀▘
  █   █ ▝▚▄▄▖
             ",
        "
   ┓   ┏┓
┓┏┏┣┓┏┓┏┛
┗┻┛┛┗┗┛•
*/
