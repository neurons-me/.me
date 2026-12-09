// Run with npx --prefix Typescript tsx compatibility/generate-seed-vectors.ts   (--check: fail if the fixture is stale)
// (tsx, not plain node: src/me.ts uses TypeScript syntax that Node type-stripping does not accept)
// The seed ladder: void (no seed), then "" (0 chars), then a, b, c, ab, abc… Each seed is its own root; the same seed
// must give the same identityHash, proof key and signature in TypeScript and Rust, wherever the runtime starts.
// Public test material only. Reads the reference SOURCE (src/me.ts), never a stale dist bundle.
import { ME } from '../Typescript/src/me.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ID = Symbol.for('me.identity');
const TIMESTAMP = 1_776_000_000_000;
const ROOT = 'local.test', EXPRESSION = 'ana', CHALLENGE = '{"nonce":"n-1"}';
// null = void (new ME()); "" is a real seed of length 0, not void. "ab" is even-length hex, so its proof material is
// the byte 0xab; "abc" is not hex, so it is its UTF-8 text; "ñ" checks UTF-8; "0xab" checks the 0x prefix.
const SEEDS: (string | null)[] = [null, '', 'a', 'b', 'c', 'ab', 'abc', 'ñ', '0xab', 'this.me/anonymous:v1'];

const realNow = Date.now;
Date.now = () => TIMESTAMP;
const vectors = [];
try {
  for (const seed of SEEDS) {
    const me: any = seed === null ? new ME() : new ME(seed);
    const identityHash = me[ID].hash;
    me['@'](EXPRESSION);
    let proof: any = null, proofError: string | null = null;
    try { proof = await me.prove({ rootNamespace: ROOT, challenge: CHALLENGE }); }
    catch (e) { proofError = String((e as Error)?.message || e); }
    vectors.push({
      seed, identityHash,
      proof: proof && { publicKey: proof.publicKey, signature: proof.signature, message: proof.message },
      proofError: proofError && 'seed material is required',
    });
  }
} finally { Date.now = realNow; }

const reference = readFileSync(new URL('../Typescript/src/me.ts', import.meta.url));
const data = JSON.stringify({
  source: 'Typescript/src/me.ts', sha256: createHash('sha256').update(reference).digest('hex'),
  anonymousSeed: 'this.me/anonymous:v1', expression: EXPRESSION, rootNamespace: ROOT, challenge: CHALLENGE, timestamp: TIMESTAMP,
  vectors,
}, null, 2) + '\n';
const target = new URL('../Rust/tests/fixtures/typescript-seed-ladder.json', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== data) throw new Error('seed vectors are stale; regenerate and review');
} else writeFileSync(target, data);
