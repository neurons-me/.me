// P2 investigation, not a claim of Rust parity. Public deterministic material only.
// node --import ./Typescript/node_modules/tsx/dist/loader.mjs compatibility/reproduce-lww-replay.ts [--check]
import { ME } from '../Typescript/src/me.ts';
import { compareLWW } from '../Typescript/src/core-index.ts';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const originalNow = Date.now;
let observations;
Date.now = () => 1_776_000_000_000;
try {
  const k: any = new ME('public-lww-reference');
  k.balance(10);
  k.balance(20);
  const input = k.exportSnapshot().memories;
  observations = [input, [...input].reverse()].map(memories => {
    const replay: any = new ME('public-lww-reference');
    replay.replayMemories(memories);
    const hydrate: any = new ME('public-lww-reference');
    hydrate.hydrate({ memories });
    return { input, order: memories.map((m: any) => m.value),
      replay: replay('balance'), replaySeq: replay.memories.map((m: any) => m.seq),
      hydrate: hydrate('balance') };
  });
  assert.equal(compareLWW(input[1], input[0]) > 0, true);
  assert.deepEqual(observations.map(o => o.hydrate), [20, 20]);
  assert.deepEqual(observations.map(o => o.replay), [20, 10]);
} finally {
  Date.now = originalNow;
}
const files = ['me.ts', 'core-index.ts', 'core-write.ts', 'core-snapshot.ts', 'kernel-state.ts'];
const sources = Object.fromEntries(files.map(f => [f, createHash('sha256')
  .update(readFileSync(new URL('../Typescript/src/' + f, import.meta.url))).digest('hex')]));
const data = JSON.stringify({ sources, observations }, null, 2) + '\n';
const target = new URL('./lww-reference-observations.json', import.meta.url);
if (process.argv.includes('--check')) assert.equal(readFileSync(target, 'utf8'), data);
else writeFileSync(target, data);
console.log(JSON.stringify(observations.map(({order, replay, replaySeq, hydrate}) => ({order, replay, replaySeq, hydrate}))));
