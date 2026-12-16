// The proof codec (src/proof-codec.ts) against the shared vectors (tests/vectors/proof-codec.json, generated from
// node's own crypto). Run: node --import tsx tests/proof-codec.test.ts
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../src/proof-codec.ts';
import { normalizeProofMessage as viaCrypto } from '../src/crypto.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const V = JSON.parse(fs.readFileSync(path.join(here, 'vectors', 'proof-codec.json'), 'utf8'));

// canonical JSON: deep, by UTF-16 code unit; v1's normalizeProofMessage is the same bytes for plain JSON.
for (const { input, expected } of V.canonical) {
  assert.equal(C.canonicalJson(input), expected, 'canonical ' + JSON.stringify(input));
  assert.equal(C.normalizeProofMessage(input), expected, 'v1 bytes ' + JSON.stringify(input));
  assert.equal(viaCrypto(input), expected, 'crypto.ts re-exports the same function');
}
// the order is code unit, not localeCompare (the GUI's old order), and it is deep:
assert.equal(C.canonicalJson({ b: 1, B: 1, a: 1, A: 1 }), '{"A":1,"B":1,"a":1,"b":1}');
assert.equal(C.canonicalJson({ o: { b: 1, a: 1 } }), '{"o":{"a":1,"b":1}}');
assert.equal(C.canonicalJson({ '\uFFFD': 1, '\u{1D49C}': 2 }), '{"\u{1D49C}":2,"\uFFFD":1}', 'surrogates sort by code unit');
for (const bad of [undefined, NaN, Infinity, () => 1, new Date(0), { a: undefined }, [1, undefined], new (class X {})()]) {
  assert.throws(() => C.canonicalJson(bad), /NOT_PLAIN_JSON/, 'refuses ' + String(bad));
}

for (const { input, hex } of V.sha256) assert.equal(C.sha256Hex(input), hex, 'sha256 of ' + input.length + ' chars');
for (let n = 0; n < 300; n += 7) {
  const s = 'x'.repeat(n) + 'é';
  assert.equal(C.sha256Hex(s), crypto.createHash('sha256').update(s, 'utf8').digest('hex'), 'sha256 len ' + n);
}
assert.equal(C.sha256Hex(''), C.EMPTY_BODY_SHA256);
for (const { body, hex } of V.bodyHash) assert.equal(C.bodyHash(body), hex);

// keys: raw <-> PEM exactly as node exports it; both key-id formats.
assert.equal(C.ed25519PublicKeyPem(V.key.raw), V.key.pem);
assert.equal(C.ed25519PublicKeyRaw(V.key.pem), V.key.raw);
assert.equal(C.keychainKeyId(V.key.raw), V.key.keychainKeyId);
assert.equal(C.keychainKeyId(V.key.pem), V.key.keychainKeyId);
assert.equal(C.agentKeyId(V.key.pem), V.key.agentKeyId);
assert.throws(() => C.ed25519PublicKeyBytes('not-a-key'), /INVALID_PUBLIC_KEY/);

// v1 bytes and signature
assert.equal(C.buildV1Bytes(V.v1.fields), V.v1.bytes);
assert.equal(await C.verifyEd25519(V.key.pem, V.v1.bytes, V.v1.signature), true);
assert.equal(await C.verifyEd25519(V.key.raw, V.v1.bytes + ' ', V.v1.signature), false);

// v2: build, parse, header, verify; and every way of breaking it
for (const vec of V.v2) {
  assert.equal(C.buildV2Bytes(vec.fields), vec.bytes, 'v2 bytes ' + vec.fields.op);
  assert.deepEqual(C.parseV2Bytes(vec.bytes), vec.fields);
  assert.equal(C.encodeProofHeader({ bytes: vec.bytes, signature: vec.signature }), vec.header);
  assert.deepEqual(C.decodeProofHeader(vec.header), { bytes: vec.bytes, signature: vec.signature });
  assert.equal(await C.verifyProof(V.key.raw, { bytes: vec.bytes, signature: vec.signature }), true);
  assert.equal(await C.verifyProof(V.key.pem, { bytes: vec.bytes, signature: vec.signature }), true);
  const tampered = vec.bytes.replace('"nonce":"', '"nonce":"X');
  assert.equal(await C.verifyProof(V.key.raw, { bytes: tampered, signature: vec.signature }), false);
  assert.equal(C.parseV2Bytes(vec.bytes.replace('me-proof/2\n', 'me-proof/1\n')), null, 'wrong tag');
  assert.equal(C.parseV2Bytes('me-proof/2\n' + JSON.stringify(vec.fields)), JSON.stringify(vec.fields) === vec.bytes.slice(11) ? vec.fields : null, 'not canonical');
  assert.equal(C.parseV2Bytes(C.PROOF_V2_TAG + C.canonicalJson({ ...vec.fields, extra: 'x' })), null, 'unknown field');
  const { nonce: _n, ...missing } = vec.fields as Record<string, unknown>;
  assert.equal(C.parseV2Bytes(C.PROOF_V2_TAG + C.canonicalJson(missing)), null, 'missing field');
  assert.equal(C.parseV2Bytes(C.PROOF_V2_TAG + C.canonicalJson({ ...vec.fields, issuedAt: 1.5 })), null, 'non-integer time');
}
assert.equal(C.decodeProofHeader('!!'), null);
assert.equal(C.decodeProofHeader(Buffer.from(JSON.stringify({ bytes: 'x', signature: 'y', more: 1 })).toString('base64url')), null);

// signing through the codec verifies with node, and the reverse
const kp = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as unknown as CryptoKeyPair;
const rawKey = Buffer.from(await crypto.subtle.exportKey('raw', kp.publicKey)).toString('base64url');
const signed = await C.signV2(kp.privateKey, V.v2[0].fields);
assert.equal(signed.bytes, V.v2[0].bytes);
assert.equal(crypto.verify(null, Buffer.from(signed.bytes, 'utf8'), crypto.createPublicKey(C.ed25519PublicKeyPem(rawKey)), Buffer.from(signed.signature, 'base64url')), true);
console.log('proof-codec: ok');
