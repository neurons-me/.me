import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ME} from '../src/me.ts';
const fresh=():any=>new ME('independent-fixture');
const restore=(a:any)=>{const b=fresh();b.hydrate(JSON.parse(JSON.stringify(a.exportSnapshot())));return b;};
// This is the legacy chain, not a DAG-format test.
for(const speed of ['eager','lazy']){
 const a=fresh();a.setRecomputeMode(speed);a.input(10);a['=']('out','input+1');a['=']('twice','out*2');
 const before=a.memories,b=restore(a);b.setRecomputeMode(speed);assert.deepEqual(b.memories,before);b.input(20);assert.equal(b('out'),21);assert.equal(b('twice'),42);
 assert.equal(a.exportSnapshot().formatVersion,2);assert.ok(a.memories.every((m:any)=>!('parents' in m)&&!('version' in m)&&'prevHash' in m));
 assert.equal(b.projectPublic('out'),21);assert.equal(b.projectPublic().twice,42);
 for(const mode of ['replay','learn']) {const c=fresh();if(mode==='replay')c.replayMemories(a.memories);else for(const m of a.memories)c.learn(m);c.input(20);assert.equal(c('out'),21);}
}
{
 const a=fresh();a.hydrate({formatVersion:2,memories:[{path:'old',operator:'=',expression:11,value:11,timestamp:1,seq:0,prevHash:'',hash:'legacy-value'}]});
 assert.equal(a('old'),undefined);assert.equal(a.explain('old').meta.declaration.status,'historical');assert.equal(a.explain('old').meta.declaration.historicalValue,11);
 assert.deepEqual(a.as(null).explain('old'),fresh().as(null).explain('old'));assert.equal(a.projectPublic('old'),undefined);
 a.execute('me://self:write/old',11,'=');const b=restore(a);assert.equal(b('old'),11,'explicitly declaring a literal recovers availability, without inventing a formula');
}
{
 const a=fresh();a['+']('link','pointer');a.data.value(7);const b=restore(a);b.next.link('data');assert.equal(b('next.value'),7);
 const c=fresh();c.replayMemories(a.memories);c.next.link('data');assert.equal(c('next.value'),7);
}
{
 const a=fresh();await a.createIdentityRoot('owner-password');a.vault['_']('scope-key');a.vault.input(10);a['=']('out','vault.input + 1234567');
 const wire=JSON.stringify(a.exportSnapshot());assert.ok(!wire.includes('vault.input + 1234567'));assert.ok(!wire.includes('scope-key'));
 const b=restore(a);assert.equal(b('out'),undefined);assert.equal(b.projectPublic('out'),undefined);
 assert.deepEqual(b.as(null).explain('out'),fresh().as(null).explain('out'),'no private failure reason is public');
 assert.equal(b.explain('out').meta.declaration.reason,'identity-root-locked');
 await b.unlockIdentity('owner-password');assert.equal(b('out'),undefined);b.vault['_']('scope-key');assert.equal(b('out'),1234577);
 b.vault.input(20);assert.equal(b('out'),1234587);assert.equal(b.projectPublic('out'),1234587);assert.equal(b.projectPublic('vault'),undefined);
 b.lockIdentity();assert.equal(b('out'),undefined);assert.equal(b.projectPublic('vault.input'),undefined);assert.deepEqual(b.as(null).explain('out'),fresh().as(null).explain('out'));
}
{
 const a=fresh();a.rows['[i]']['=']('twice','input*2');a.rows['0'].input(2);a.stats['=']('sum','rows[].twice');
 const b=restore(a);b.rows['1'].input(3);assert.equal(b('stats.sum'),10);assert.equal(b.projectPublic('rows')['1'].twice,6);
}
{
 const a=fresh();await a.createIdentityRoot('lazy-owner-password');a.vault['_']('lazy-scope');a.vault.input(10);a.rows['0']['=']('out','vault.input+1');a.setRecomputeMode('lazy');a.vault.input(20);
 assert.equal(a.projectPublic('rows.0.out'),undefined,'public reader cannot serve the previous cached private derivation');
 assert.equal(a.as(null)('rows[].out'),undefined,'public aggregate cannot serve a stale private term either');
 assert.equal(a('rows.0.out'),21,'guest reads must not poison the owner recompute cache');assert.equal(a.projectPublic('rows.0.out'),21);
}
{
 const a=fresh();a.box({shown:1,hidden:2});a.box.hidden['_']('hide-child');
 assert.deepEqual(a.projectPublic('box'),{shown:1},'subtrees apply the same visibility as leaf reads');
}
{
 const a=fresh();await a.createIdentityRoot('old-topology-owner');a['_']('root-scope');a.secret(3178.1516);
 const snap=JSON.parse(JSON.stringify(a.exportSnapshot()));delete snap.localSecrets;
 const b=fresh();b.hydrate(snap);assert.equal(b.projectPublic('secret'),undefined,'history-only scope evidence must not expose a closed value as public null');
}
{
 // Captured from the installed pre-fix this.me 4.5.0; no invented hashes.
 const snap=JSON.parse(readFileSync(new URL('./fixtures/pre-persistence.snapshot.json',import.meta.url),'utf8'));
 const a=fresh();a.hydrate(snap);a.input(20);assert.equal(a('output'),undefined);
 assert.equal(a.explain('output').meta.declaration.historicalValue,11);
 assert.deepEqual(a.memories.slice(0,snap.memories.length),snap.memories,'historical annotation preserves real legacy records and their hashes');
 a['=']('output','input + 1');assert.equal(a('output'),21,'the owner can explicitly restore the missing formula');
}
console.log('PASS independent persistence: format-2 chain, historical provenance, explicit literals, private diagnostics, public kernel projection, reactive restart and alias replay');
