import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {HallOfFame,hallRoute} from '../src/hall-of-fame.mjs';
const base='https://warehouse-tycoon-duel.nik-pamplin.workers.dev/api/hall-of-fame';
const origin='https://nikpamplin-collab.github.io';
const id=i=>'f2d7264c-1314-4bef-93c1-'+String(i).padStart(12,'0');
const entry=(i,cash,debt=0)=>({id:id(i),month:360,cash,debt,name:'Player '+i});
const make=()=>{
 const db=new DatabaseSync(':memory:');
 const hall=new HallOfFame({storage:{sql:{exec(q,...a){
  const p=db.prepare(q);
  if(/^(SELECT|PRAGMA)/.test(q)){const rows=p.all(...a);return {toArray:()=>rows,one:()=>rows[0]};}
  return p.run(...a);
 }}}});
 const env={HALL:{idFromName:s=>s,get:()=>({fetch:(url,init)=>hall.fetch(new Request(url,init))})}};
 return {
  get:(entry)=>hallRoute(new Request(base+(entry?'?entry='+entry:'')),env),
  post:(body,from=origin)=>hallRoute(new Request(base,{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)}),env),
  preflight:()=>hallRoute(new Request(base,{method:'OPTIONS',headers:{Origin:origin}}),env)
 };
};
test('net cash ranks across independent players, ties share a place and re-entry is idempotent',async()=>{
 const g=make();
 assert.deepEqual(await (await g.get()).json(),{rows:[],rank:null});
 assert.equal((await g.preflight()).headers.get('Access-Control-Allow-Origin'),origin);
 assert.equal((await (await g.post(entry(1,300,100))).json()).rank,1);
 await g.post(entry(2,600,300));
 await g.post(entry(3,500,200));
 await g.post(entry(4,100,200));
 const again=await (await g.post(entry(1,800))).json();
 assert.equal(again.rank,3);
 const board=await (await g.get(id(1))).json();
 assert.equal(board.rank,3);
 assert.deepEqual(board.rows.map(r=>[r.rank,r.score]),[[1,300],[1,300],[3,200],[4,-100]]);
 assert.ok(board.rows.every(r=>Object.keys(r).sort().join(',')==='mode,name,rank,score'));
});
test('rejects incomplete careers, invalid values and markup nicknames',async()=>{
 const g=make();
 for(const changes of [{month:359},{month:361},{cash:1.5},{debt:-2},{cash:2e13},{id:'unknown'},{name:'<b>Player</b>'},{name:'a'.repeat(1500)}]){
  assert.equal((await g.post({...entry(1,10),...changes})).status,400);
 }
 assert.equal((await g.post(entry(1,10),'https://elsewhere.example')).status,403);
 assert.equal((await g.get('wrong-id')).status,400);
});
test('returns rank beyond the visible top 25 without leaking entry IDs',async()=>{
 const g=make();for(let i=1;i<27;i++)await g.post(entry(i,i));
 const a=await (await g.get(id(1))).json();
 assert.equal(a.rows.length,25);
 assert.equal(a.rank,26);
 assert.equal(a.rows[0].score,26);
});
