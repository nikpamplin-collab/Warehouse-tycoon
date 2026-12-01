/* One national award is charged and fulfilled through two or three real sites. */
const D34={tab:'regional'};
function d34Regions(c){return [...new Set(c.sites.map(s=>s.region))];}
function d34Unlocked(g=state){return d34Regions(g.player).length>=2;}
function d34Offer(g,opening=false){
 if(!d34Unlocked(g)||(!opening&&(g.month<4||g.month%5!==4)))return [];
 const seq=Math.floor(g.month/5), all=regions.map(r=>r.id), owned=d34Regions(g.player).sort(), pair=all.flatMap((r,i)=>all.slice(i+1).map(s=>[r,s])).filter(rs=>rs.every(x=>owned.includes(x)));
 const nationwide=!opening&&seq%3===2, areas=nationwide?all:pair[seq%pair.length];
 const spaces=opening?1000:nationwide?[6000,12000,18000][Math.floor(seq/3)%3]:[1000,1800,3000,5200][seq%4];
 const minimum=nationwide?Math.floor(spaces*.18/50)*50:Math.floor(spaces*.30/50)*50;
 return [{id:'national-'+g.month,name:(nationwide?'National retail distribution':opening?'Retail network contract':'Multi-region distribution')+' · '+monthName(g.month),national:true,regions:areas,minimum,region:areas[0],spaces,moves:spaces*(nationwide?4:3),term:nationwide?24:18,start:g.month+1,segment:'Retail',marketPrice:areas.reduce((n,r)=>n+marketPrice(g,r),0)/areas.length,variableVolume:false}];
}
function d34Projected(s,start){
 const months=Math.max(0,start-state.month);
 const p={...s,projects:s.projects.map(x=>({...x,remaining:x.remaining-months})),automationAssets:(s.automationAssets||[]).map(x=>({...x}))};
 for(const j of p.projects){
  if(j.remaining>0)continue;
  if(j.type==='Racking')p.racks++;
  if(j.type==='Expansion')p.sections++;
  if(j.type==='Automation'||j.type==='Replacement'){
   const i=j.section;
   if(Number.isInteger(i)&&i>=0&&i<p.sections){p.automationAssets=p.automationAssets.filter(a=>a.section!==i);p.automationAssets.push({section:i,expires:start+AUTO_LIFE});}
  }
  // Facilities uses the same commissioned retrofit count as a real project does.
  if(j.type==='Dock door')DOT17Facilities.complete(p,j.type,j);
 }
 p.projects=p.projects.filter(x=>x.remaining>0);
 return p;
}
function d34Headroom(c,s,t){
 const p=d34Projected(s,t.start), storage=Math.round(Array.from({length:p.sections},(_,i)=>sectionBaseSpaces(p,i)*sectionFactor(p,i,t.start)).reduce((n,v)=>n+v,0));
 const roster=c.ai?null:dot19TargetRoster(s,t.start), trucks=c.ai?0:dot19TruckTarget(s,t.start);
 const lanes=Array.from({length:p.sections},(_,i)=>{
  const replacement=p.projects.find(x=>x.type==='Replacement'&&x.section===i);
  return replacement?(replacement.remaining===2?.5:.75):assetFor(p,i)?.expires>t.start?1:0;
 }).filter(Boolean).sort((a,b)=>b-a);
 const capacity=c.ai?Math.round(p.staff*rivalProductivity(p,t.start)):dot19Capacity(p,t.start,managementPenalty(c,{...p,staff:dot19Total(roster)}),roster,trucks,lanes);
 const booked=contracts(s,t.start).reduce((sum,k)=>sum+Math.min(k.moves,k.spaces*5),0);
 return {storage:Math.max(0,freeForTender(s,t,storage)),moves:Math.max(0,capacity-booked)};
}
function d34Alloc(t,shares){
 if(!Array.isArray(shares)||shares.length!==t.regions.length||!shares.every(n=>Number.isSafeInteger(n)&&n>=t.minimum)||shares.reduce((a,b)=>a+b,0)!==t.spaces)return null;
 let acc=0, done=0;
 return shares.map((spaces,i)=>{acc+=spaces;const cumulative=Math.round(t.moves*acc/t.spaces),moves=cumulative-done;done=cumulative;return {region:t.regions[i],spaces,moves};});
}
function d34Check(c,t,shares){
 const legs=d34Alloc(t,shares);
 if(!legs)return {ok:false,legs:null};
 const checked=legs.map(l=>{
  const ranked=owned(c,l.region).map(s=>({s,...d34Headroom(c,s,t)}));
  const best=ranked.find(x=>x.storage>=l.spaces&&x.moves>=l.moves)||ranked.sort((a,b)=>b.storage-a.storage||b.moves-a.moves)[0];
  return {...l,s:best?.s,spareSpaces:best?.storage,spareMoves:best?.moves,ok:!!best&&best.storage>=l.spaces&&best.moves>=l.moves};
 });
 return {ok:checked.every(l=>l.ok),legs:checked};
}
function d34Default(t){
 const key=t.regions.length, shares=[], head=t.regions.map(r=>{
  const s=owned(state.player,r)[0];if(!s)return t.minimum;
  const cap=d34Headroom(state.player,s,t);return Math.floor(Math.min(cap.storage,cap.moves*t.spaces/Math.max(1,t.moves))/50)*50;
 });
 if(head.every(x=>x>=t.minimum)&&head.reduce((a,b)=>a+b,0)>=t.spaces){
  let left=t.spaces-key*t.minimum;
  for(let i=0;i<key;i++){const n=Math.min(head[i]-t.minimum,left);shares.push(t.minimum+n);left-=n;}
 }else{
  const chunk=Math.floor(t.spaces/key/50)*50;
  for(let i=0;i<key;i++)shares.push(i===key-1?t.spaces-i*chunk:chunk);
 }
 return shares;
}
function d34Result(t){
 if(!d34Unlocked())return null;
 const b=state.bids[t.id], note=(text)=>({id:t.id,region:'national',text:t.name+': '+text});
 if(!b)return null;
 const fit=d34Check(state.player,t,b.shares);
 if(!fit.ok)return note('Not awarded. One or more depots no longer have enough capacity.');
 const price=b.storage*t.spaces+b.handling*t.moves, cap=(C.storage*t.spaces+C.handling*t.moves)*t.marketPrice*1.18;
 if(!Number.isFinite(price)||price>cap)return note('Not awarded. The bid exceeded the customer’s budget.');
 for(const l of fit.legs){
  const {s,spaces,moves,region}=l;
  s.contracts.push({id:t.id+'-'+region,nationalGroup:t.id,nationalRegions:[...t.regions],nationalMinimum:t.minimum,region,name:t.name.replace(/ · renewal$/,''),spaces,moves,start:t.start,term:t.term,end:t.start+t.term-1,segment:t.segment,variableVolume:t.variableVolume,storage:b.storage,handling:b.handling});
 }
 return note(state.player.name+' won across '+t.regions.length+' regions ('+fmt(price)+'/month at forecast volumes).');
}
function d34Renewals(g){
 const out=[];
 for(const c of [g.player,...g.rivals]){
  if(c.bankrupt)continue;
  const grouped=new Map();
  for(const s of c.sites)for(const k of s.contracts){
   if(!k.nationalGroup||k.renewalProcessed||k.end<g.month||k.end>g.month+1)continue;
   if(!grouped.has(k.nationalGroup))grouped.set(k.nationalGroup,[]);
   grouped.get(k.nationalGroup).push(k);
  }
  for(const [id,legs] of grouped){
   const k=legs[0], areas=k.nationalRegions;
   if(!Array.isArray(areas)||!areas.every(r=>legs.some(l=>l.region===r)))continue;
   for(const l of legs)l.renewalProcessed=true;
   out.push({id:'renew-'+g.month+'-'+id.replace(/^renew-\d+-/,''),name:k.name+' · renewal',national:true,regions:areas,minimum:k.nationalMinimum,
    region:areas[0],spaces:legs.reduce((n,l)=>n+l.spaces,0),moves:legs.reduce((n,l)=>n+l.moves,0),term:k.term,start:k.end+1,
    segment:k.segment,variableVolume:k.variableVolume,marketPrice:areas.reduce((n,r)=>n+marketPrice(g,r),0)/areas.length,incumbent:c.name,previous:id});
  }
 }
 return out;
}
function d34Nav(){
 const unlock=d34Unlocked();
 return '<nav class="d27-choice d34-level" aria-label="Tender type">'+d27Choice('Regional tenders',"d34Switch('regional')",D34.tab==='regional','d34-regional')+
  '<button type="button" id="d34-national" aria-pressed="'+(D34.tab==='national'&&unlock)+'" '+(unlock?'onclick="d34Switch(\'national\')"':'disabled aria-describedby="d34-unlock"')+'>National tenders'+(unlock?'':' <span aria-hidden="true">🔒</span>')+'</button></nav>'+
  (unlock?'':'<p class="d34-lock" id="d34-unlock">Open a second region to unlock.</p>');
}
function d34Switch(tab){
 if(tab==='regional'||tab==='national'&&d34Unlocked()){D34.tab=tab;render();document.getElementById('d34-'+tab)?.focus({preventScroll:true});}
}
function d34Board(){
 const offers=state.tenders.filter(t=>t.national);
 return '<div class="d27-commercial">'+d27DeskTitle('National tenders')+d38EconomyBadge()+d34Nav()+
 (offers.map(t=>{
  const i=state.tenders.indexOf(t), b=state.bids[t.id], missing=t.regions.some(r=>!owned(state.player,r).length);
  return d27Panel('<div class="d27-tender-title"><div><h3>'+esc(t.name)+'</h3><span>'+esc(t.regions.map(r=>regionOf(r).name).join(' · '))+'</span></div></div>'+
   d27Numbers([['Pallet spaces',num(t.spaces)],['Moves / month',num(t.moves)],['Term',num(t.term)+' months']])+
   '<div class="d27-decision-actions">'+(missing?'<span class="d27-chip close">Missing a depot</span>':'')+
   d27Button(b?'Review bid':'View national tender','d34View('+i+',this)',false,b||missing?'quiet':'')+'</div>','d27-tender-'+i,'d27-tender d34-card');
 }).join('')||d27Panel('<p>No national tenders open this month.</p>','','d27-empty'))+'</div>';
}
function d34View(i,source){
 const t=state.tenders[i];if(!d34Unlocked()||!t?.national)return;
 const b=state.bids[t.id], values=b?.shares||d34Default(t), hasAll=t.regions.every(r=>owned(state.player,r).length);
 const inputs=t.regions.map((r,j)=>'<tr><th scope="row">'+esc(regionOf(r).name)+'</th><td>'+
  (j<t.regions.length-1&&!b&&hasAll?'<input id="d34-split-'+j+'" type="number" inputmode="numeric" min="'+t.minimum+'" max="'+(t.spaces-t.minimum*(t.regions.length-1))+'" step="1" aria-label="'+esc(regionOf(r).name)+' pallet spaces" value="'+values[j]+'" oninput="d34Refresh('+i+')">':'<span id="d34-assigned-'+j+'">'+num(values[j])+'</span>')+
  '</td><td id="d34-free-'+j+'"></td><td id="d34-moves-'+j+'"></td></tr>').join('');
 const rates=b?d27Numbers([['Storage rate','£'+b.storage],['Move rate','£'+b.handling]])+d27Button('Withdraw bid','d34Submit('+i+',true)',state.finished,'wide quiet'):
  hasAll?'<div class="d27-quote-fields"><label>Storage (£ / pallet / month)<input id="d34-storage" type="number" min="0" step=".01" inputmode="decimal" oninput="d34Refresh('+i+')" value="'+tenderDefault(t,'storage')+'"></label><label>Moves (£ / move)<input id="d34-handling" type="number" min="0" step=".01" inputmode="decimal" oninput="d34Refresh('+i+')" value="'+tenderDefault(t,'handling')+'"></label></div><p class="d27-estimate" id="d34-quote"></p><button type="button" class="d27-button wide" id="d34-submit" onclick="d34Submit('+i+',false)">Submit one bid</button>':'';
 d27Modal(t.name,'<div class="d34-popup"><p>'+num(t.spaces)+' spaces · '+num(t.moves)+' monthly moves · '+num(t.minimum)+' spaces minimum per region</p><p>Starts '+esc(monthName(t.start))+' · '+num(t.term)+' months</p>'+
 '<table class="d27-table d34-split"><thead><tr><th>Region</th><th>Split spaces</th><th>Spare spaces</th><th>Moves needed / spare</th></tr></thead><tbody>'+inputs+'</tbody></table><p id="d34-fit" role="status"></p>'+rates+'</div>',source);
 d34Refresh(i);
}
function d34Read(t){
 const b=state.bids[t.id];if(b)return b.shares;
 if(!t.regions.every(r=>owned(state.player,r).length))return d34Default(t);
 const first=t.regions.slice(1).map((_,i)=>Number(document.getElementById('d34-split-'+i)?.value||NaN));
 return [...first,t.spaces-first.reduce((a,b)=>a+b,0)];
}
function d34Rates(){
 const a=document.getElementById('d34-storage')?.value,b=document.getElementById('d34-handling')?.value;
 return {storage:a?.trim()?Number(a):NaN,handling:b?.trim()?Number(b):NaN};
}
function d34Refresh(i){
 const t=state.tenders[i];if(!t?.national||!d34Unlocked())return;
 const shares=d34Read(t), fit=d34Check(state.player,t,shares), {storage,handling}=d34Rates();
 const rateOK=[storage,handling].every(n=>Number.isFinite(n)&&n>=0);
 const last=document.getElementById('d34-assigned-'+(shares.length-1));
 if(last)last.textContent=Number.isFinite(shares.at(-1))?num(shares.at(-1)):'—';
 for(let j=0;j<t.regions.length;j++){
  const l=fit.legs?.[j], s=owned(state.player,t.regions[j])[0], cap=l?.s?{storage:l.spareSpaces,moves:l.spareMoves}:s?d34Headroom(state.player,s,t):null;
  const space=document.getElementById('d34-free-'+j), moves=document.getElementById('d34-moves-'+j);
  if(space)space.textContent=cap?num(cap.storage):'No depot';
  if(moves)moves.textContent=cap?(l?num(l.moves):'—')+' / '+num(cap.moves):'—';
  space?.classList?.toggle?.('bad',!!l?.s&&l.spareSpaces<l.spaces);moves?.classList?.toggle?.('bad',!!l?.s&&l.moves>(cap?.moves??0));
 }
 const status=document.getElementById('d34-fit'), quote=document.getElementById('d34-quote'), submit=document.getElementById('d34-submit');
 if(status)status.textContent=!fit.legs?'Keep at least '+num(t.minimum)+' spaces in each region.':fit.ok?'Split fits both storage and handling.':fit.legs.some(l=>!l.s)?'You need a depot in every listed region.':'One or more depots are short of space or moves.';
 if(quote)quote.textContent=rateOK?'Est. '+fmt(storage*t.spaces+handling*t.moves)+' / month':'Enter two valid rates.';
 if(submit)submit.disabled=state.finished||!fit.ok||!rateOK;
}
function d34Submit(i,withdraw){
 const t=state.tenders[i];if(!t?.national||!d34Unlocked()||state.finished)return;
 if(withdraw){delete state.bids[t.id];}
 else{
  const shares=d34Read(t), prices=d34Rates();
  if(!d34Check(state.player,t,shares).ok||!Object.values(prices).every(n=>Number.isFinite(n)&&n>=0))return;
  state.bids[t.id]={...prices,shares};
 }
 save();d27Close(false);render();document.querySelector('#d27-tender-'+i+' .d27-button')?.focus({preventScroll:true});
}
