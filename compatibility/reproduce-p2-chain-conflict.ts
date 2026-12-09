// P2 preflight: original records, concurrent histories, and A8's linear chain.
// Public test material. Imports TS source only; does not modify the kernel.
// node --import ./Typescript/node_modules/tsx/dist/loader.mjs compatibility/reproduce-p2-chain-conflict.ts [--check]
import { ME } from '../Typescript/src/me.ts';
import { compareLWW } from '../Typescript/src/core-index.ts';
import { hashFn } from '../Typescript/src/utils.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const chainOK = (ms: any[]) => ms.every((m, i) =>
  (m.prevHash ?? '') === (i ? ms[i - 1].hash : ''));
function permutations(xs: any[]): any[][] {
  return xs.length === 0 ? [[]] : xs.flatMap((x, i) =>
    permutations(xs.filter((_, j) => j !== i)).map(rest => [x, ...rest]));
}
const originalNow = Date.now;
let evidence;
Date.now = () => 1_776_000_000_000;
try {
  const base: any = new ME('public-p2-chain-fixture');
  base.balance(0);
  const snapshot = base.exportSnapshot();
  const a: any = new ME('public-p2-chain-fixture');
  a.hydrate(snapshot);
  a.balance(10);
  const b: any = new ME('public-p2-chain-fixture');
  b.hydrate(snapshot);
  b.balance(20);
  const records = [snapshot.memories[0], a.memories[1], b.memories[1]];
  assert.equal(records[1].prevHash, records[0].hash);
  assert.equal(records[2].prevHash, records[0].hash);
  assert.notEqual(records[1].hash, records[2].hash);
  assert.equal(records[1].seq, records[2].seq);
  for (const m of records) {
    assert.equal(m.hash, hashFn(JSON.stringify({
      path: m.path, operator: m.operator, expression: m.expression,
      value: m.value, effectiveSecret: '', prevHash: m.prevHash ?? '',
    })));
  }
  const orders = permutations(records);
  const chainPreservingPermutations = orders.filter(chainOK).length;
  assert.equal(chainPreservingPermutations, 0);
  const winner = compareLWW(records[1], records[2]) > 0 ? records[1] : records[2];
  const observations = orders.flatMap(memories => ['hydrate', 'replay', 'learn'].map(mode => {
    const k: any = new ME('public-p2-chain-fixture');
    if (mode === 'hydrate') k.hydrate({ memories });
    else if (mode === 'replay') k.replayMemories(memories);
    else for (const m of memories) k.learn(m);
    const originalRecordsPreserved = records.every(m => k.memories.some((n: any) =>
      n.hash === m.hash && n.prevHash === m.prevHash && n.seq === m.seq));
    const value = k('balance');
    if (mode === 'hydrate') {
      assert.equal(value, winner.value);
      assert.equal(originalRecordsPreserved, true);
      assert.equal(chainOK(k.memories), false);
    } else {
      assert.equal(chainOK(k.memories), true);
      assert.equal(originalRecordsPreserved, false);
      assert.equal(value, memories[memories.length - 1].value);
    }
    return { mode, order: memories.map((m: any) => m.value), value,
      chainOK: chainOK(k.memories), originalRecordsPreserved };
  }));
  evidence = { records, chainPreservingPermutations, observations };
} finally { Date.now = originalNow; }
const paths = ['core-write.ts', 'core-index.ts', 'core-snapshot.ts', 'utils.ts'];
const sources = Object.fromEntries(paths.map(p => [p, createHash('sha256')
  .update(readFileSync(new URL('../Typescript/src/' + p, import.meta.url))).digest('hex')]));
const data = JSON.stringify({ sources, ...evidence }, null, 2) + '\n';
const target = new URL('./p2-chain-conflict-observations.json', import.meta.url);
if (process.argv.includes('--check')) assert.equal(readFileSync(target, 'utf8'), data);
else writeFileSync(target, data);
console.log(JSON.stringify({ chainPreservingPermutations: evidence.chainPreservingPermutations,
  permutationsChecked: 6, observationsChecked: evidence.observations.length }));
