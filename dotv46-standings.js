/* Completed turns, opt-in only. Independent of the year-30 final result. */
const D46Live={request:0,mode:'free-play',pending:[],joining:new Set(),flushing:false,flushAgain:false,booted:false};
let d46StandingsDuel=()=>null; // Duel client supplies its private seat, never the result.
const d46FinalHallOpen=d45HallOpen;
d45HallOpen=function(source){
 d46FinalHallOpen(source);
 const h=document.getElementById('d27-dialog-title');
 if(h)h.insertAdjacentHTML('afterend',d46StandingsTabs('final'));
};
function d46StandingsTabs(active){
 const button=(label,onClick,which)=>'<button class="d27-button '+(active===which?'':'quiet')+'" type="button" aria-pressed="'+(active===which)+'" onclick="'+onClick+'">'+label+'</button>';
 return '<nav class="d46-live-tabs" aria-label="Hall of Fame boards">'+button('Final scores','d45HallOpen(D27.modalFocus||this)','final')+button('Live standings','d46StandingsOpen(D27.modalFocus||this)','live')+'</nav>';
}
function d46StandingsSecret(){
 const bytes=new Uint8Array(32);
 if(!globalThis.crypto?.getRandomValues)return null;
 return [...crypto.getRandomValues(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function d46StandingsContext(){
 const duel=d46StandingsDuel();
 const mode=duel?'duel-career':'free-play';
 const finished=!!(state.challenge||state.finished||state.careerResult||state.player.bankrupt||state.month>360);
 return {duel,mode,finished,game:state};
}
function d46StandingsEndpoint(duel){
 return duel?new URL('/api/live-standings',location.origin):new URL('/api/live-standings',D45Hall.endpoint);
}
async function d46StandingsFetch(ctx,action,body={},keepalive=false){
 const url=d46StandingsEndpoint(ctx.duel);
 const options={cache:'no-store',signal:AbortSignal.timeout(8000)};
 if(action==='list')url.searchParams.set('mode',body.mode);
 else {
  const headers={'Content-Type':'application/json'};
  if(ctx.duel)headers.Authorization='Bearer '+ctx.duel.token;
  const credentials=ctx.duel?{room:ctx.duel.room}:{secret:body.secret||ctx.game?.standingsLive?.secret};
  Object.assign(options,{method:'POST',keepalive,headers,body:JSON.stringify({action,mode:ctx.mode,...credentials,
   ...(body.nickname?{nickname:body.nickname}:{}),
   ...(body.snapshot||{})})});
 }
 const r=await fetch(url,options);
 const data=await r.json();
 if(!r.ok)throw Error(data.error||'Live standings are unavailable.');
 return data;
}
function d46StandingsSnapshot(g,m){
 if(!Number.isSafeInteger(m)||m<1)return {month:0};
 const finished=!!(g.challenge||g.finished||g.player.bankrupt||g.careerResult||m>=360);
 if(finished)return {month:Math.min(m,360),finished:true};
 const cash=Math.round(g.player.cash*100),debt=Math.round(d43Debt(g.player).balance*100);
 return !Number.isSafeInteger(cash)||!Number.isSafeInteger(debt)?{month:0}:{month:m,cash,debt};
}
function d46StandingsPending(){
 try{
  const list=JSON.parse(localStorage.getItem('warehouse-tycoon-live-removals')||'[]');
  return Array.isArray(list)?list.filter(x=>/^[a-f0-9]{64}$/.test(x)):[]; 
 }catch{return [];}
}
function d46StandingsKeepPending(list){
 D46Live.pending=[...new Set(list)].slice(-20);
 try{localStorage.setItem('warehouse-tycoon-live-removals',JSON.stringify(D46Live.pending));}catch{}
}
async function d46StandingsFlush(){
 if(D46Live.flushing){D46Live.flushAgain=true;return;}
 D46Live.flushing=true;
 try{
  for(const secret of [...new Set([...d46StandingsPending(),...D46Live.pending])]){
   if(D46Live.joining.has(secret))continue; // Join must settle before its reset cleanup.
   try{
    await d46StandingsFetch({mode:'free-play'},'leave',{secret},true);
    d46StandingsKeepPending([...d46StandingsPending(),...D46Live.pending].filter(x=>x!==secret));
   }catch{/* Retain a removal until online again. */}
  }
 }finally{
  D46Live.flushing=false;
  if(D46Live.flushAgain){D46Live.flushAgain=false;void d46StandingsFlush();}
 }
}
function d46StandingsReset(g){
 const pref=g?.standingsLive;
 if(pref?.secret&&(pref.optedIn||pref.joinPending||D46Live.joining.has(pref.secret))){
  d46StandingsKeepPending([...d46StandingsPending(),...D46Live.pending,pref.secret]);
  void d46StandingsFlush();
 }
}
function d46StandingsTick(g){
 const pref=g.standingsLive,snapshot=g.standingsLiveSnapshot;
 if(!pref?.optedIn||!snapshot||g.challenge)return;
 void d46StandingsFetch({mode:'free-play',game:g},'tick',{snapshot},true).catch(()=>{});
}
function d46StandingsTurn(g,m){
 if(g.challenge||d46StandingsDuel())return;
 g.standingsLiveSnapshot=d46StandingsSnapshot(g,m);
 d46StandingsTick(g);
}
function d46StandingsBoot(){
 if(D46Live.booted)return;
 D46Live.booted=true;
 const resume=()=>{if(!d46StandingsDuel()){
  void d46StandingsFlush();
  const game=state,pref=game.standingsLive;
  if(pref?.joinPending&&!D46Live.joining.has(pref.secret)){
   // An uncertain network outcome must not strand a public entry without controls.
   void d46StandingsFetch({mode:'free-play',game},'status').then(({entry})=>{
    if(state!==game||game.standingsLive!==pref)return;
    game.standingsLive={secret:pref.secret,optedIn:!!entry,nickname:entry?.name};save();d46StandingsTick(game);
   }).catch(()=>{});
  }else d46StandingsTick(game);
 }};
 window.addEventListener('online',resume);
 resume();
}
function d46StandingsOpen(source){
 const ctx=d46StandingsContext();
 D46Live.mode=ctx.mode;
 const select='<label for="d46-live-mode">Show standings</label><select id="d46-live-mode" onchange="d46StandingsLoad()"><option value="free-play"'+(ctx.mode==='free-play'?' selected':'')+'>Free Play</option><option value="duel-career"'+(ctx.mode==='duel-career'?' selected':'')+'>Full Duel</option></select>';
 const intro='<p>Players who opt in are ranked by cash after loans and mortgages, at their last completed turn. A Duel month only counts once it closes for both players.</p><p class="muted">Free Play results are reported by players’ devices; Full Duel results are verified online. Final scores are separate.</p>';
 d27Modal('Hall of Fame: live standings',d46StandingsTabs('live')+intro+select+
  '<div id="d46-live-board" class="d46-live-board" aria-live="polite">Loading standings…</div>'+
  '<section class="d46-live-own" aria-label="Your entry"><div id="d46-live-controls"></div><p id="d46-live-status" role="status"></p></section>',source);
 void d46StandingsLoad();
 void d46StandingsControls(ctx);
}
async function d46StandingsLoad(){
 const board=document.getElementById('d46-live-board'),select=document.getElementById('d46-live-mode');
 if(!board||!select)return;
 const request=++D46Live.request,mode=select.value,ctx=d46StandingsContext();
 D46Live.mode=mode;board.textContent='Loading standings…';
 try{
  const data=await d46StandingsFetch(ctx,'list',{mode});
  if(!board.isConnected||request!==D46Live.request)return;
  const rows=(data.rows||[]).filter(x=>typeof x.name==='string'&&[x.rank,x.score,x.year,x.monthInYear].every(Number.isSafeInteger));
  board.innerHTML=rows.length?'<table class="d27-table"><thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Last month closed</th><th scope="col">Net cash</th></tr></thead><tbody>'+
   rows.map(x=>'<tr><td>'+x.rank+'</td><th scope="row">'+esc(x.name)+'</th><td>Year '+x.year+' · Month '+x.monthInYear+'</td><td>'+d45HallMoney(x.score)+'</td></tr>').join('')+'</tbody></table>':'<p>No active players on this board yet.</p>';
 }catch{
  if(board.isConnected&&request===D46Live.request)board.textContent='Standings unavailable. Try again when online.';
 }
}
async function d46StandingsControls(ctx){
 const el=document.getElementById('d46-live-controls'),status=document.getElementById('d46-live-status');
 if(!el||!status)return;
 const local=ctx.game.standingsLive;
 let entry=null,unavailable=false;
 if(ctx.duel||local?.secret){
  try{entry=(await d46StandingsFetch(ctx,'status')).entry;}
  catch{unavailable=true;if(!ctx.duel&&local?.optedIn)entry={name:local.nickname,month:null};}
 }
 if(!el.isConnected)return;
 if(entry){
  el.innerHTML='<p>You are sharing progress as <strong>'+esc(entry.name)+'</strong>.'+
   (entry.month===0?' Your position appears after your first completed month.':'')+'</p>'+
   d27Button('Stop sharing','d46StandingsChange(this,\'leave\')',false,'quiet');
  return;
 }
 if(ctx.finished){
  el.textContent=ctx.game.challenge?'Scenarios are not ranked.':'This career has ended. Use Final scores for your year-30 result.';
  return;
 }
 el.innerHTML='<label for="d46-live-alias">Choose a public nickname</label><input id="d46-live-alias" maxlength="32" autocomplete="off" placeholder="e.g. NightShiftOps">'+
  '<p>Only your nickname, game mode, last completed month and net cash will appear on the public board. You can stop sharing at any time.</p>'+
  d27Button('Publish my progress','d46StandingsChange(this,\'join\')',false,'');
 if(unavailable)status.textContent='Could not check your entry. You can try again when online.';
}
async function d46StandingsChange(button,action){
 const ctx=d46StandingsContext(),status=document.getElementById('d46-live-status');
 if(!status)return;
 if(action==='join'&&ctx.finished){status.textContent='This career is no longer in progress.';return;}
 const alias=document.getElementById('d46-live-alias')?.value.normalize('NFC').trim();
 if(action==='join'&&!/^\p{L}[\p{L}\p{N} ._'-]{0,31}$/u.test(alias||'')){
  status.textContent='Use a nickname that starts with a letter (up to 32 characters).';return;
 }
 const pref=ctx.game.standingsLive;
 let secret=pref?.secret;
 if(!ctx.duel&&action==='join'){
  if(!secret)secret=d46StandingsSecret();
  if(!secret){status.textContent='Could not create a private save key in this browser.';return;}
  ctx.game.standingsLive={...pref,secret,joinPending:true};
  save();
  let durable=false;
  try{
   const raw=localStorage.getItem(key),saved=JSON.parse(typeof wtSaveDecode==='function'?wtSaveDecode(raw):raw);
   durable=saved?.standingsLive?.secret===secret&&saved.standingsLive.joinPending===true;
  }catch{}
  if(!durable){
   ctx.game.standingsLive=pref;
   status.textContent='Enable browser storage before sharing. Your private stop-sharing key could not be saved.';
   return;
  }
  D46Live.joining.add(secret);
 }
 if(!ctx.duel&&!secret)return;
 const snapshot=action==='join'&&!ctx.duel?ctx.game.standingsLiveSnapshot||{month:0}:undefined;
 button.disabled=true;
 status.textContent=action==='join'?'Publishing your entry…':'Removing your entry…';
 try{
  await d46StandingsFetch(ctx,action,{secret,nickname:alias,snapshot});
  if(!ctx.duel&&ctx.game===state){
   ctx.game.standingsLive={secret,optedIn:action==='join',nickname:action==='join'?alias:undefined};
   save();
  }
  if(!status.isConnected||ctx.game!==state)return;
  status.textContent=action==='join'?'Progress sharing is on.':'You are no longer on the live board.';
  await Promise.all([d46StandingsLoad(),d46StandingsControls(ctx)]);
 }catch(e){
  if(status.isConnected)status.textContent=e.message||'Could not update your entry. Try again when online.';
 }finally{
  if(!ctx.duel&&action==='join'){
   D46Live.joining.delete(secret);
   if(ctx.game!==state){
    d46StandingsKeepPending([...d46StandingsPending(),...D46Live.pending,secret]);
    void d46StandingsFlush();
   }
  }
  button.disabled=false;
 }
}
