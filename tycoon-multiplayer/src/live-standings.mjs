/* Opt-in progress board. Final scores stay on their existing independent board. */
const PATH='/api/live-standings';
const SOLO_ORIGIN='https://nikpamplin-collab.github.io';
const MODES=['free-play','duel-career'];
const MAX_MONEY=1e13;
const DAY=86400000;
const MAX_VISIBLE_AGE=30*DAY;
const MAX_RETAINED_AGE=180*DAY;
const ROOM=/^[a-f0-9]{48}$/;
const SECRET=/^[a-f0-9]{64}$/;

const validMode=x=>MODES.includes(x);
const money=x=>Number.isSafeInteger(x)&&Math.abs(x)<=MAX_MONEY;
const nickname=x=>typeof x==='string'&&/^\p{L}[\p{L}\p{N} ._'-]{0,31}$/u.test(x.normalize('NFC').trim())?x.normalize('NFC').trim():null;

function response(value,status=200){
 return new Response(value===null?null:JSON.stringify(value),{status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Vary':'Origin','Access-Control-Allow-Origin':SOLO_ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type'
 }});
}

async function parse(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return null;
 const reader=req.body?.getReader();
 if(!reader)return null;
 try{
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let n=0,text='';
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if((n+=value.byteLength)>1024){await reader.cancel();return null;}
   text+=decoder.decode(value,{stream:true});
  }
  const result=JSON.parse(text+decoder.decode());
  return result&&typeof result==='object'&&!Array.isArray(result)?result:null;
 }catch{return null;}
}

async function digest(value){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
const soloKey=token=>digest('live-solo-v1:'+token);
const duelKey=(room,seat)=>digest('live-duel-v1:'+room+':'+seat);

function hall(env){
 return env.HALL?.get(env.HALL.idFromName('solo-career-360-v1'));
}
const internal=(object,cmd)=>object.fetch('https://hall.internal/live',{method:'POST',body:JSON.stringify(cmd)});

function snapshot(input){
 if(!input||!Number.isSafeInteger(input.month)||input.month<0||input.month>360)return null;
 if(input.finished===true||input.month===360)return {month:input.month,finished:true};
 if(input.month===0)return {month:0,score:null,finished:false};
 if(!money(input.cash)||!money(input.debt)||input.debt<0)return null;
 return {month:input.month,score:input.cash-input.debt,finished:false};
}

/**
 * authorizeDuel(room, request) must verify the private seat token and return
 * {seat,month,cash,debt,finished} from the last completed round, never open-turn cash.
 */
export async function standingsRoute(req,env,authorizeDuel){
 const url=new URL(req.url);
 if(url.pathname!==PATH)return null;
 const object=hall(env);
 if(!object)return response({error:'Live standings are unavailable.'},503);
 const origin=req.headers.get('Origin');
 if(origin&&origin!==SOLO_ORIGIN&&origin!==url.origin)return response({error:'Origin not allowed.'},403);
 if(req.method==='OPTIONS')return response(null,204);
 if(req.method==='GET'){
  const mode=url.searchParams.get('mode')||'free-play';
  if(!validMode(mode))return response({error:'Choose a game mode.'},400);
  return object.fetch('https://hall.internal/live?mode='+mode);
 }
 if(req.method!=='POST')return response({error:'Method not allowed.'},405);
 if(!origin)return response({error:'Open the game to manage your entry.'},403);
 const input=await parse(req);
 const {action,mode}=input||{};
 if(!validMode(mode)||!['status','join','tick','leave'].includes(action))return response({error:'Invalid standings request.'},400);
 const name=action==='join'?nickname(input.nickname):null;
 if(action==='join'&&!name)return response({error:'Enter a nickname starting with a letter (up to 32 characters).'},400);
 let key,snap;
 if(mode==='free-play'){
  if(!SECRET.test(input.secret||''))return response({error:'Invalid save key.'},400);
  key=await soloKey(input.secret);
  if(action==='join'||action==='tick'){
   snap=snapshot(input);
   if(!snap)return response({error:'Invalid turn result.'},400);
  }
 }else{
  if(origin!==url.origin||!ROOM.test(input.room||''))return response({error:'Open the match to manage its entry.'},403);
  const trusted=await authorizeDuel?.(input.room,req);
  if(!trusted||![0,1].includes(trusted.seat))return response({error:'A private seat link is needed.'},403);
  key=await duelKey(input.room,trusted.seat);
  if(action==='join'||action==='tick'){
   snap=snapshot(trusted);
   if(!snap)return response({error:'No completed turn is available yet.'},409);
  }
 }
 if(action==='join'&&snap?.finished)return response({error:'This career has finished. Use Final scores instead.'},409);
 return internal(object,{mode,key,action,name,...snap});
}

/** Trusted room finalisation hook. Never creates a public entry or stores raw auth/room IDs. */
export async function syncLiveDuel(env,room,rows){
 const object=hall(env);
 if(!object||!ROOM.test(room||'')||!Array.isArray(rows))return;
 await Promise.all(rows.slice(0,2).map(async row=>{
  const snap=snapshot(row);
  if(!snap||![0,1].includes(row.seat))return;
  const key=await duelKey(room,row.seat);
  const r=await internal(object,{mode:'duel-career',key,action:'tick',...snap});
  // Non-subscribers are a successful no-op.
  if(!r.ok)throw Error('Could not update live duel standings.');
 }));
}

function init(sql){
 sql.exec('CREATE TABLE IF NOT EXISTS live_entries (key TEXT PRIMARY KEY, mode TEXT NOT NULL, name TEXT NOT NULL, month INTEGER NOT NULL, score INTEGER, touched INTEGER NOT NULL)');
 sql.exec('CREATE INDEX IF NOT EXISTS live_entries_board ON live_entries(mode,score DESC,touched,key)');
 sql.exec('CREATE INDEX IF NOT EXISTS live_entries_touched ON live_entries(touched)');
 sql.exec('CREATE TABLE IF NOT EXISTS live_daily (day INTEGER PRIMARY KEY, entries INTEGER NOT NULL)');
}
function own(sql,key,mode){
 return sql.exec('SELECT name,month,score,touched FROM live_entries WHERE key=? AND mode=?',key,mode).toArray()[0]||null;
}
function publicEntry(row,mode){
 if(!row)return null;
 const {name,month,score}=row;
 return {name,mode,month,score,year:month>0?Math.ceil(month/12):null,monthInYear:month>0?(month-1)%12+1:null};
}
export async function liveStore(req,sql,now=Date.now()){
 init(sql);
 if(req.method==='GET'){
  const mode=new URL(req.url).searchParams.get('mode');
  if(!validMode(mode))return response({error:'Invalid game mode.'},400);
  const rows=sql.exec('SELECT name,month,score,RANK() OVER (ORDER BY score DESC) AS rank FROM live_entries WHERE mode=? AND month>0 AND score IS NOT NULL AND touched>=? ORDER BY score DESC, touched, key LIMIT 25',mode,now-MAX_VISIBLE_AGE).toArray();
  return response({mode,rows:rows.map(row=>({...publicEntry(row,mode),rank:row.rank}))});
 }
 if(req.method!=='POST')return response({error:'Method not allowed.'},405);
 const {mode,key,action,name,month,score,finished}=await req.json();
 const existing=own(sql,key,mode);
 if(action==='status')return response({entry:publicEntry(existing,mode)});
 if(action==='leave'||action==='tick'&&finished){
  sql.exec('DELETE FROM live_entries WHERE key=? AND mode=?',key,mode);
  return response({entry:null});
 }
 if(action==='tick'){
  if(existing&&month>existing.month)sql.exec('UPDATE live_entries SET month=?,score=?,touched=? WHERE key=? AND mode=?',month,score,now,key,mode);
  return response({entry:publicEntry(own(sql,key,mode),mode)});
 }
 if(action==='join'){
  if(existing){
   if(month>existing.month)sql.exec('UPDATE live_entries SET name=?,month=?,score=?,touched=? WHERE key=? AND mode=?',name,month,score,now,key,mode);
   else sql.exec('UPDATE live_entries SET name=? WHERE key=? AND mode=?',name,key,mode);
  }else{
   const day=Math.floor(now/DAY);
   sql.exec('DELETE FROM live_daily WHERE day<?',day);
   sql.exec('DELETE FROM live_entries WHERE touched<?',now-MAX_RETAINED_AGE);
   const used=sql.exec('SELECT entries FROM live_daily WHERE day=?',day).toArray()[0]?.entries||0;
   if(used>=250)return response({error:'Today’s entry limit was reached. Try again tomorrow.'},429);
   sql.exec('INSERT INTO live_entries (key,mode,name,month,score,touched) VALUES (?,?,?,?,?,?)',key,mode,name,month,score,now);
   sql.exec('INSERT INTO live_daily(day,entries) VALUES (?,?) ON CONFLICT(day) DO UPDATE SET entries=excluded.entries',day,used+1);
  }
  return response({entry:publicEntry(own(sql,key,mode),mode)});
 }
 return response({error:'Invalid standings request.'},400);
}
