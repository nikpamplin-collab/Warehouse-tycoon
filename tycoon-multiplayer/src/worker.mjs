import {hallRoute, HallOfFame} from './hall-of-fame.mjs';
import {standingsRoute,syncLiveDuel} from './live-standings.mjs';
export {HallOfFame};
import careerWorker,{CareerRoom} from '../../tycoon-career/src/worker.mjs';
export {CareerRoom};
import {Problem,roomCreate,roomJoin,roomLock,roomRead,roomSeat} from './room.mjs';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
const idPattern=/^[a-f0-9]{48}$/;
async function hash(str){
 if(!idPattern.test(str||''))return null;
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str))),x=>x.toString(16).padStart(2,'0')).join('');
}
const json=(data,code=200)=>new Response(JSON.stringify(data),{status:code,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const fail=(e)=>e instanceof Problem?json({error:e.message},e.status):json({error:'The match could not be updated. Please retry.'},500);
async function body(req){
 if(!/^application\/json(\s*;|$)/i.test(req.headers.get('content-type')||''))throw new Problem(415,'Expected JSON.');
 const rd=req.body?.getReader();if(!rd)throw new Problem(400,'Missing input.');
 let len=0;const chunks=[];
 while(true){const x=await rd.read();if(x.done)break;len+=x.value.byteLength;if(len>8192){await rd.cancel();throw new Problem(413,'Plan is too large.');}chunks.push(x.value);}
 const full=new Uint8Array(len);let i=0;for(const x of chunks){full.set(x,i);i+=x.length;}
 try{const val=JSON.parse(new TextDecoder().decode(full));if(val&&typeof val==='object'&&!Array.isArray(val))return val;}
 catch{}
 throw new Problem(400,'Invalid input.');
}
async function duelHallScore(env,id,req){
 if(!idPattern.test(id||''))return null;
 const auth=await hash(req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]);
 if(!auth)return null;
 const room=env.MATCHES.get(env.MATCHES.idFromName(id));
 const r=await room.fetch('https://room.internal/hall-score',{headers:{'X-Seat-Digest':auth}});
 if(!r.ok)return null;
 const x=await r.json();
 const h=await hash(id);
 const entry=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('duel-hall:'+h+':'+x.seat))).slice(0,16);
 entry[6]=(entry[6]&15)|80;entry[8]=(entry[8]&63)|128;
 const t=Array.from(entry,b=>b.toString(16).padStart(2,'0')).join('');
 return {id:t.slice(0,8)+'-'+t.slice(8,12)+'-'+t.slice(12,16)+'-'+t.slice(16,20)+'-'+t.slice(20,32),score:x.score};
}
async function careerHallScore(env,id,req){
 if(!idPattern.test(id||''))return null;
 const auth=await hash(req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]);
 if(!auth)return null;
 const r=await env.CAREERS.get(env.CAREERS.idFromName(id)).fetch('https://room.internal/hall-score',{headers:{'X-Seat-Digest':auth}});
 return r.ok?await r.json():null;
}
async function careerLiveSnapshot(env,id,request){
 if(!idPattern.test(id||''))return null;
 const auth=await hash(request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]);
 if(!auth)return null;
 const r=await env.CAREERS.get(env.CAREERS.idFromName(id)).fetch('https://room.internal/live-score',{headers:{'X-Seat-Digest':auth}});
 return r.ok?await r.json():null;
}
export default {
 async fetch(request,env,ctx){
  try{
   const u=new URL(request.url), path=u.pathname;
   if(path==='/api/live-standings')return await standingsRoute(request,env,(id,req)=>careerLiveSnapshot(env,id,req));
   if(path==='/api/hall-of-fame')return await hallRoute(request,env,(id,request,format)=>format==='career'?careerHallScore(env,id,request):duelHallScore(env,id,request));
   if(path==='/api/career'||path.startsWith('/api/career/')){
    u.pathname=path.replace(/^\/api\/career/,'/api');
    const id=request.method==='POST'?path.match(/^\/api\/career\/rooms\/([a-f0-9]{48})\/lock$/)?.[1]:null;
    const response=await careerWorker.fetch(new Request(u,request),{...env,MATCHES:env.CAREERS});
    if(id&&response.ok){
     const update=(async()=>{
      const result=await response.clone().json();
      if(result.ready||result.month<=1)return; // Other seat has not closed the month.
      const snapshot=await careerLiveSnapshot(env,id,request);
      if(snapshot?.all?.length)await syncLiveDuel(env,id,snapshot.all);
     })().catch(()=>{}); // Never fail a committed game turn because the public board is unavailable.
     if(ctx?.waitUntil)ctx.waitUntil(update);else await update;
    }
    return response;
   }
   if(path==='/career')return Response.redirect(new URL('/career/',u),302);
   if(path.startsWith('/career/')){
    const r=await env.ASSETS.fetch(request);
    if(!r.headers.get('Content-Type')?.includes('text/html'))return r;
    const h=new Headers(r.headers);
    h.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'");
    return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});
   }
   if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);
   if(request.method==='POST'&&request.headers.get('Origin')!==u.origin)throw new Problem(403,'Open the game directly to make changes.');
   if(path==='/api/version'&&request.method==='GET')return json({service:'warehouse-tycoon-duel',beta:1});
   if(path==='/api/rooms'&&request.method==='POST'){
    const gate=env.MATCHES.get(env.MATCHES.idFromName('__create_quota'));
    const limited=await gate.fetch('https://room.internal/quota',{method:'POST'});
    if(!limited.ok)return limited;
    const id=token(), host=token(), invite=token(), seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const room=env.MATCHES.get(env.MATCHES.idFromName(id));
    const response=await room.fetch('https://room.internal/create',{method:'POST',body:JSON.stringify({host:await hash(host),invite:await hash(invite),seed})});
    if(!response.ok)return response;
    return json({id,seatToken:host,invite},201);
   }
   const match=path.match(/^\/api\/rooms\/([a-f0-9]{48})(?:\/(join|lock))?$/);
   if(!match)throw new Problem(404,'Not found.');
   const [,id,action]=match, room=env.MATCHES.get(env.MATCHES.idFromName(id));
   if(action==='join'&&request.method==='POST'){
    const input=await body(request), invite=await hash(input.invite), guest=input.seatToken;
    if(!idPattern.test(guest||''))throw new Problem(400,'Invalid seat key.');
    const joined=await room.fetch('https://room.internal/join',{method:'POST',body:JSON.stringify({invite,guest:await hash(guest)})});
    if(!joined.ok)return joined;
    return json({id,seatToken:guest,state:await joined.json()});
   }
   const auth=await hash(request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]);
   if(!auth)throw new Problem(403,'A seat link is needed.');
   if(!action&&request.method==='GET')return room.fetch('https://room.internal/view',{headers:{'X-Seat-Digest':auth}});
   if(action==='lock'&&request.method==='POST'){
    const input=await body(request);
    return room.fetch('https://room.internal/lock',{method:'POST',headers:{'X-Seat-Digest':auth},body:JSON.stringify(input)});
   }
   throw new Problem(405,'Method not allowed.');
  }catch(e){return fail(e);}
 }
};
export class MatchRoom {
 constructor(ctx){
  this.storage=ctx.storage;
  this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS pocket (key TEXT PRIMARY KEY, payload TEXT NOT NULL)');
 }
 get(key){const row=[...this.sql.exec('SELECT payload FROM pocket WHERE key = ?',key)][0];return row?JSON.parse(row.payload):null;}
 put(key,value){this.sql.exec('INSERT OR REPLACE INTO pocket(key,payload) VALUES (?, ?)',key,JSON.stringify(value));}
 async fetch(request){
  try{
   const path=new URL(request.url).pathname, now=Date.now();
   const auth=request.headers.get('X-Seat-Digest');
   const input=['/create','/join','/lock'].includes(path)?await request.json():null;
   let alarm;
   const result=this.storage.transactionSync(()=>{
    if(path==='/quota'){
     const day=Math.floor(now/86400000), entry=this.get('quota')??{};
     const count=entry.day===day?entry.count:0;
     if(count>=48)throw new Problem(429,'Today’s beta room limit has been reached.');
     this.put('quota',{day,count:count+1});return null;
    }
    const old=this.get('room');
    if(path==='/create'){
     if(old)throw new Problem(409,'Room already exists.');
     const next=roomCreate({...input,now});
     this.put('room',next);alarm=next.expires;return null;
    }
    if(!old||old.expires<=now)throw new Problem(404,'That room does not exist or has expired.');
    if(path==='/view')return roomRead(old,roomSeat(old,auth));
    if(path==='/hall-score'){
     const seat=roomSeat(old,auth),v=roomRead(old,seat),f=old.game.firms[seat];
     if(!v.joined||!v.done||v.month<=v.duration||f.bankrupt)throw new Problem(409,'Complete the Duel first.');
     return {seat,score:Math.round(f.cash*100)-Math.round((f.debt||0)*100)};
    }
    if(path==='/join'){
     const res=roomJoin(old,input.invite,input.guest);this.put('room',old);return res;
    }
    if(path==='/lock'){
     const res=roomLock(old,roomSeat(old,auth),input.month,input.plan);this.put('room',old);return res;
    }
    throw new Problem(404,'Not found.');
   });
   if(alarm)await this.storage.setAlarm(alarm);
   return json(result);
  }catch(e){return fail(e);}
 }
 async alarm(){this.sql.exec("DELETE FROM pocket WHERE key = 'room'");}
}
