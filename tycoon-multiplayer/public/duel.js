const stateKey='warehouse-tycoon-duel-seat-v1';
const app=document.querySelector('#app'), errorBox=document.querySelector('#error'), banner=document.querySelector('#banner');
const fmt=new Intl.NumberFormat('en-GB',{maximumFractionDigits:0}), gbp=n=>'£'+fmt.format(n);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const high=/^[a-f0-9]{48}$/;
const newToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
let seat=null,data=null,draft=null,draftMonth=null,locked=false,started=false;
const hallToggle=document.querySelector("#hall-toggle"),hallBoard=document.querySelector("#hall-board");
let hallRank=null;
function save(x){
 seat=x;
 try{if(x)localStorage.setItem(stateKey,JSON.stringify(x));else localStorage.removeItem(stateKey);}
 catch{banner.textContent='Browser storage is unavailable. Copy your seat recovery link somewhere private before closing.';}
}
try{seat=JSON.parse(localStorage.getItem(stateKey));}catch{}
if(!high.test(seat?.id||'')||!high.test(seat?.seatToken||''))seat=null;
async function api(path,{payload,auth=true}={}){
 const init={headers:{'Accept':'application/json'}};
 if(auth&&seat)init.headers.Authorization='Bearer '+seat.seatToken;
 if(payload!==undefined){init.method='POST';init.headers['Content-Type']='application/json';init.body=JSON.stringify(payload);}
 const res=await fetch('/api'+path,init);
 const out=await res.json();
 if(!res.ok)throw Error(out.error||'Could not reach the game.');
 return out;
}
const roomPath=()=>'/rooms/'+seat.id;
const link=(key,value)=>new URL('/classic/#'+new URLSearchParams({room:seat.id,[key]:value}),location.origin).href;
async function copy(value){
 if(navigator.clipboard&&isSecureContext){try{await navigator.clipboard.writeText(value);banner.textContent='Link copied.';return;}catch{}}
 const el=document.createElement('input');el.value=value;el.readOnly=true;el.setAttribute('aria-label','Link to copy');banner.replaceChildren(el);el.select();
}
function model(x){
 if(data&&data.seat===x.seat&&data.revision>x.revision)return;
 if(!data||data.revision!==x.revision||data.seat!==x.seat){
  data=x;
  if(draftMonth!==data.month||!draft){draftMonth=data.month;draft={roster:[...data.me.roster],trucks:data.me.trucks,racks:0,bids:{},rates:{}};}
  if(data.myPlan)draft={...structuredClone(data.myPlan),rates:{}};
  render();
 }
}
function render(){
 if(!seat){
  app.innerHTML='<h1>Compete for the work</h1><p>Create a private match and send the invite link to one workmate. Run separate warehouses, quote for the same jobs and settle a month when both players are ready.</p><button class="primary" data-action="create">Create match</button>';
  return;
 }
 if(!data){app.innerHTML='<h1>Opening match…</h1><button data-action="refresh">Retry</button>';return;}
 const {me,rival,done}=data;
 const invite=(!data.joined&&seat.invite)?'<article><h2>Invite a workmate</h2><button class="primary" data-action="invite">Copy invite link</button><p>Only one person can use it. You can leave and come back.</p></article>':'';
 const badge='<span class="tag">MONTH '+Math.min(data.month,data.duration)+' OF '+data.duration+'</span>';
 const heading=badge+'<h1>'+esc(me.name)+'</h1><p>'+ (data.joined?'Playing '+esc(rival.name):'Waiting for the other player')+'</p>';
 const back='<details><summary>Match links</summary><button data-action="recover">Copy my seat recovery link</button><p>Keep this link private. It grants access to your seat.</p></details>';
 const stat=(label,v)=>'<div class="stat"><span>'+label+'</span><b>'+v+'</b></div>';
 const kpi='<article class="tiles">'+stat('Cash',gbp(me.cash))+stat('Storage spaces',fmt.format(me.capacity))+stat('Next month pallet moves',fmt.format(me.availableMoves))+stat('Booked pallet moves',fmt.format(me.forecast))+'</article>';
 const results=data.result.length?'<article><h2>Last month</h2>'+(me.last?'<div class="tiles">'+stat('Profit',gbp(me.last.profit))+stat('Missed moves',fmt.format(me.last.missed))+'</div>':'')+'<details><summary>Tender awards</summary><ul>'+data.result.map(t=>'<li>'+esc(t.title)+': '+esc(t.winner||'No award')+'</li>').join('')+'</ul></details></article>':'';
 if(done){
  const order=[...data.score].sort((a,b)=>Number(a.bankrupt)-Number(b.bankrupt)||b.cash-a.cash);
  const tied=order[0].bankrupt===order[1].bankrupt&&order[0].cash===order[1].cash;
  const entry=data.month>data.duration&&!me.bankrupt&&!data.score[data.seat]?.bankrupt?'<article><h2>Hall of Fame</h2><p>Enter your net cash score under a nickname. Only your nickname, mode and score are shown.</p><label for="hall-nickname">Nickname<input id="hall-nickname" maxlength="32" autocomplete="off"></label><button data-action="hall-submit">Enter Hall of Fame</button><p id="hall-status" role="status"></p></article>':'';
  app.innerHTML=heading+kpi+'<article><h2>'+(tied?'Draw':esc(order[0].name)+' wins')+'</h2><p>The solvent company with the most cash wins.</p>'+order.map(x=>'<p>'+esc(x.name)+': '+gbp(x.cash)+(x.bankrupt?' · Bankrupt':'')+'</p>').join('')+'</article>'+entry+results+back+'<button data-action="leave">Start another match</button>';
  return;
 }
 const field=(label,key,value,min,max,step=1)=>'<label>'+label+'<input data-key="'+key+'" type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(value??'')+'"'+(data.ready?' disabled':'')+'></label>';
 const ops='<article><h2>Next month’s crew and forklifts</h2><div class="tiles four">'+['Days','Lates','Nights'].map((n,i)=>field(n,'staff:'+i,draft.roster[i],0,40)).join('')+field('Forklifts','trucks',draft.trucks,0,60)+'</div><p>One-month lead time. Trucks cost £650 each per month.</p>'+field('Buy racks · £15,000 each','racks',draft.racks,0,9-me.racks)+'</article>';
 const tiles=data.tenders.map((t,i)=>{
  const bid=draft.bids[t.id], prices=bid??draft.rates[t.id], disabled=t.fit?'':' disabled';
  return '<article><span class="tag">'+(t.spot?'SPOT HIRE':t.term+' MONTHS')+' · STARTS MONTH '+t.start+'</span><h2>'+esc(t.title)+'</h2><p>'+fmt.format(t.spaces)+' pallet spaces · '+fmt.format(t.moves)+' moves / month</p>'+
   (t.fit?'<label><input type="checkbox" data-tender="'+i+'"'+(bid?' checked':'')+(data.ready?disabled+' disabled':disabled)+'> Bid for this job</label><div class="tiles">'+field('£ per pallet / month','price:'+i+':storage',prices?.storage??t.storage,0,1000,.01)+field('£ per move','price:'+i+':handling',prices?.handling??t.handling,0,1000,.01)+'</div>':'<p>Not enough installed storage.</p>')+'</article>';
 }).join('');
 const controls='<div class="sticky"><span>'+(!data.joined?'Waiting for a workmate.':data.ready?'Plan locked. Waiting for the other player.':data.rivalReady?'Other player is ready.':'Bids stay sealed until both lock in.')+'</span><button class="primary" data-action="lock"'+(!data.joined||data.ready?' disabled':'')+'>Lock month</button></div>';
 app.innerHTML=heading+invite+kpi+ops+'<h2>Shared tenders</h2><div class="grid">'+tiles+'</div>'+controls+results+back;
}
async function refresh(){if(!seat)return;model(await api(roomPath()));}
function currentHash(){return new URLSearchParams(location.hash.slice(1));}
function stripHash(){if(location.hash)history.replaceState(null,'',location.pathname+location.search);}
async function boot(){
 const h=currentHash(),id=h.get('room'),invite=h.get('invite'),recovery=h.get('seat');
 if(high.test(id||'')&&high.test(recovery||'')){
  const response=await fetch('/api/rooms/'+id,{headers:{Authorization:'Bearer '+recovery}});
  if(!response.ok)throw Error('That recovery link is not valid.');
  const loaded=await response.json();save({id,seatToken:recovery});stripHash();model(loaded);return;
 }
 if(high.test(id||'')&&high.test(invite||'')){
  if(seat?.id===id){try{await refresh();stripHash();return;}catch{}}
  const k='warehouse-tycoon-duel-pending-'+id;
  let guest=newToken();try{guest=localStorage.getItem(k)||guest;localStorage.setItem(k,guest);}catch{}
  const joined=await api('/rooms/'+id+'/join',{auth:false,payload:{invite,seatToken:guest}});
  save({id,seatToken:joined.seatToken});stripHash();model(joined.state);
  try{localStorage.removeItem(k);}catch{}
  return;
 }
 if(seat)await refresh();else render();
}
app.addEventListener('input',e=>{
 if(!draft||data?.ready)return;
 const x=e.target,key=x.dataset.key;
 if(x.dataset.tender!==undefined){const t=data.tenders[Number(x.dataset.tender)];if(x.checked){
   const i=x.dataset.tender;draft.bids[t.id]={storage:Number(app.querySelector('[data-key="price:'+i+':storage"]').value),handling:Number(app.querySelector('[data-key="price:'+i+':handling"]').value)};
  }else delete draft.bids[t.id];
 }else if(key){
  const [k,i,v]=key.split(':'),n=x.value===''?null:Number(x.value);
  if(k==='staff')draft.roster[Number(i)]=n;
  else if(k==='price'){const t=data.tenders[Number(i)];const prices=draft.rates[t.id]??={storage:t.storage,handling:t.handling};prices[v]=n;if(draft.bids[t.id])draft.bids[t.id][v]=n;}
  else draft[k]=n;
 }
});
app.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-action]');if(!btn||locked)return;
 locked=true;btn.disabled=true;errorBox.textContent='';
 try{
  switch(btn.dataset.action){
   case 'create':{const x=await api('/rooms',{auth:false,payload:{}});save(x);await refresh();break;}
   case 'invite':await copy(link('invite',seat.invite));break;
   case 'recover':await copy(link('seat',seat.seatToken));break;
   case 'refresh':if(!started)await boot();else await refresh();break;
   case 'hall-submit':{
    const name=document.querySelector('#hall-nickname').value.trim(), status=document.querySelector('#hall-status');
    if(!/^\p{L}[\p{L}\p{N} ._'-]{0,31}$/u.test(name))throw Error('Enter a nickname starting with a letter.');
    const x=await api('/hall-of-fame',{payload:{mode:'duel',room:seat.id,name}});
    hallRank=x.rank;status.textContent='Your overall place: #'+x.rank+'.';hallBoard.hidden=false;hallToggle.setAttribute('aria-expanded','true');await drawHall('duel');break;
   }
   case 'leave':hallRank=null;save(null);data=null;draft=null;draftMonth=null;render();break;
   case 'lock':{
    if([...app.querySelectorAll('input[type=number]')].some(x=>!x.disabled&&!x.validity.valid))throw Error('Check the figures you entered.');
    const {rates,...plan}=draft;model(await api(roomPath()+'/lock',{payload:{month:data.month,plan}}));break;
   }
  }
 }catch(e){errorBox.textContent=e.message;}
 finally{locked=false;if(btn.isConnected)btn.disabled=false;}
});
async function drawHall(mode='duel'){
 hallBoard.innerHTML='<h2>Hall of Fame</h2><label for="hall-mode">Show scores</label><select id="hall-mode"><option value="">All modes</option><option value="duel">Duel</option><option value="free-play">Free Play</option></select><div id="hall-results">Loading scores…</div>';
 hallBoard.querySelector('select').value=mode;
 const results=hallBoard.querySelector('#hall-results');
 try{
  const {rows}=await api('/hall-of-fame?formats=full&mode='+encodeURIComponent(mode),{auth:false});
  if(!results.isConnected)return;
  const money=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
  results.innerHTML=(hallRank?'<p>Your overall place: #'+hallRank+'.</p>':'')+(rows.length?'<ol class="hall-list">'+rows.map(x=>'<li value="'+x.rank+'"><b>'+esc(x.name)+'</b> · '+(x.mode==='duel-career'?'Duel':x.mode==='duel'?'Classic Duel':'Free Play')+' · '+money.format(x.score/100)+'</li>').join('')+'</ol>':'<p>No scores yet.</p>');
 }catch{if(results.isConnected)results.textContent='Leaderboard unavailable. Try again when online.';}
}
hallToggle?.addEventListener('click',()=>{hallBoard.hidden=!hallBoard.hidden;hallToggle.setAttribute('aria-expanded',String(!hallBoard.hidden));if(!hallBoard.hidden)drawHall();});
hallBoard?.addEventListener('change',e=>{if(e.target.id==='hall-mode')drawHall(e.target.value);});
render();
boot().then(()=>{started=true;}).catch(e=>{errorBox.textContent=e.message;app.innerHTML='<button data-action="refresh">Retry</button>';});
setInterval(()=>{if(seat&&!locked&&!document.hidden&&!data?.done)refresh().catch(()=>{});},6500);
