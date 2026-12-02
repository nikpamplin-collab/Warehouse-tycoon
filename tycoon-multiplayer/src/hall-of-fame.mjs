const PATH='/api/hall-of-fame';
const SOLO_ORIGIN='https://nikpamplin-collab.github.io';
const UUID=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const MAX_MONEY=1e13; // integer pence
function response(data,status=200){
 return new Response(data===null?null:JSON.stringify(data),{status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff','Vary':'Origin',
  'Access-Control-Allow-Origin':SOLO_ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type'
 }});
}
async function parse(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return null;
 const reader=req.body?.getReader();if(!reader)return null;
 const d=new TextDecoder('utf-8',{fatal:true});let count=0,text='';
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;
   if((count+=value.byteLength)>1024){await reader.cancel();return null;}
   text+=d.decode(value,{stream:true});
  }return JSON.parse(text+d.decode());
 }catch{return null;}
}
const isAmount=n=>Number.isSafeInteger(n)&&Math.abs(n)<=MAX_MONEY;
const cleanName=name=>typeof name==='string'?name.normalize('NFC').trim():'';
export function validEntry(input){
 const name=cleanName(input?.name);
 return UUID.test(input?.id||'')&&input.month===360&&isAmount(input.cash)&&isAmount(input.debt)&&input.debt>=0&&
  /^\p{L}[\p{L}\p{N} ._'-]{0,31}$/u.test(name)?{id:input.id.toLowerCase(),name,score:input.cash-input.debt}:null;
}
export async function hallRoute(req,env){
 const url=new URL(req.url);
 if(url.pathname!==PATH)return null;
 if(!env.HALL)return response({error:'The board is not available.'},503);
 const origin=req.headers.get('Origin');
 if(origin&&origin!==SOLO_ORIGIN&&origin!==url.origin)return response({error:'Origin not allowed.'},403);
 if(req.method==='OPTIONS')return response(null,204);
 const room=env.HALL.get(env.HALL.idFromName('solo-career-360-v1'));
 if(req.method==='GET'){
  const id=url.searchParams.get('entry');
  if(id&&!UUID.test(id))return response({error:'Invalid entry.'},400);
  return room.fetch('https://hall.internal/rank'+(id?'?entry='+id.toLowerCase():''));
 }
 if(req.method!=='POST')return response({error:'Method not allowed.'},405);
 if(!origin)return response({error:'Open the game to enter the board.'},403);
 const entry=validEntry(await parse(req));
 if(!entry)return response({error:'Enter a valid completed career and nickname.'},400);
 return room.fetch('https://hall.internal/rank',{method:'POST',body:JSON.stringify(entry)});
}
// Only count distinct, submitted careers. Ties share a rank. The board never sends private entry IDs.
export class HallOfFame {
 constructor(ctx){
  this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS finishes (id TEXT PRIMARY KEY, name TEXT NOT NULL, score INTEGER NOT NULL, submitted INTEGER NOT NULL)');
  this.sql.exec('CREATE INDEX IF NOT EXISTS finishes_score ON finishes(score DESC, submitted, id)');
  this.sql.exec('CREATE INDEX IF NOT EXISTS finishes_submitted ON finishes(submitted)');
 }
 async fetch(req){
  const u=new URL(req.url), post=req.method==='POST';
  let id=u.searchParams.get('entry');
  if(post){
   const entry=await req.json(); id=entry.id;
   const exists=this.sql.exec('SELECT id FROM finishes WHERE id=?',id).toArray().length;
   if(!exists){
    const now=Date.now(), today=Math.floor(now/86400000)*86400000;
    const count=this.sql.exec('SELECT count(*) AS n FROM finishes WHERE submitted>=?',today).one().n;
    if(count>=250)return response({error:'The entry limit for today was reached. Try again tomorrow.'},429);
    this.sql.exec('INSERT INTO finishes (id,name,score,submitted) VALUES (?,?,?,?)',id,entry.name,entry.score,now);
   }
  }
  const own=id?this.sql.exec('SELECT score FROM finishes WHERE id=?',id).toArray()[0]:null;
  const rank=own?1+this.sql.exec('SELECT count(*) AS n FROM finishes WHERE score>?',own.score).one().n:null;
  if(post)return response({rank});
  const rows=this.sql.exec('SELECT name, score, rank() OVER (ORDER BY score DESC) AS rank FROM finishes ORDER BY score DESC, submitted, id LIMIT 25').toArray();
  return response({rows,rank});
 }
}
