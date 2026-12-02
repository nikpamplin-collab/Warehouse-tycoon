import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://127.0.0.1:8794';
const req=(path,data,token)=>fetch(base+path,{headers:{...(data?{'Origin':base,'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(data?{method:'POST',body:JSON.stringify(data)}:{})});
for(const [path,label] of [['/','/duel-entry.js'],['/career/','Create Duel'],['/classic/','CLASSIC DUEL']]){
 const r=await req(path);assert.equal(r.status,200);assert.match(await r.text(),new RegExp(label));
}
const a=await req('/api/career/rooms',{mode:'peak',guide:false});assert.equal(a.status,201);const {id,seatToken,invite}=await a.json();
const room='/api/career/rooms/'+id,guest='c'.repeat(48);
const b=await req(room+'/join',{invite,seatToken:guest});assert.equal(b.status,200);const g=(await b.json()).state;assert.equal(g.ui.challenge.kind,'peak');
const h=await (await req(room,undefined,seatToken)).json();assert.deepEqual(h.tenders,g.tenders);
const x=await (await req(room+'/lock',{month:1},seatToken)).json();assert.equal(x.month,1);assert.equal(x.ready,true);
const y=await (await req(room+'/lock',{month:1},guest)).json();assert.equal(y.month,2);
assert.equal((await (await req(room,undefined,seatToken)).json()).month,2);
assert.equal((await req('/api/hall-of-fame',{mode:'duel',format:'career',room:id,name:'QA tester'},seatToken)).status,409);
console.log('Cloudflare: both pages, same bids, scenario, both lock, resume, early ranking blocked');
