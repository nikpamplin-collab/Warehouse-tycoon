import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {HallOfFame,hallRoute} from '../src/hall-of-fame.mjs';
import {standingsRoute,syncLiveDuel} from '../src/live-standings.mjs';

const origin='https://warehouse-tycoon-duel.nik-pamplin.workers.dev',solo='https://nikpamplin-collab.github.io';
const base=origin+'/api/live-standings';
const room='1'.repeat(48),secret=n=>String(n).repeat(64);
const create=()=>{
 const db=new DatabaseSync(':memory:');
 const sql={exec(query,...args){
  const cmd=db.prepare(query);
  if(/^(SELECT|PRAGMA)/.test(query)){const rows=cmd.all(...args);return {toArray:()=>rows,one:()=>rows[0]};}
  return cmd.run(...args);
 }};
 const hall=new HallOfFame({storage:{sql}});
 const env={HALL:{idFromName:x=>x,get:()=>({fetch:(url,init)=>hall.fetch(new Request(url,init))})}};
 const snapshots=[{seat:0,month:14,cash:900000,debt:300000},{seat:1,month:14,cash:500000,debt:300000}];
 const auth=async(r,req)=>r===room?snapshots[req.headers.get('Authorization')==='Bearer Alice'?0:req.headers.get('Authorization')==='Bearer Bob'?1:-1]:null;
 return {db,env,snapshots,auth,get:async mode=>(await standingsRoute(new Request(base+'?mode='+mode),env,auth)).json(),
  post:(value,{from=solo,token}={})=>{
   const h={'Origin':from,'Content-Type':'application/json'};
   if(token)h.Authorization='Bearer '+token;
   return standingsRoute(new Request(base,{method:'POST',headers:h,body:JSON.stringify(value)}),env,auth);
  }};
};
const payload=(action,no,month=0,cash=0,debt=0)=>({action,mode:'free-play',secret:secret(no),nickname:'Player '+no,month,cash,debt});
const duel=(action,nickname)=>({action,mode:'duel-career',room,nickname,month:131,cash:9e9,debt:0});

test('only explicitly opted-in solo players appear, ranked on last closed month and net cash',async()=>{
 const a=create();
 await a.post(payload('tick',1,1,60000,750));
 assert.deepEqual((await a.get('free-play')).rows,[]);
 await a.post(payload('join',1));
 assert.deepEqual((await a.get('free-play')).rows,[]);
 await a.post(payload('tick',1,14,60000,750));
 await a.post(payload('tick',1,14,900000,0)); // Same month spending or tab repeats cannot change rank.
 await a.post(payload('tick',1,13,900000,0)); // A late request cannot rewind the board.
 await a.post(payload('join',2,5,100000,1200));
 const rows=(await a.get('free-play')).rows;
 assert.deepEqual(rows.map(r=>[r.name,r.rank,r.score,r.year,r.monthInYear]),[['Player 2',1,98800,1,5],['Player 1',2,59250,2,2]]);
 assert.deepEqual(Object.keys(rows[0]).sort(),['mode','month','monthInYear','name','rank','score','year']);
 assert.ok(!JSON.stringify(rows).includes(secret(1)));
 assert.notEqual(a.db.prepare('SELECT key FROM live_entries WHERE name=?').get('Player 1').key,secret(1));
});

test('Duel data is authoritative, updates offline enrolled seats, and does not publish unjoined seats',async()=>{
 const a=create();
 assert.equal((await a.post(duel('join','Alice'))).status,403);
 assert.equal((await a.post(duel('join','Alice'),{from:origin,token:'Invalid'})).status,403);
 assert.equal((await a.post(duel('join','Alice'),{from:origin,token:'Alice'})).status,200);
 assert.equal((await a.get('duel-career')).rows[0].score,600000);
 assert.equal((await a.get('duel-career')).rows[0].month,14);
 await syncLiveDuel(a.env,room,[{seat:0,month:15,cash:800000,debt:300000},{seat:1,month:15,cash:900000,debt:300000}]);
 let rows=(await a.get('duel-career')).rows;
 assert.deepEqual(rows.map(r=>[r.name,r.month,r.score]),[['Alice',15,500000]]);
 assert.deepEqual((await a.get('free-play')).rows,[]);
 await a.post(duel('leave'),{from:origin,token:'Alice'});
 await syncLiveDuel(a.env,room,[{seat:0,month:16,cash:800000,debt:300000}]);
 rows=(await a.get('duel-career')).rows;
 assert.deepEqual(rows,[]);
});

test('finish removes live score without entering or changing final scores',async()=>{
 const a=create();
 await a.post(payload('join',1,359,9999,100));
 const hallRequest=new Request(origin+'/api/hall-of-fame',{method:'POST',headers:{Origin:solo,'Content-Type':'application/json'},body:JSON.stringify({
  id:'f2d7264c-1314-4bef-93c1-000000000001',name:'Final player',cash:30000,debt:700,month:360
 })});
 await hallRoute(hallRequest,a.env);
 await a.post({...payload('tick',1,360),finished:true});
 assert.deepEqual((await a.get('free-play')).rows,[]);
 const final=await (await hallRoute(new Request(origin+'/api/hall-of-fame'),a.env)).json();
 assert.deepEqual(final.rows.map(r=>[r.name,r.score]),[['Final player',29300]]);
 assert.equal((await a.post(payload('join',1,360))).status,409);
 await a.post(duel('join','Alice'),{from:origin,token:'Alice'});
 await syncLiveDuel(a.env,room,[{seat:0,month:360,finished:true}]);
 assert.deepEqual((await a.get('duel-career')).rows,[]);
});

test('rejects invalid nicknames, amounts, dates, secrets, and external write origins',async()=>{
 const a=create();
 const ok=payload('join',1,3,300000,10000);
 for(const bad of [{nickname:'<img>'},{cash:0.5},{debt:-10},{month:-1},{month:361},{secret:'too short'}])
  assert.equal((await a.post({...ok,...bad})).status,400);
 assert.equal((await a.post(ok,{from:'https://other.example'})).status,403);
 assert.deepEqual((await a.get('free-play')).rows,[]);
});
