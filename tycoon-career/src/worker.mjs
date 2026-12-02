import {TTL,Problem,roomCreate,roomJoin,roomLock,roomRead,roomSeat,roomAction} from './room.mjs';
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
export default {
 async fetch(request,env){
  try{
   const u=new URL(request.url), path=u.pathname;
   if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);
   if(request.method==='POST'&&request.headers.get('Origin')!==u.origin)throw new Problem(403,'Open the game directly to make changes.');
   if(path==='/api/version'&&request.method==='GET')return json({service:'warehouse-tycoon-career',prototype:1});
   if(path==='/api/rooms'&&request.method==='POST'){
    const options=await body(request);
    if(options.mode!==undefined&&!['sandbox','cash','peak','region'].includes(options.mode))throw new Problem(400,'Choose a game mode.');
    if(options.guide!==undefined&&typeof options.guide!=='boolean')throw new Problem(400,'Invalid guide option.');
    const gate=env.MATCHES.get(env.MATCHES.idFromName('__create_quota'));
    const limited=await gate.fetch('https://room.internal/quota',{method:'POST'});
    if(!limited.ok)return limited;
    const id=token(), host=token(), invite=token(), seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const room=env.MATCHES.get(env.MATCHES.idFromName(id));
    const response=await room.fetch('https://room.internal/create',{method:'POST',body:JSON.stringify({host:await hash(host),invite:await hash(invite),seed,options})});
    if(!response.ok)return response;
    return json({id,seatToken:host,invite},201);
   }
   const match=path.match(/^\/api\/rooms\/([a-f0-9]{48})(?:\/(join|lock|action))?$/);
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
   if((action==='lock'||action==='action')&&request.method==='POST'){
    const input=await body(request);
    return room.fetch('https://room.internal/'+action,{method:'POST',headers:{'X-Seat-Digest':auth},body:JSON.stringify(input)});
   }
   throw new Problem(405,'Method not allowed.');
  }catch(e){return fail(e);}
 }
};
export class CareerRoom {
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
   const input=['/create','/join','/lock','/action'].includes(path)?await request.json():null;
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
    function retain(){
     if(old.expires < now+TTL-86400000){old.expires=now+TTL;alarm=old.expires;}
    }
    if(path==='/view'){
     const seat=roomSeat(old,auth);retain();if(alarm)this.put('room',old);
     return roomRead(old,seat);
    }
    if(path==='/live-score'){
     const seat=roomSeat(old,auth);
     if(!old.guest||old.game.meta[seat]?.challenge)throw new Problem(409,'Join a Free Play Duel first.');
     const all=old.game.liveSnapshots??[];
     const mine=all.find(row=>row.seat===seat)??{seat,month:0,cash:0,debt:0,finished:old.game.month>360||old.game.companies[seat].bankrupt};
     return {...mine,all};
    }
    if(path==='/hall-score'){
     const seat=roomSeat(old,auth),r=old.game.meta[seat]?.careerResult;
     if(!r?.id)throw new Problem(409,'Finish year 30 first.');
     return {id:r.id,score:r.score};
    }
    if(path==='/join'){
     const res=roomJoin(old,input.invite,input.guest);this.put('room',old);return res;
    }
    if(path==='/action'){
     const res=roomAction(old,roomSeat(old,auth),input);this.put('room',old);return res;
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
 async alarm(){
  const expiry=this.storage.transactionSync(()=>{
   const state=this.get('room');
   if(!state||state.expires<=Date.now()){this.sql.exec("DELETE FROM pocket WHERE key = 'room'");return null;}
   return state.expires;
  });
  if(expiry)await this.storage.setAlarm(expiry);
 }
}
