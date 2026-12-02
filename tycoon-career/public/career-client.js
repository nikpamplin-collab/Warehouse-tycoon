/* Current Free Play views. All mutation buttons send explicit actions to the room. */
const CAREER_ROOT=new URL('.',document.currentScript.src).pathname;
const CAREER_API=CAREER_ROOT==='/'?'/api':'/api'+CAREER_ROOT.slice(0,-1);
const CAREER_SEAT='warehouse-tycoon-career-seat-v1';
const car=(id)=>document.getElementById('career-'+id);
const validSeat=(s)=>/^[a-f0-9]{48}$/.test(s??'');
const storageRead=(k)=>{try{return localStorage.getItem(k);}catch{return null;}};
const storageSet=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
let matches=null, inFlight=false, careerSeat=null;
try{careerSeat=JSON.parse(storageRead(CAREER_SEAT));}catch{}
if(!validSeat(careerSeat?.id)||!validSeat(careerSeat?.seatToken))careerSeat=null;
function remember(value){careerSeat=value;storageSet(CAREER_SEAT,JSON.stringify(value));}
const message=(s)=>{(matches?car('status'):car('error')).textContent=s;};
function careerBase(){return '/rooms/'+careerSeat.id;}
async function careerFetch(path,body,token=careerSeat?.seatToken){
 const headers={Accept:'application/json'};if(token)headers.Authorization='Bearer '+token;
 const options={headers,cache:'no-store'};
 if(body!==undefined){options.method='POST';headers['Content-Type']='application/json';options.body=JSON.stringify(body);}
 const r=await fetch(CAREER_API+path,options);
 const out=await r.json();
 if(!r.ok){const e=Error(out.error||'Could not reach this match.');e.status=r.status;throw e;}
 return out;
}
function careerAlert(text=''){
 const box=car(matches?'action-error':'error');
 box.textContent=text;
 if(matches)box.hidden=!text;
}
function careerBanner(){
 if(!matches)return;
 const tag=monthName(matches.month)+' · '+matches.publicRival.name+' · ';
 message(tag+(matches.joined?(matches.ready?'Turn locked. Waiting for other player.':matches.rivalReady?'Other player is ready.':'Both players lock to close the month.'):'Waiting for the other player to join.'));
 car('invite').hidden=matches.joined||!careerSeat.invite;
 const control=document.querySelector('body > header #metrics .advance');
 if(control&&matches.ready){control.textContent='Turn locked';control.disabled=true;}
}
const careerOriginalHeader=d27Header;
d27Header=function(){careerOriginalHeader();careerBanner();};
function applyWorld(next){
 if(matches&&next.month< matches.month)return;
 if(matches&&next.month===matches.month&&next.revision<matches.revision)return;
 const rerender=!matches||next.month!==matches.month||next.revision!==matches.revision;
 const newMonth=next.month!==matches?.month, settled=!!matches&&next.month>matches.month;
 const oldSite=selectedSiteId;
 matches=next;
 car('lobby').hidden=true;document.body.removeAttribute('data-career-lobby');
 careerBanner();
 if(!rerender)return;
 state=next.ui;
 if(state.careerResult?.id&&storageRead('duel-hall-entered:'+state.careerResult.id))state.careerResult.entered=true;
 if(!state.player.sites.some(s=>s.id===oldSite)){selectedSiteId=state.player.sites[0]?.id??null;selected=state.player.sites[0]?.region??'mid';}
 if(newMonth){D21.drafts.clear();D32.news=next.rivalNews??[];}
 render();careerBanner();
 if(settled&&state.player.last){
  const results=(next.awards??[]).map(x=>({id:x.id,region:x.region,text:x.title+': '+(x.winner?x.winner+' won.':'No award.')}));
  d27Report(results,next.news??[]);
 }
}
save=()=>{}; // No offline solo keys, no trusted client-side save.
const careerOriginalRivals=d27Rivals;
d27Rivals=function(){
 const score=matches?.comparison;
 if(!score)return careerOriginalRivals();
 const own=score.companies[matches.seat], other=score.companies[1-matches.seat];
 const cash=x=>x===null?'—':money(x);
 const service=x=>x===null?'—':num(x)+'%';
 const row=(title,a,b)=>'<tr><th scope="row">'+title+'</th><td>'+a+'</td><td>'+b+'</td></tr>';
 const table='<table class="d27-table"><caption>'+(score.month?'After '+esc(monthName(score.month))+' closed':'Opening positions')+'</caption><thead><tr><th scope="col">Measure</th><th scope="col">You</th><th scope="col">'+esc(other.name)+'</th></tr></thead><tbody>'+
  row('Cash',cash(own.cash),cash(other.cash))+row('Profit',cash(own.profit),cash(other.profit))+row('Revenue',cash(own.revenue),cash(other.revenue))+
  row('Warehouses',num(own.sites),num(other.sites))+row('Pallet moves completed',service(own.service),service(other.service))+row('Tenders won',num(own.awards),num(other.awards))+'</tbody></table>';
 return d27Panel('<h3>You vs your workmate</h3>'+table,'career-comparison')+careerOriginalRivals();
};
async function forecastCareer(){
 if(!careerSeat)return;
 applyWorld(await careerFetch(careerBase()));
}
async function careerPost(endpoint,payload){
 if(inFlight||!matches)return;
 inFlight=true;careerAlert();
 try{
  const result=await careerFetch(careerBase()+endpoint,payload);
  d27Close(false);applyWorld(result);careerBanner();
 }catch(e){
  if(e.status===409)try{await forecastCareer();}catch{}
  careerAlert(e.message);
 }finally{inFlight=false;}
}
function careerAction(action){
 if(matches?.ready){careerAlert('Your turn is locked until the other player is ready.');return;}
 return careerPost('/action',{month:matches?.month,revision:matches?.revision,action});
}
function careerRename(type,old,site){
 const value=prompt(type==='rename-site'?'Name this warehouse site:':'Business name:',old);
 if(value===null)return;
 const name=value.trim().slice(0,45);
 if(!name){careerAlert('Enter a name.');return;}
 return careerAction({type,name,...(site?{site}:{})});
}
renameBusiness=()=>careerRename('rename-business',state.player.name);
renameSite=()=>{const s=selectedSite();if(s)return careerRename('rename-site',s.name,s.id);};
confirmReset=()=>d27Modal('Start another Duel','<p>Your current match stays online. Copy your private recovery link before switching.</p>'+d27Button('Copy recovery link','careerCopy(\'seat\',careerSeat.seatToken)')+d27Button('Create another Duel','makeCareer()'),document.activeElement);
const careerHallFetch=d45HallFetch;
d45HallFetch=function(id,body,mode){
 if(!body)return careerHallFetch(id,body,mode);
 return fetch('/api/hall-of-fame',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+careerSeat.seatToken},body:JSON.stringify({mode:'duel',format:'career',room:careerSeat.id,name:body.name}),signal:AbortSignal.timeout(8000)}).then(async r=>{
  if(!r.ok)throw Error('Leaderboard unavailable');
  const result=await r.json(); if(result.entry)storageSet('duel-hall-entered:'+result.entry,'yes');
  return result;
 });
};
d22Skip=()=>careerAction({type:'skip-guide'});
const careerOnSite=(type,extra={})=>careerAction({type,site:selectedSite()?.id,...extra});
function careerLock(){
 if(!matches?.joined){careerAlert('Share the invite first and wait for the other player.');return;}
 if(matches.ready)return;
 return careerPost('/lock',{month:matches.month});
}
d27Complete=function(source){
 if(!matches?.joined){careerAlert('Share the invite first.');return;}
 if(matches.ready){careerBanner();return;}
 d27Modal('Lock '+monthName(state.month),d42Notice()+d45BidWarning()+d31Checklist()+d27Button('Lock my month','careerLock()',state.finished,'wide'),source);
};
nextMonth=()=>careerLock();d23Advance=()=>careerLock();
d21ApplyOps=()=>{const s=selectedSite();if(!s)return;const {roster,trucks}=d21Draft(s);return careerOnSite('ops',{roster,trucks});};
d21ApplyRacks=()=>{const s=selectedSite();if(!s)return;const count=Math.min(D21.racks??1,s.sections*9-s.racks-s.projects.filter(p=>p.type==='Racking').length,Math.floor(state.player.cash/C.rack));if(count>0)return careerOnSite('racks',{count});};
buyRack=()=>careerOnSite('racks',{count:1});
orderWarehouseFacility=()=>careerOnSite('dock');
orderFireProtection=stage=>careerOnSite('fire',{stage});
automate=()=>careerOnSite('automation');
replaceAutomation=section=>careerOnSite('replace-automation',{section});
startCI=()=>careerOnSite('ci');
cancelProject=index=>{if(confirm('Cancel this project for a 75% refund?'))return careerOnSite('cancel',{index});};
expand=()=>careerOnSite('expand',{mortgage:false});
d26TakeMortgage=()=>careerOnSite('expand',{mortgage:true});
d40Order=(region,mortgage=false)=>careerAction({type:'new-site',region,mortgage});
d26BorrowStarter=()=>careerAction({type:'starter'});
borrow=()=>careerAction({type:'borrow'});
repay=()=>careerAction({type:'repay'});
d30Hire=(role,id)=>careerOnSite('hire',{role,id});
d30Release=i=>{const s=selectedSite(),p=s&&DOT30People.team(s)[i];if(p)return careerOnSite('release',{role:p.role,id:p.id});};
d31WelfareBuy=tier=>careerOnSite('welfare',{tier});
buyShares=name=>careerAction({type:'share',name});
buyAssets=index=>careerAction({type:'buy-assets',index});
function careerBid(type,id,shares){
 const t=state.tenders.find(x=>x.id===id);if(!t)return;
 if(type==='withdraw')return careerAction({type,id});
 const price=(prefix,k)=>{const n=document.getElementById(prefix+'-'+id)?.value?.trim();return n?Number(n):tenderDefault(t,k);};
 const rates=shares?d34Rates():{storage:price('s','storage'),handling:price('h','handling')};
 return careerAction({type,id,...rates,...(shares?{shares}:{})});
}
d27FinishBid=(i,withdraw)=>careerBid(withdraw?'withdraw':'bid',state.tenders[i]?.id);
placeBid=id=>careerBid('bid',id);removeBid=id=>careerBid('withdraw',id);
d34Submit=(i,withdraw)=>{const t=state.tenders[i];if(t)return careerBid(withdraw?'withdraw':'bid',t.id,withdraw?undefined:d34Read(t));};
bidAll=()=>careerAction({type:'bid-all'});
setRate=(k,v)=>careerAction({type:'default',key:k,value:Number(v)});
async function makeCareer(){
 try{const entry=await careerFetch('/rooms',{mode:car('mode').value,guide:car('guide').checked},null);matches=null;remember(entry);d27Close(false);await forecastCareer();}
 catch(e){careerAlert(e.message);}
}
async function careerCopy(kind,val){
 const u=new URL(CAREER_ROOT,location.origin);u.hash=new URLSearchParams({room:careerSeat.id,[kind]:val}).toString();
 try{await navigator.clipboard.writeText(u.href);message(kind==='invite'?'Invite copied. Send it to one workmate.':'Recovery link copied. Keep it private.');}
 catch{const i=car('link');i.hidden=false;i.value=u.href;i.select();}
}
async function careerStart(){
 const hash=new URLSearchParams(location.hash.slice(1)),id=hash.get('room'),invite=hash.get('invite'),seat=hash.get('seat');
 if(validSeat(id)&&validSeat(seat)){
  const data=await careerFetch('/rooms/'+id,undefined,seat);remember({id,seatToken:seat});applyWorld(data);
 }else if(validSeat(id)&&validSeat(invite)){
  if(careerSeat?.id===id){await forecastCareer();}
  else{const pendingKey=CAREER_SEAT+'-pending-'+id;
   const token=storageRead(pendingKey)??Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
   storageSet(pendingKey,token);const received=await careerFetch('/rooms/'+id+'/join',{invite,seatToken:token},null);
   remember({id,seatToken:received.seatToken});applyWorld(received.state);
  }
 }else if(careerSeat)await forecastCareer();
 if(location.hash)history.replaceState(null,'',location.pathname);
}
car('mode').onchange=()=>{car('guide').disabled=car('mode').value!=='sandbox';};
car('create').onclick=makeCareer;car('invite').onclick=()=>careerCopy('invite',careerSeat.invite);car('recover').onclick=()=>careerCopy('seat',careerSeat.seatToken);
careerStart().catch(e=>careerAlert(e.message));
setInterval(()=>{if(careerSeat&&matches&&!inFlight&&!document.hidden){forecastCareer().catch(()=>{});}},6500);
