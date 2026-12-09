// Public sentinels only. Run with Typescript/node_modules/.bin/tsx.
import { ME } from '../Typescript/src/me.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const cases = [
  { name: 'scope', secret: 'PUBLIC_TEST_SCOPE_KEY_842', noise: null },
  { name: 'noise', secret: 'PUBLIC_TEST_SCOPE_KEY_842', noise: 'PUBLIC_TEST_NOISE_953' },
];
const value = 'PUBLIC_TEST_PRIVATE_VALUE_617';
const vectors = cases.map(c => {
  const k: any = new ME('public-snapshot-fixture');
  k.wallet['_'](c.secret);
  if (c.noise) k.wallet['~'](c.noise);
  k.wallet.balance(value);
  const snapshot = k.exportSnapshot();
  const raw = JSON.stringify(snapshot);
  for (const sentinel of [c.secret, c.noise, value].filter(Boolean) as string[]) {
    if (raw.includes(sentinel)) throw new Error(`TypeScript snapshot leaks ${sentinel}`);
  }
  const restored: any = new ME('public-snapshot-fixture');
  restored.hydrate(snapshot);
  const locked = restored('wallet.balance') ?? null;
  restored.wallet['_'](c.secret);
  if (c.noise) restored.wallet['~'](c.noise);
  const opened = restored('wallet.balance') ?? null;
  if (locked !== null || opened !== value) throw new Error(`TS restore contract failed: ${c.name}`);
  return { ...c, value, localSecrets: snapshot.localSecrets, localNoises: snapshot.localNoises,
    expressions: snapshot.memories.map((m: any) => m.expression), locked, opened };
});
const sources = ['Typescript/src/me.ts', 'Typescript/src/core-write.ts', 'Typescript/src/core-snapshot.ts'];
const hashes = Object.fromEntries(sources.map(p => [p, createHash('sha256').update(readFileSync(new URL('../' + p, import.meta.url))).digest('hex')]));
const data = JSON.stringify({ sources: hashes, vectors }, null, 2) + '\n';
const target = new URL('../Rust/tests/fixtures/typescript-snapshot-redaction.json', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== data) throw new Error('snapshot vectors are stale');
} else writeFileSync(target, data);
