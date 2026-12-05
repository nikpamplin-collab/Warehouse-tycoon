/* Portrait views and Solo save recovery. */
const D35={page:0,shortlist:new Set(),month:null,scroll:new Map(),saveError:false,readError:false,baseline:null,booting:true};
function d35ValidSave(s){
 return !!s&&Number.isSafeInteger(s.month)&&s.month>=1&&s.player&&Array.isArray(s.player.sites)&&s.player.sites.length>0&&
  Array.isArray(s.rivals)&&[s.player,...s.rivals].every(c=>Array.isArray(c?.sites)&&c.sites.every(w=>w&&typeof w.id==='string'&&Array.isArray(w.contracts)&&Array.isArray(w.projects)))&&
  Array.isArray(s.tenders)&&s.bids&&typeof s.bids==='object';
}
function d35ParseSave(raw){
 try{const parsed=JSON.parse(wtSaveDecode(raw));return d35ValidSave(parsed)?parsed:null;}catch{return null;}
}
function d35SameCareer(a,b){return !!(a?.setupDone&&b?.setupDone&&Number.isFinite(a.seed)&&a.seed===b.seed);}
function d35ReadSave(keys){
 let first=null;
 for(const k of keys){
  let raw;
  try{raw=localStorage.getItem(k)??null;}catch{D35.readError=true;continue;}
  if(k===key)D35.baseline=raw;
  const parsed=d35ParseSave(raw);
  if(parsed&&(!first||(d35SameCareer(first,parsed)&&parsed.month>first.month))){first=parsed;D35.loaded=raw;}
 }
 return first;
}
function d35ArchiveLegacy(){
 if(D35.readError||!D35.baseline||D35.baseline.length>65536||wtSavePacked(D35.baseline)||!d35ParseSave(D35.baseline)?.setupDone)return;
 // Keep the historical rollback slots for small legacy saves only; do not copy large careers twice.
 for(const suffix of ['_pre_dotv17','_pre_dotv20']){
  const slot=priorLiveKey+suffix;
  try{if(localStorage.getItem(key)===D35.baseline&&!localStorage.getItem(slot))localStorage.setItem(slot,D35.baseline);}catch{}
 }
}
function d35Quota(e){return e?.name==='QuotaExceededError'||e?.name==='NS_ERROR_DOM_QUOTA_REACHED';}
function d35Write(keyName,value){
 localStorage.setItem(keyName,value);
 if(localStorage.getItem(keyName)!==value)throw Error('Saved copy could not be confirmed');
}
function d35Save(){
 if(D35.booting||!state.setupDone&&!D35.resetting)return false;
 const warning=typeof document!=='undefined'?document.getElementById('d35-save-error'):null;
 try{
  if(D35.readError)throw Error('Original saves could not be read');
  const last=localStorage.getItem(key)??null;
  if(last!==D35.baseline)throw Error('Saved copy changed outside this tab');
  const primary=d35ParseSave(last), backup=d35ParseSave(localStorage.getItem(key+'_backup'));
  if(d35SameCareer(state,primary)&&primary.month>state.month||
     d35SameCareer(state,backup)&&backup.month>state.month)throw Error('A later copy of this career already exists');
  const full=JSON.stringify(state);
  let written=wtSavePacked(last)?wtSaveEncode(full):full;
  if(written!==last){
   try{d35Write(key,written);}catch(e){
    if(!d35Quota(e))throw e;
    written=wtSaveEncode(full);
    try{d35Write(key,written);}catch(err){
     if(!d35Quota(err)||!backup)throw err;
     // Free room without dropping the previous snapshot or changing a single field.
     const oldBackup=localStorage.getItem(key+'_backup'),packed=wtSaveEncode(oldBackup);
     if(packed.length>=oldBackup.length)throw err;
     d35Write(key+'_backup',packed);
     d35Write(key,written);
    }
   }
   D35.baseline=written;
   const prior=primary?.setupDone?last:D35.loaded, priorState=d35ParseSave(prior);
   if(priorState?.setupDone&&(!backup||!d35SameCareer(priorState,backup)||priorState.month>=backup.month)){
    const slot=key+'_backup';
    try{
     d35Write(slot,wtSavePacked(written)?wtSaveEncode(prior):prior);
    }catch(e){if(d35Quota(e))try{d35Write(slot,wtSaveEncode(prior));}catch{}}
   }
  }
  D35.saveError=false;
 }catch(_){D35.saveError=true;}
 if(warning)warning.hidden=!D35.saveError;
 return !D35.saveError;
}
function d35DownloadSave(){
 if(!state.setupDone)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;link.download='warehouse-tycoon-month-'+state.month+'.json';document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function d35ViewSwitch(destination){
 if(destination!==tab)D35.scroll.set(tab,window.scrollY||0);
 return destination==='office'?0:(D35.scroll.get(destination)||0);
}
function d35Regional(){
 return state.tenders.filter(t=>!t.national&&(D27.bidView==='all'||(D27.bidView==='mine'?!!state.bids[t.id]:D27.bidView==='spot'?!!t.spot:!!(state.bids[t.id]||availableSite(state.player,t)))));
}
function d35Sync(){
 if(D35.month!==state.month){D35.month=state.month;D35.page=0;D35.shortlist.clear();}
 for(const id of D35.shortlist)if(!state.tenders.some(t=>!t.national&&t.id===id))D35.shortlist.delete(id);
}
function d35Seek(t){
 d35Sync();if(t.national)return;
 const i=d35Regional().indexOf(t);
 D35.page=i>=0?Math.floor(i/3):0;
}
function d35Page(change){
 D35.page=clamp(D35.page+change,0,Math.max(0,Math.ceil(d35Regional().length/3)-1));render();
 const bar=document.getElementById('d35-browse');bar?.scrollIntoView?.({block:'start',behavior:'instant'});
 document.getElementById(change<0?'d35-prev':'d35-next')?.focus({preventScroll:true});
}
function d35Pager(count){
 const max=Math.max(1,Math.ceil(count/3));
 return '<div class="d35-browse" id="d35-browse" aria-label="Browse regional tenders">'+d27Button('‹ Previous','d35Page(-1)',D35.page===0,'quiet').replace('<button ','<button id="d35-prev" ')+
 '<b aria-live="polite">'+(count?num(D35.page*3+1)+'–'+num(Math.min(count,(D35.page+1)*3))+' of '+num(count):'No matches')+'</b>'+
 d27Button('Next ›','d35Page(1)',D35.page+1>=max,'quiet').replace('<button ','<button id="d35-next" ')+'</div>';
}
function d35CompareToggle(i){
 const t=state.tenders[i];if(!t||t.national)return;d35Sync();
 if(D35.shortlist.has(t.id))D35.shortlist.delete(t.id);
 else if(D35.shortlist.size<3)D35.shortlist.add(t.id);
 render();document.getElementById('d35-pin-'+i)?.focus({preventScroll:true});
}
function d35Pin(t,i){
 const on=D35.shortlist.has(t.id);
 return '<button type="button" class="d27-button quiet d35-pin" id="d35-pin-'+i+'" aria-pressed="'+on+'" aria-label="'+(on?'Remove ':'Compare ')+esc(d26TenderName(t))+'" onclick="d35CompareToggle('+i+')"'+d27Disabled(!on&&D35.shortlist.size>=3)+'>'+(on?'✓ Shortlisted':'+ Compare')+'</button>';
}
function d35TenderView(t){
 const depot=availableSite(state.player,t), sites=owned(state.player,t.region);
 const cap=(depot?[depot]:sites).map(s=>({s,...d34Headroom(state.player,s,t)})).sort((a,b)=>b.storage-a.storage||b.moves-a.moves)[0];
 const ready=cap?freeForTender(cap.s,t,siteSpace(cap.s)):0;
 const b=state.bids[t.id];
 return {cap,ready,gross:b?t.spaces*b.storage+t.moves*b.handling:null};
}
function d35QuoteCapacity(t){
 const {cap}=d35TenderView(t);if(!cap)return '';
 function result(label,need,have){
  const [tone,status]=d27Status(need,have);
  return '<div><span>'+label+'</span><b class="d27-chip '+tone+'">'+num(need)+' / '+num(have)+'</b><span class="d35-sr">'+status+'</span></div>';
 }
 return '<div class="d35-cap" aria-label="At '+esc(cap.s.name)+': required versus spare at start"><small>'+esc(cap.s.name)+' · needed / spare at start</small>'+
  result('Pallet spaces',t.spaces,cap.storage)+result('Monthly moves',t.moves,cap.moves)+'</div>';
}
function d35Compare(source){
 d35Sync();
 const chosen=[...D35.shortlist].map(id=>state.tenders.find(t=>t.id===id)).filter(Boolean);
 if(!chosen.length)return;
 const row=(label,display)=>'<tr><th scope="row">'+label+'</th>'+chosen.map(t=>'<td>'+display(t,d35TenderView(t))+'</td>').join('')+'</tr>';
 const remaining=(need,cap)=>cap==null?'No depot':num(Math.abs(cap-need))+(cap<need?' short':' left');
 const summary='<table class="d27-table d35-compare"><thead><tr><th scope="col">Compare</th>'+chosen.map(t=>'<th scope="col">'+esc(d26TenderName(t))+'</th>').join('')+'</tr></thead><tbody>'+
 row('Pallet spaces after award', (t,v)=>remaining(t.spaces,v.cap?.storage))+
 row('Monthly moves after award', (t,v)=>remaining(d45Moves(t),v.cap?.moves))+
 row('Est. revenue / mo',(_,v)=>v.gross===null?'Rates not entered':fmt(v.gross))+
 row('Starts',t=>esc(monthName(t.start)))+row('Term',t=>num(t.term)+' mo')+
 row('',t=>d27Button('View','d35CompareOpen('+state.tenders.indexOf(t)+')',false,'quiet'))+'</tbody></table>';
 d27Modal('Compare tenders','<p class="d35-compare-label">Assumes you win each bid on its own</p>'+summary,source);
}
function d35CompareOpen(i){
 const t=state.tenders[i];if(!t)return;
 d27Close(false);D27.bidView='all';d35Seek(t);render();
 const source=document.querySelector('#d27-tender-'+i+' .d27-decision-actions .d27-button:last-child');
 source?.scrollIntoView?.({block:'nearest'});d27Tender(i,source);
}

// Bid planning is a read-only forecast. Actual eligibility, prices and awards stay in the engine.
const d45Moves = (t)=>Math.min(t.moves,t.spaces*5);
function d45BidSpace(t){
 const {cap}=d35TenderView(t);
 const cell=(label,need,spare)=>{
  const left=spare-need,tone=left<0?'over':left<=spare*.1?'close':'safe';
  return '<div><span>'+label+'</span><b>'+num(need)+' needed</b><strong class="d27-chip '+tone+'">'+num(Math.abs(left))+(left<0?' short':' left')+'</strong></div>';
 };
 return cap?'<div class="d45-bid-space" aria-label="Capacity after this bid at '+esc(cap.s.name)+'">'+cell('Pallet spaces',t.spaces,cap.storage)+cell('Moves / month',d45Moves(t),cap.moves)+'</div>':'';
}
function d45BidOverlap(){
 if(state.finished)return false;
 const c=state.player, plans=new Map(), pledges=[];
 const eachMonth=(t,fn)=>{for(let m=t.start;m<t.start+t.term;m++)fn(m);};
 const forecast=(s,m)=>{
  if(!plans.has(s))plans.set(s,new Map());
  const rows=plans.get(s);
  if(!rows.has(m)){
   const booked=contracts(s,m), head=d34Headroom(c,s,{start:m,term:1});
   // Regional awards use today's installed storage even when more racking is on order.
   rows.set(m,{space:siteSpace(s)-booked.reduce((n,k)=>n+k.spaces,0),
    moves:head.moves,projectedSpace:head.storage,palletNeed:0,allPalletNeed:0,moveNeed:0,palletBids:0,allPalletBids:0,moveBids:0});
  }
  return rows.get(m);
 };
 for(const t of state.tenders){
  const bid=state.bids[t.id];if(!bid)continue;
  const site=t.national||owned(c,t.region).length!==1?null:availableSite(c,t);
  const national=t.national&&d34Unlocked()?d34Check(c,t,bid.shares):null;
  const legs=t.national?(national?.ok?national.legs:[]):(site?[{s:site,spaces:t.spaces,moves:d45Moves(t)}]:[]);
  for(const l of legs)pledges.push([t,l]);
 }
 for(const [t,l] of pledges){
  let ownMovesFit=true;
  eachMonth(t,m=>{if(l.moves>forecast(l.s,m).moves)ownMovesFit=false;});
  eachMonth(t,m=>{
   const row=forecast(l.s,m);
   if(!t.national&&l.spaces<=row.space){row.palletNeed+=l.spaces;row.palletBids++;}
   if(l.spaces<=row.projectedSpace){row.allPalletNeed+=l.spaces;row.allPalletBids++;}
   if(ownMovesFit&&l.moves<=row.moves){row.moveNeed+=l.moves;row.moveBids++;}
  });
 }
 return [...plans.values()].some(rows=>[...rows.values()].some(r=>
  (r.palletBids>1&&r.palletNeed>r.space)||(r.allPalletBids>1&&r.allPalletNeed>r.projectedSpace)||(r.moveBids>1&&r.moveNeed>r.moves)));
}
function d45ReviewBids(national=false){
 d27Close(false);D34.tab=national?'national':'regional';D27.bidView='mine';D35.page=0;
 goFromContext('market');
 document.getElementById('d27-bid-mine')?.focus({preventScroll:true});
}
function d45BidWarning(){
 return d45BidOverlap()?'<div class="d45-bid-warning"><span>These bids fit on their own, but not together.</span>'+d27Button('Review bids','d45ReviewBids()',false,'quiet')+(state.tenders.some(t=>t.national&&state.bids[t.id])?d27Button('National bids','d45ReviewBids(true)',false,'quiet'):'')+'</div>':'';
}
