/* Portrait views and save recovery; no changes to simulation inputs. */
const D35={page:0,shortlist:new Set(),month:null,scroll:new Map(),saveError:false};
function d35ValidSave(s){
 return !!s&&Number.isSafeInteger(s.month)&&s.month>=1&&s.player&&Array.isArray(s.player.sites)&&s.player.sites.length>0&&
  Array.isArray(s.rivals)&&[s.player,...s.rivals].every(c=>Array.isArray(c?.sites)&&c.sites.every(w=>w&&typeof w.id==='string'&&Array.isArray(w.contracts)&&Array.isArray(w.projects)))&&
  Array.isArray(s.tenders)&&s.bids&&typeof s.bids==='object';
}
function d35ReadSave(keys){
 for(const k of keys){
  try{const parsed=JSON.parse(localStorage.getItem(k));if(d35ValidSave(parsed))return parsed;}catch(_){}
 }
 return null;
}
function d35Save(){
 try{
  const last=localStorage.getItem(key), payload=JSON.stringify(state);
  if(payload!==last){
   localStorage.setItem(key,payload);
   try{if(last&&d35ValidSave(JSON.parse(last)))localStorage.setItem(key+'_backup',last);}catch(_){}
  }
  D35.saveError=false;
 }catch(_){D35.saveError=true;}
 const warning=typeof document!=='undefined'?document.getElementById('d35-save-error'):null;
 if(warning)warning.hidden=!D35.saveError;
}
function d35ViewSwitch(destination){
 if(destination!==tab)D35.scroll.set(tab,window.scrollY||0);
 return destination==='office'?0:(D35.scroll.get(destination)||0);
}
function d35Regional(){
 return state.tenders.filter(t=>!t.national&&(D27.bidView==='all'||(D27.bidView==='mine'?!!state.bids[t.id]:!!(state.bids[t.id]||availableSite(state.player,t)))));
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
 const b=state.bids[t.id], prices=[b?.storage??tenderDefault(t,'storage'),b?.handling??tenderDefault(t,'handling')];
 return {cap,ready,gross:t.spaces*prices[0]+t.moves*prices[1]};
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
 const ratio=(n,c)=>c==null?'No depot':num(n)+' / '+num(c);
 const summary='<table class="d27-table d35-compare"><thead><tr><th scope="col">Compare</th>'+chosen.map(t=>'<th scope="col">'+esc(d26TenderName(t))+'</th>').join('')+'</tr></thead><tbody>'+
 row('Pallet spaces', (t,v)=>ratio(t.spaces,v.cap?.storage))+
 row('Monthly moves', (t,v)=>ratio(t.moves,v.cap?.moves))+
 row('Est. revenue / mo',(_,v)=>fmt(v.gross))+
 row('Starts',t=>esc(monthName(t.start)))+
 row('',t=>d27Button('View','d35CompareOpen('+state.tenders.indexOf(t)+')',false,'quiet'))+'</tbody></table>';
 d27Modal('Compare tenders','<p class="d35-compare-label">Needed / spare at start</p>'+summary,source);
}
function d35CompareOpen(i){
 const t=state.tenders[i];if(!t)return;
 d27Close(false);D27.bidView='all';d35Seek(t);render();
 const source=document.querySelector('#d27-tender-'+i+' .d27-decision-actions .d27-button:last-child');
 source?.scrollIntoView?.({block:'nearest'});d27Tender(i,source);
}
