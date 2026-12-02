import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import worker,{MatchRoom,HallOfFame} from '../src/worker.mjs';
import {createEngine} from '../generated/engine.mjs';

const origin='https://duel.example.test';
const plan=(bids={},racks=0)=>({roster:[4,0,0],trucks:3,racks,bids});
function deploy(){
 const vault=new Map();
 let objects=new Map();
 function storage(key){
  if(vault.has(key))return vault.get(key);
  const db=new DatabaseSync(':memory:');
  const s={sql:{exec(query,...bindings){if(/^(SELECT|PRAGMA)/.test(query)){const rows=db.prepare(query).all(...bindings);return Object.assign(rows,{toArray:()=>rows,one:()=>rows[0]});}db.prepare(query).run(...bindings);return[];}},
   transactionSync(fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}},
   async setAlarm(when){s.alarm=when;}};
  vault.set(key,s);return s;
 }
 const env={HALL:{idFromName:name=>name,get(key){const room=new HallOfFame({storage:storage(key)});return {fetch:(url,options)=>room.fetch(new Request(url,options))};}},ASSETS:{fetch:()=>new Response('<h1>Duel</h1>')},MATCHES:{idFromName:name=>name,get(key){
  if(!objects.has(key))objects.set(key,new MatchRoom({storage:storage(key)}));
  const instance=objects.get(key);return {fetch:(url,options)=>instance.fetch(new Request(url,options))};
 }}};
 async function call(path,{token,body,from=origin,code=200}={}){
  const h={};if(token)h.Authorization='Bearer '+token;
  if(body!==undefined){h.Origin=from;h['Content-Type']='application/json';}
  const r=await worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:h,body:body===undefined?undefined:JSON.stringify(body)}),env);
  const payload=await r.json();assert.equal(r.status,code,JSON.stringify(payload));return payload;
 }
 const host=()=>call('/api/rooms',{body:{},code:201});
 const opponent='ab'.repeat(24);
 const join=(x,t=opponent)=>call('/api/rooms/'+x.id+'/join',{body:{invite:x.invite,seatToken:t}});
 const read=(x,t=x.seatToken)=>call('/api/rooms/'+x.id,{token:t});
 const lock=(x,t,month,p=plan(),code=200)=>call('/api/rooms/'+x.id+'/lock',{token:t,body:{month,plan:p},code});
 return {call,host,join,read,lock,opponent,restart(){objects=new Map();}};
}
test('create, join and recover after worker restart without exposing credentials or private data',async()=>{
 const b=deploy(), h=await b.host();
 assert.match(h.id,/^[a-f0-9]{48}$/);assert.notEqual(h.invite,h.seatToken);
 const before=await b.read(h);assert.equal(before.joined,false);
 await b.lock(h,h.seatToken,1,plan(),409);
 const guest=await b.join(h);assert.equal(guest.state.seat,1);
 const retry=await b.join(h);assert.equal(retry.seatToken,guest.seatToken);
 await b.call('/api/rooms/'+h.id+'/join',{body:{invite:h.invite,seatToken:'aa'.repeat(24)},code:403});
 await b.call('/api/rooms/'+h.id,{token:h.invite,code:403});
 b.restart();const resumed=await b.read(h);
 assert.equal(resumed.seat,0);assert.equal(resumed.joined,true);
 assert.deepEqual(Object.keys(resumed.rival).sort(),['bankrupt','name']);
 for(const secret of [h.seatToken,h.invite,guest.seatToken])assert.ok(!JSON.stringify(resumed).includes(secret));
});
test('both players lock in without seeing sealed bids; only one award, retries do not advance twice',async()=>{
 const b=deploy();
 let h, first, tender;
 // Generated contracts may all be too large for the starter, so grow both sites until work fits.
 h=await b.host();const guest=await b.join(h);
 await b.lock(h,h.seatToken,1,plan({},3));await b.lock(h,guest.seatToken,1,plan({},3));
 first=await b.read(h);tender=first.tenders.find(t=>t.fit);
 assert.ok(tender,'a fit should exist once both depots have added three racks');
 const month=first.month;
 await b.lock(h,h.seatToken,month,plan({[tender.id]:{storage:16.12,handling:4.73}}));
 const before=await b.read(h,guest.seatToken);
 assert.equal(before.rivalReady,true);assert.equal(before.myPlan,null);
 assert.doesNotMatch(JSON.stringify(before),/16\.12|4\.73/);
 const submit=plan({[tender.id]:{storage:4,handling:1}});
 const [a,d]=await Promise.all([b.lock(h,guest.seatToken,month,submit),b.lock(h,guest.seatToken,month,submit)]);
 assert.equal(a.month,month+1);assert.equal(d.month,month+1);assert.equal(a.revision,d.revision);
 assert.equal(a.result.find(x=>x.title===tender.title).winner,'Guest Logistics');
 assert.equal(a.rivalReady,false);assert.equal(a.myPlan,null);
 assert.equal((await b.read(h)).month,month+1);
});
test('invalid plan never marks ready; origin and authentication checks are enforced',async()=>{
 const b=deploy(),h=await b.host();await b.join(h);
 await b.lock(h,h.seatToken,1,plan({},9),400);
 await b.lock(h,h.seatToken,1,plan({madeup:{storage:1,handling:1}}),400);
 await b.lock(h,h.seatToken,2,plan(),409);
 assert.equal((await b.read(h)).ready,false);
 await b.call('/api/rooms',{body:{},from:'https://elsewhere.test',code:403});
 await b.call('/api/rooms/'+h.id,{token:'aa'.repeat(24),code:403});
});
test('a full 12-month match can settle identically from durable save and ends with scores',()=>{
 const e=createEngine(1234);let game=e.newGame(['First','Second']);
 const run=saved=>{
  for(let i=0;i<12;i++){
   const views=[e.view(saved,0),e.view(saved,1)];
   const decisions=views.map((v,idx)=>{
    const t=v.tenders.find(t=>t.fit), bids=t?{[t.id]:{storage:16-idx,handling:5}}:{};
    return e.cleanPlan(saved,idx,{roster:[4,0,0],trucks:3,racks:0,bids});
   });
   saved=e.close(saved,decisions);
   if(e.view(saved,0).done)break;
  }
  return saved;
 };
 const a=run(structuredClone(game)), b=run(structuredClone(game));
 assert.deepEqual(a,b);assert.equal(a.month,13);
 assert.equal(e.view(a,0).done,true);assert.equal(e.view(a,0).score.length,2);
 assert.equal(a.firms.every(f=>f.history.length===12),true);
});
test('one shared board stores solo and server-verified Duel entries across seats and restarts',async()=>{
 const b=deploy(),h=await b.host(),g=await b.join(h);
 const path='/api/hall-of-fame', duo={mode:'duel',room:h.id,name:'Player One',cash:99999999999};
 await b.call(path,{token:h.seatToken,body:duo,code:409});
 await b.call(path,{from:'https://nikpamplin-collab.github.io',body:{id:'f2d7264c-1314-4bef-93c1-000000000001',month:360,cash:50000,debt:30000,name:'Solo Player'}});
 const room=b;
 for(let i=1;i<=12;i++){
  const a=await room.read(h),c=await room.read(h,g.seatToken);
  const bid=(v,n)=>{const x=v.tenders.find(x=>x.fit);return x?{[x.id]:{storage:16-n,handling:5}}:{};};
  await b.lock(h,h.seatToken,i,plan(bid(a,0)));
  await b.lock(h,g.seatToken,i,plan(bid(c,1)));
 }
 await b.call(path,{token:'bb'.repeat(24),body:duo,code:409});
 const one=await b.call(path,{token:h.seatToken,body:duo});
 const two=await b.call(path,{token:g.seatToken,body:{...duo,name:'Player Two'}});
 assert.notEqual(one.entry,two.entry);
 b.restart();
 assert.equal((await b.call(path,{token:h.seatToken,body:duo})).entry,one.entry);
 const all=await b.call(path);
 assert.deepEqual(all.rows.map(x=>x.mode).sort(),['duel','duel','free-play']);
 assert.ok(all.rows.every(x=>x.score!==duo.cash));
 assert.equal((await b.call(path+'?mode=duel')).rows.length,2);
 assert.ok((await b.call(path+'?entry='+one.entry)).rank>0);
});
