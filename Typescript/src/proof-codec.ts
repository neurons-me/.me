/**
 * proof-codec.ts -- THE codec for signed bytes in .me. One owner: whoever signs (this.gui's identity agent, a
 * this.me client) and whoever verifies (netget, monad) import these functions instead of keeping a copy.
 *
 * What it owns:
 *   - canonical JSON: plain JSON with object keys sorted at EVERY level by UTF-16 code unit (Array.prototype.sort's
 *     default order), no whitespace. The same order as v1's normalizeProofMessage, so v1 bytes do not change.
 *     (this.gui's agent used to sort only top-level keys with localeCompare; that copy is gone.)
 *   - v1 message bytes (normalizeProofMessage) and v2 bytes ("me-proof/2\n" + canonical JSON) with their parser;
 *   - the X-Me-Proof header (base64url of JSON { bytes, signature });
 *   - sha256 (sync, pure, the same in the browser and in node) and the bodyHash of a call;
 *   - Ed25519 verification over the exact UTF-8 bytes, with a public key as raw base64url or SPKI PEM;
 *   - key ids: the keychain key id (monad keychain.ts: sha256 of the SPKI PEM, first 32 hex) and the agent key id
 *     (this.gui agentKeys.ts: sha256("me-agent-key:" + raw), first 32 hex). Two formats exist today; both live here.
 *
 * Shared test vectors: tests/vectors/proof-codec.json (generated from node's own crypto, checked by
 * tests/proof-codec.test.ts and by the verifiers that import this codec).
 */

export const PROOF_V2 = "me-proof/2";
export const PROOF_V2_TAG = "me-proof/2\n";
/** sha256('') -- a read carries no body. */
export const EMPTY_BODY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export type ProofCodecErrorCode = "NOT_PLAIN_JSON" | "INVALID_PUBLIC_KEY" | "INVALID_BASE64URL";

export class ProofCodecError extends Error {
  // A plain field, not a parameter property: node's type stripping (strip-only) loads this file in some tests.
  readonly code: ProofCodecErrorCode;
  constructor(code: ProofCodecErrorCode) {
    super(code);
    this.code = code;
    this.name = "ProofCodecError";
  }
}

// ─── canonical JSON ─────────────────────────────────────────────────────

/**
 * Canonical JSON: null, booleans, strings, finite numbers, arrays and plain objects only; object keys sorted at every
 * level by UTF-16 code unit. Anything else (undefined, a function, NaN, a Date, a class instance) throws
 * NOT_PLAIN_JSON -- a signer and a verifier can only agree on bytes both can rebuild from plain data.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new ProofCodecError("NOT_PLAIN_JSON");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map((item) => canonicalJson(item)).join(",") + "]";
  if (typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new ProofCodecError("NOT_PLAIN_JSON");
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(record[key])).join(",") + "}";
  }
  throw new ProofCodecError("NOT_PLAIN_JSON");
}

/**
 * v1 message bytes: the legacy, lenient spelling of canonical JSON (same order, same output for plain JSON; it does
 * not refuse non-plain values, so messages signed before the codec keep their exact bytes).
 */
export function normalizeProofMessage(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => normalizeProofMessage(item)).join(",") + "]";
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return "{" + keys.map((key) => JSON.stringify(key) + ":" + normalizeProofMessage(record[key])).join(",") + "}";
}

/** v1 bytes of a message built from plain fields (strict: refuses what canonicalJson refuses). */
export function buildV1Bytes(fields: Record<string, unknown>): string {
  return canonicalJson(fields);
}

// ─── bytes, base64url, sha256 ───────────────────────────────────────────

export function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(String(text));
}

export function utf8Text(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function base64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64urlDecode(text: string): Uint8Array {
  const raw = String(text || "");
  if (!/^[A-Za-z0-9_-]*$/.test(raw) || raw.length % 4 === 1) throw new ProofCodecError("INVALID_BASE64URL");
  const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function base64Encode(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256, synchronous and dependency-free (FIPS 180-4), so signer and verifier hash the same way everywhere. */
export function sha256Bytes(data: Uint8Array): Uint8Array {
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const len = data.length;
  const padded = new Uint8Array(((len + 9 + 63) >>> 6) << 6);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(len / 0x20000000));
  view.setUint32(padded.length - 4, (len << 3) >>> 0);
  const W = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const w15 = W[i - 15];
      const w2 = W[i - 2];
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, H[i]);
  return out;
}

/** sha256 of a UTF-8 string (or of bytes), lowercase hex. */
export function sha256Hex(input: string | Uint8Array): string {
  return toHex(sha256Bytes(typeof input === "string" ? utf8Bytes(input) : input));
}

/** What a call's bodyHash covers: sha256 of the canonical JSON of its body. */
export function bodyHash(body: unknown): string {
  return sha256Hex(canonicalJson(body));
}

// ─── v2 bytes ───────────────────────────────────────────────────────────

export type V2ReadFields = {
  v: typeof PROOF_V2; op: "read"; identityHash: string; keyId: string;
  method: "GET"; path: string; query: string; bodyHash: string;
  nonce: string; issuedAt: number; expiresAt: number; origin: string; audience: string;
};
export type V2CallFields = {
  v: typeof PROOF_V2; op: "call"; kind: string; identityHash: string; keyId: string; namespace: string;
  method: "POST"; path: string; bodyHash: string;
  nonce: string; issuedAt: number; expiresAt: number; origin: string; audience: string;
};
export type V2RegisterFields = {
  v: typeof PROOF_V2; op: "register"; identityHash: string; namespace: string; keyId: string; agentKey: string;
  nonce: string; issuedAt: number; expiresAt: number; origin: string; audience: string;
};
export type V2Fields = V2ReadFields | V2CallFields | V2RegisterFields;
export type V2Proof = { bytes: string; signature: string };

/** Exactly the fields each v2 op signs: no more, no fewer. */
export const V2_FIELD_KEYS: Readonly<Record<V2Fields["op"], readonly string[]>> = Object.freeze({
  call: Object.freeze(["v", "op", "kind", "identityHash", "keyId", "namespace", "method", "path", "bodyHash", "nonce", "issuedAt", "expiresAt", "origin", "audience"]),
  read: Object.freeze(["v", "op", "identityHash", "keyId", "method", "path", "query", "bodyHash", "nonce", "issuedAt", "expiresAt", "origin", "audience"]),
  register: Object.freeze(["v", "op", "identityHash", "namespace", "keyId", "agentKey", "nonce", "issuedAt", "expiresAt", "origin", "audience"]),
});

const V2_INTEGER_FIELDS = ["issuedAt", "expiresAt"];

export function buildV2Bytes(fields: V2Fields): string {
  return PROOF_V2_TAG + canonicalJson(fields);
}

/** The fields of a v2 message, or null: wrong or missing tag, not canonical, missing, unknown or mistyped fields. */
export function parseV2Bytes(bytes: unknown): V2Fields | null {
  if (typeof bytes !== "string" || !bytes.startsWith(PROOF_V2_TAG)) return null;
  let obj: Record<string, unknown>;
  try { obj = JSON.parse(bytes.slice(PROOF_V2_TAG.length)); } catch { return null; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj) || obj.v !== PROOF_V2) return null;
  const keys = (V2_FIELD_KEYS as Record<string, readonly string[] | undefined>)[String(obj.op)];
  if (!keys) return null;
  const present = Object.keys(obj);
  if (present.length !== keys.length || !keys.every((k) => present.includes(k))) return null;
  for (const k of keys) {
    if (V2_INTEGER_FIELDS.includes(k)) {
      if (!Number.isSafeInteger(obj[k])) return null;
    } else if (typeof obj[k] !== "string" || (k !== "query" && !obj[k])) {
      return null;
    }
  }
  let rebuilt: string;
  try { rebuilt = buildV2Bytes(obj as unknown as V2Fields); } catch { return null; }
  if (rebuilt !== bytes) return null; // canonical, byte for byte
  return obj as unknown as V2Fields;
}

/** The X-Me-Proof value of a proof: base64url(JSON{ bytes, signature }). */
export function encodeProofHeader(proof: V2Proof): string {
  return base64urlEncode(utf8Bytes(JSON.stringify({ bytes: proof.bytes, signature: proof.signature })));
}

/** An X-Me-Proof value -> { bytes, signature }, or null (only those two string keys, at most 16 KiB). */
export function decodeProofHeader(header: unknown): V2Proof | null {
  if (typeof header !== "string" || !header || header.length > 16384) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(utf8Text(base64urlDecode(header))); } catch { return null; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const p = parsed as Record<string, unknown>;
  if (Object.keys(p).sort().join(",") !== "bytes,signature") return null;
  if (typeof p.bytes !== "string" || typeof p.signature !== "string" || !p.signature) return null;
  return { bytes: p.bytes, signature: p.signature };
}

// ─── Ed25519 keys and verification ──────────────────────────────────────

const ED25519_SPKI_PREFIX = new Uint8Array([0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00]);

/** An Ed25519 public key, raw base64url (32 bytes) or SPKI PEM -> its 32 raw bytes. Throws INVALID_PUBLIC_KEY. */
export function ed25519PublicKeyBytes(publicKey: string): Uint8Array {
  const text = String(publicKey || "").trim();
  try {
    if (text.includes("BEGIN PUBLIC KEY")) {
      const b64 = text.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s+/g, "");
      const der = base64urlDecode(b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
      if (der.length !== 44 || !ED25519_SPKI_PREFIX.every((b, i) => der[i] === b)) throw new ProofCodecError("INVALID_PUBLIC_KEY");
      return der.slice(12);
    }
    const raw = base64urlDecode(text);
    if (raw.length !== 32) throw new ProofCodecError("INVALID_PUBLIC_KEY");
    return raw;
  } catch {
    throw new ProofCodecError("INVALID_PUBLIC_KEY");
  }
}

/** Raw base64url form of an Ed25519 public key (from raw or PEM). */
export function ed25519PublicKeyRaw(publicKey: string): string {
  return base64urlEncode(ed25519PublicKeyBytes(publicKey));
}

/** SPKI PEM form of an Ed25519 public key, exactly as node's KeyObject.export({ type: 'spki', format: 'pem' }). */
export function ed25519PublicKeyPem(publicKey: string): string {
  const raw = ed25519PublicKeyBytes(publicKey);
  const der = new Uint8Array(44);
  der.set(ED25519_SPKI_PREFIX);
  der.set(raw, 12);
  return "-----BEGIN PUBLIC KEY-----\n" + base64Encode(der) + "\n-----END PUBLIC KEY-----\n";
}

/** The keychain key id (monad keychain.ts): first 32 hex of sha256(SPKI PEM). */
export function keychainKeyId(publicKey: string): string {
  return sha256Hex(ed25519PublicKeyPem(publicKey)).slice(0, 32);
}

/** The identity agent's key id (this.gui agentKeys.ts): first 32 hex of sha256("me-agent-key:" + raw base64url). */
export function agentKeyId(publicKey: string): string {
  return sha256Hex("me-agent-key:" + ed25519PublicKeyRaw(publicKey)).slice(0, 32);
}

function subtleCrypto(): SubtleCrypto {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (!subtle) throw new Error("WebCrypto subtle is required for Ed25519");
  return subtle;
}

function exactBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** Ed25519 over the exact UTF-8 bytes of message; key raw base64url or SPKI PEM; signature base64url (64 bytes). */
export async function verifyEd25519(publicKey: string, message: string | Uint8Array, signature: string): Promise<boolean> {
  try {
    const raw = ed25519PublicKeyBytes(publicKey);
    const sig = base64urlDecode(signature);
    if (sig.length !== 64) return false;
    const subtle = subtleCrypto();
    const key = await subtle.importKey("raw", exactBuffer(raw), { name: "Ed25519" }, false, ["verify"]);
    const data = typeof message === "string" ? utf8Bytes(message) : message;
    return await subtle.verify({ name: "Ed25519" }, key, exactBuffer(sig), exactBuffer(data));
  } catch {
    return false;
  }
}

/** A proof's signature over its own bytes. */
export function verifyProof(publicKey: string, proof: V2Proof): Promise<boolean> {
  return verifyEd25519(publicKey, proof.bytes, proof.signature);
}

/** Signs exact bytes (UTF-8) with an Ed25519 CryptoKey; base64url signature. */
export async function signProofBytes(privateKey: CryptoKey, bytes: string): Promise<string> {
  const sig = await subtleCrypto().sign({ name: "Ed25519" }, privateKey, exactBuffer(utf8Bytes(bytes)));
  return base64urlEncode(new Uint8Array(sig));
}

/** Builds and signs a v2 proof. */
export async function signV2(privateKey: CryptoKey, fields: V2Fields): Promise<V2Proof> {
  const bytes = buildV2Bytes(fields);
  return { bytes, signature: await signProofBytes(privateKey, bytes) };
}
