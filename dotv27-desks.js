/* DOTv27: view-only desks; transactions and calculations use the existing engine. */
const D27={map:false,region:null,pair:['player',null],bidView:'all',financeView:'trading',financePage:0,contractOffset:0,contractSite:null,info:new Map(),modalFocus:null,modalOpen:false};
const d27Disabled=x=>x?' disabled':'';
const d27Button=(label,action,disabled=false,style='')=>'<button type="button" class="d27-button '+style+'" onclick="'+action+'"'+d27Disabled(disabled)+'>'+label+'</button>';
const d27Info=(id,title,detail)=>{
 D27.info.set(id,{title,detail});
 return '<button class="d27-info" type="button" aria-label="About '+esc(title)+'" onclick="d27ShowInfo(this,\''+id+'\')"><span aria-hidden="true">i</span></button>';
};
function d27Modal(title,body,source,closeLabel='Close',afterClose=''){
 D27.modalFocus=source;D27.modalOpen=true;
 dialog('<div class="d27-popup"><h2 id="d27-dialog-title" tabindex="-1">'+esc(title)+'</h2>'+body+
   d27Button(closeLabel,'d27Close();'+afterClose,false,closeLabel==='Continue'?'d27-report-continue':'quiet')+'</div>');
 const wrap=document.getElementById('dialog');
 wrap.querySelector?.('[role=dialog]')?.setAttribute('aria-labelledby','d27-dialog-title');
 document.getElementById('d27-dialog-title')?.focus({preventScroll:true});
}
function d27Close(restore=true){
 const source=D27.modalFocus;D27.modalOpen=false;D27.modalFocus=null;closeDialog();
 if(restore&&source?.isConnected)source.focus({preventScroll:true});
}
function d27ModalKey(e){
 if(!D27.modalOpen||document.getElementById('dialog').classList.contains?.('hidden'))return;
 if(e.key==='Escape'){e.preventDefault();d27Close();}
 if(e.key==='Tab'){
  const bs=[...(document.getElementById('dialog').querySelectorAll?.('button:not([disabled]),a[href],select:not([disabled]),input:not([disabled]),summary')||[])].filter(el=>el.getClientRects().length);
  if(bs.length&&e.shiftKey&&(document.activeElement===bs[0]||document.activeElement?.id==='d27-dialog-title')){e.preventDefault();bs.at(-1).focus();}
  if(bs.length&&!e.shiftKey&&document.activeElement===bs.at(-1)){e.preventDefault();bs[0].focus();}
 }
}
function d27ShowInfo(source,id){const item=D27.info.get(id);if(item)d27Modal(item.title,item.detail,source);}
function d27Complete(source){
 const extra=(state.eventOffer?d27Button('Choose response','d27Close(false);showEvent()'):'')+d25Challenge()+(!state.finished&&!d23Signals().length?d27Button('Skip up to 3 quiet months','d27Close(false);d23Advance()',false,'quiet'):'');
 d27Modal('Complete '+monthName(state.month),d42Notice()+d45BidWarning()+d31Checklist()+
   d27Button('Complete month','d27Close(false);nextMonth()',state.finished)+extra,source);
}
function d42Notice(){
 return d42RateFactor(state.month)===2?'<p class="d29-shift-warning" role="status">New handling rates start next month. This month uses the old rates. Save your next month’s staffing and forklift plan in Ops Office.</p>':'';
}
function d31RoundChecks(){
 const c=state.player,m=state.month, tenders=state.tenders, sites=c.sites;
 const ready=tenders.filter(t=>t.national?d34Unlocked()&&d34Check(c,t,d34Default(t)).ok:availableSite(c,t)), bid=t=>!!state.bids[t.id];
 const sent=ready.filter(bid).length,pending=ready.length-sent;
 const bids=!ready.length?['blank','No tenders fit']:!sent?['blank',num(pending)+' to consider']:
  pending?['check',sent+' of '+ready.length+' submitted'] : ['done',sent+' submitted'];
 const value=k=>(k.spaces||0)*(k.storage||0)+Math.min(k.moves||0,(k.spaces||0)*5)*(k.handling||0);
 const active=sites.flatMap(s=>contracts(s,m)),book=active.reduce((sum,k)=>sum+value(k),0);
 const renewal=tenders.map(t=>{const held=t.national?active.filter(k=>t.previous&&k.nationalGroup===t.previous):active.filter(k=>t.id==='renew-'+m+'-'+k.id);return {t,k:held[0],value:held.reduce((sum,k)=>sum+value(k),0)};})
  .filter(x=>x.k&&book>0&&x.value>=.2*book);
 const urgent=renewal.filter(x=>!bid(x.t)).sort((a,b)=>b.value-a.value)[0];
 const renew=urgent?['check',urgent.k.name+' · '+Math.round(100*urgent.value/book)+'% of booked revenue · closes this round']:
  renewal.length?['done','Key renewal bids submitted']:['blank','No key renewal due'];
 const plan=d21Unapplied()?['check','Staff or forklift changes not saved']:
  sites.some(s=>s.staffPlan?.effective===m+1||s.mhePlan?.effective===m+1)?['done','Changes saved for next month']:['blank','No staffing changes planned'];
 const misses=[];
 for(const s of sites){
  const current=contracts(s,m).reduce((sum,k)=>sum+Math.min(k.moves,k.spaces*5),0);
  const now=siteCapacity(s,managementPenalty(c,s),m), next=d21OpsModel(s,dot19TargetRoster(s,m+1),dot19TruckTarget(s,m+1));
  if(current>now)misses.push({site:s.name,when:'This month',gap:current-now,rank:0});
  else if(next.demand>next.future)misses.push({site:s.name,when:'Next month',gap:next.demand-next.future,rank:1});
 }
 const miss=misses.sort((a,b)=>a.rank-b.rank||b.gap-a.gap)[0];
 const fit=miss?['check',miss.when+': '+num(miss.gap)+' moves short'+(sites.length>1?' at '+miss.site:'')]:
  sites.length?['done','Booked moves fit the saved plan']:['blank','No operating site'];
 const works=sites.reduce((sum,s)=>sum+s.projects.length,0),welfare=sites.filter(s=>s.welfareBoughtMonth===m).length;
 const invest=works||welfare?['done',[works?num(works)+' project'+(works===1?'':'s')+' under way':'',welfare?'Welfare opened':''].filter(Boolean).join(' · ')]:['blank','No projects under way'];
 const funds=c.cash<2*playerRecurringCosts(c)?['check','Less than two months of recurring costs']:['done','At least two months of recurring costs'];
 return [['Bids submitted',...bids],['Key renewals',...renew,urgent?tenders.indexOf(urgent.t):null],['Resource plan',...plan],['Forecast coverage',...fit],['Investment',...invest],['Cash buffer',...funds]];
}
function d31Checklist(){
 const icon={done:'✓',check:'?',blank:''},states={done:'Ready',check:'Needs review',blank:'No action recorded'};
 return '<ul class="d31-round-checks" aria-label="Round checklist">'+d31RoundChecks().map(([label,status,detail,target])=>
  '<li class="d31-check-'+status+(Number.isInteger(target)?' d31-check-link':'')+'"><span class="d31-check-icon" role="img" aria-label="'+states[status]+'">'+icon[status]+'</span><span><b>'+esc(label)+'</b><small>'+esc(detail)+'</small></span>'+
  (Number.isInteger(target)?d27Button('Review','d31ReviewRenewal('+target+')',false,'quiet'):'')+'</li>').join('')+'</ul>';
}
function d31ReviewRenewal(i){
 if(!state.tenders[i])return;
 d27Close(false);D27.bidView='all';D34.tab=state.tenders[i].national?'national':'regional';d35Seek(state.tenders[i]);goFromContext('market');
 const tender=document.getElementById('d27-tender-'+i);
 if(tender){tender.tabIndex=-1;tender.focus({preventScroll:true});tender.scrollIntoView?.({block:'start',behavior:'instant'});}
}
function d27Report(results,progressNotes,skip){
 const c=state.player,r=c.last;if(!r)return;
 const stat=(name,value,style='')=>'<div><dt>'+name+'</dt><dd class="'+style+'">'+value+'</dd></div>';
 const section=(title,content)=>'<details class="d27-report-details"><summary>'+title+'</summary>'+content+'</details>';
 const list=items=>items.length?'<ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>None this month.</p>';
 const incidentCount=r.incidents?.length||0, missed=r.missed||0;
 const notes=state.events||[], urgent=notes.filter(x=>/^(STOCK SHORTAGE|CHALLENGE COMPLETE):/.test(x));
 const other=notes.filter(x=>!urgent.includes(x)&&!/^(RIVAL EXPANSION|NEW ENTRANT|MARKET SHOCK):/.test(x));
 const tenders=[...regions,{id:'national',name:'National tenders'}].map(region=>{
  const items=results.filter(x=>x.region===region.id);return items.length?'<h3>'+esc(region.name)+'</h3>'+list(items.map(x=>x.text)):'';
 }).join('');
 const changes=progressNotes.length||results.length||other.length;
 const tax=r.corporationTax<=0||!r.corporationTax?'':'<p>Corporation tax: '+fmt(r.corporationTax)+'</p>';
 const tally='<dl class="d27-report-kpis">'+stat(r.profit<0?'Loss':r.corporationTax<=0||!r.corporationTax?'Profit':'Profit after tax',money(r.profit),r.profit<0?'bad':'good')+stat('Cash now',cash(c))+'</dl>';
 const moves='<h3>Pallet move results</h3><dl class="d27-report-moves">'+stat('Completed',num(r.handled)+' of '+num(r.demand))+stat('Not completed',num(missed),missed?'bad':'good')+'</dl>'+
  (r.missedMoveCharge?'<p class="d27-warning">Missed move charge: '+fmt(r.missedMoveCharge)+' ('+fmt(MISSED_MOVE_RATE)+' per move)</p>':'');
 const exceptions=(incidentCount?'<p class="d27-warning">'+num(incidentCount)+' safety incident'+(incidentCount===1?'':'s')+'. See details below.</p>':'')+
  urgent.map(x=>'<p class="d27-warning">'+esc(x.replace(/^STOCK SHORTAGE:/,'Stock shortage:').replace(/^CHALLENGE COMPLETE:/,'Challenge complete:'))+'</p>').join('')+
  (state.finished?'<p class="d27-warning">Your business is bankrupt.</p>':'');
 const why=d22Report(r,c);
 const moveDetails='<dl class="d27-report-lines">'+stat('Forecast pallet moves',num(r.forecast))+stat('Pallet move capacity',num(r.capacity))+'</dl>'+incidentSummary(r);
 const bids=tenders||'<p>No tender results this month.</p>';
 const changeDetails=(progressNotes.length?'<h3>Site changes</h3>'+list(progressNotes):'')+(other.length?'<h3>Market news</h3>'+list(other):'')+'<h3>Tender results by region</h3>'+bids;
 const range=skip?'<p>'+num(skip.count)+' month'+(skip.count===1?'':'s')+' advanced. '+(skip.interrupted?'Stopped because something needs attention.':skip.next?'Stopped at the next decision.':'No interruption.')+'</p>':'';
 d27Modal(monthName(r.month)+' results','<div class="d27-report">'+range+tally+tax+moves+exceptions+
  section('Profit details',why)+section('Moves and incidents',moveDetails)+section(changes?'Tenders, site changes and news':'Tenders and site changes',changeDetails)+'</div>',
  document.querySelector('#metrics .advance'),'Continue',state.careerResult&&r.month===state.careerResult.month?'d45HallResult(document.querySelector(&quot;#metrics .advance&quot;))':D32.news.length?'d32News(document.getElementById(&quot;metrics&quot;).lastElementChild)':'');
}
function d27Return(){
 d32Reset();
 if(d21SceneOrigin){d21BackToScene();return;}
 if(!selectedSite()&&state.player.sites.length){openMapSite(0,'office');window.scrollTo?.({top:0,behavior:'instant'});return;}
 goFromNav('office');
}
function d27Header(){
 const head=document.querySelector('header h1');head.textContent=tab==='office'?'Home':state.player.name;
 document.getElementById('headline').innerHTML=tab==='office'?'':d27Button('⌂ Return to Home','d27Return()',false,'quiet');
 document.getElementById('metrics').innerHTML=(tab==='office'?d27Button(D32.site?'‹ Back to region':D27.region?'− UK map':D27.map?'＋ Back to warehouse':'− Zoom out to region','d27Zoom()',false,'quiet').replace('<button ',D27.region&&!D32.site?'<button aria-label="− Zoom out to UK map" ':'<button '):'')+
   '<button type="button" class="d27-button quiet d39-reputation" aria-label="Customer reputation: '+d39ReputationLabel(state.player.rep)+'" onclick="d39Reputation(this)"><span aria-hidden="true">'+face(state.player.rep)+'</span></button>'+
   d27Button(state.finished?'Bankrupt':'Complete month','d27Complete(this)',state.finished,'advance');
 const names=[['office','Home'],['warehouse','Ops Office'],['market','Bids'],['investment','Invest'],['history','Finances'],['rivals','Rivals'],['people','People']];
 document.getElementById('tabs').innerHTML=names.map(([k,v])=>'<button aria-current="'+(tab===k?'page':'false')+'" class="'+(tab===k?'active':'')+'" id="d17-nav-'+k+'" onclick="'+(k==='office'?'d27Return()':"goFromNav(\'"+k+"\')")+'"><span>'+v+'</span></button>').join('');
}
function d39ReputationLabel(n){return n<=3?'Poor':n<=5?'Mixed':n<=8?'Good':'Excellent';}
function d39Reputation(source){
 d27Modal('Customer reputation','<p><strong>'+face(state.player.rep)+' '+d39ReputationLabel(state.player.rep)+'</strong></p><p>Reputation helps you compete for most contracts. Missing more than 7% of requested moves in a month lowers it. Delivering every requested move in every third month can improve it.</p>',source);
}
const D27_PINS=[['north',159,113,60,-9,133],['mid',177,185,62,-7,98],['south',218,242,54,7,99]];
function d27Zoom(){d32Zoom();}
function d27Territory(id){d32Region(id);}
function d27HomeSite(i){if(D27.modalOpen)d27Close(false);d32Reset();openMapSite(i,'office');document.getElementById('d27-home-title')?.focus({preventScroll:true});}
function d27Map(s){
 const outline=D27_OUTLINE;
 const map='<svg viewBox="0 0 425 329" class="d27-map-svg" aria-label="UK warehouse territories"><path d="'+outline+'" fill="#a6c6a7" stroke="#4f7961" stroke-width="2"/>'+
 D27_PINS.map(([id,x,y,dx,dy,w])=>{
  const pending=d40Pending(id),label=regionOf(id).name,n=d32Sites(id).length;
  return '<g role="button" tabindex="0" id="d27-map-'+id+'" aria-label="'+esc(label)+': '+n+' warehouses'+(pending?', your warehouse under construction':'')+'" data-d27-region="'+id+'"><path d="M'+x+' '+y+'l'+dx+' '+dy+'" stroke="#266454" stroke-width="2"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="'+(pending?'#f4ba59':n?'#166558':'#677a73')+'" stroke="white" stroke-width="2"/><rect x="'+(x+dx)+'" y="'+(y+dy-15)+'" width="'+w+'" height="32" rx="8" fill="#f8fff6" stroke="#276557" stroke-width="1.5"/><text x="'+(x+dx+w/2)+'" y="'+(y+dy+6)+'" text-anchor="middle">'+esc(label)+(pending?' ⚒':'')+'</text></g>';
 }).join('')+'</svg>';
 return '<section class="d27-home d27-map"><h2 id="d27-home-title" tabindex="-1">UK network</h2>'+map+'</section>';
}
function d27Home(){
 const s=selectedSite()||state.player.sites[0];
 if(D27.region){
  const e=D32.site&&d32Sites(D27.region).find(e=>e.key===D32.site&&!e.own);
  return e?d32RivalView(e):d32RegionView();
 }
 if(D27.map||!s)return d27Map(s);
 return '<section class="d27-home"><h2 id="d27-home-title" tabindex="-1">'+esc(s.name)+'</h2>'+
   d27Button(visualSceneMotion?'Pause motion':'Resume motion','visualSceneMotion=!visualSceneMotion;render()',false,'d27-motion')+
   warehouseGraphic(s,true)+'</section>';
}
function d27Heading(title,s){
 const options=regions.map(r=>'<optgroup label="'+esc(r.name)+'">'+(owned(state.player,r.id).map(x=>'<option value="'+esc(x.id)+'" '+(s===x?'selected':'')+'>'+esc(x.name)+'</option>').join('')||'<option value="region:'+r.id+'" '+(!s&&selected===r.id?'selected':'')+'>'+esc(r.name)+' · no site</option>')+'</optgroup>').join('');
 return '<div class="d27-title"><h2 id="d17-screen-title" tabindex="-1">'+title+'</h2><select aria-label="Choose a warehouse or territory" onchange="d21Choose(this.value)">'+options+'</select></div>';
}
function d27Capacity(s,roster,trucks){
 const m=state.month+1, p=d21Projection(s), ops=d21OpsModel(s,roster,trucks);
 const shifts=dot19ShiftPlan(p,m,roster,trucks);
 const handling=Math.round(shifts.reduce((n,x)=>n+x.workforce*ops.efficiency,0));
 const uneven=shifts.some(x=>x.dock>0&&x.workforce*ops.efficiency>x.dock)&&
   shifts.some(x=>x.dock>0&&x.workforce*ops.efficiency<x.dock);
 return {p,m,ops,handling,uneven,dock:DOT17Facilities.dockCapacity(p,roster.filter(n=>n>0).length),storage:d21Storage(s),booked:contracts(s,m).reduce((n,k)=>n+k.spaces,0)};
}
function d27Status(need,cap){
 return need>cap?['over','Breach']:need>0&&need>=cap*.9?['close','Close']:['safe','Safe'];
}
const d27Panel=(body,id='',extra='')=>'<section class="d27-panel '+extra+'"'+(id?' id="'+id+'"':'')+'>'+body+'</section>';
function d27OpsPanel(s){
 const d=d21Draft(s), {dock,handling,storage,booked,ops,uneven}=d27Capacity(s,d.roster,d.trucks);
 const amt=[...d.roster,d.trucks], live=[...dot19Roster(s),dot19TruckCount(s,state.month)], plan=[...dot19TargetRoster(s),dot19TruckTarget(s)];
 const unsaved=amt.some((x,i)=>x!==plan[i]),planned=plan.some((x,i)=>x!==live[i]);
 const warning=uneven&&ops.demand>ops.future&&ops.future<Math.min(dock,handling)?
  'Uneven shift staffing limits pallet moves. ':'';
 const metrics=[
  ['docks','Dock pallet moves',ops.demand,dock,'Receipt and despatch share the dock limit. Only staffed shifts count.'],
  ['handling','Pallet handling',ops.demand,ops.future,warning+'Usable capacity is the lower of dock capacity and what the crew and kit can handle on each shift. A receipt or despatch counts once. Per worker-hour: 6 manual, 11 forklift, 15 automated. These rates allow for internal handling work. Missed pallet moves cost '+fmt(MISSED_MOVE_RATE)+' each. Before dock limits, crew and kit could handle '+num(handling)+' moves.'],
  ['storage','Pallet storage',booked,storage,'Booked pallet spaces next month versus usable storage, including racking or projects due by then.']];
 const table='<table class="d27-table"><thead><tr><th scope="col">Measure</th><th scope="col">Forecast</th><th scope="col">Capacity</th><th scope="col">Status</th></tr></thead><tbody>'+metrics.map(([id,name,need,cap,help])=>{
   const [tone,label]=d27Status(need,cap);
   return '<tr><th scope="row"><span class="d27-with-info">'+name+d27Info(id,name,'<p>'+help+'</p>')+'</span></th><td>'+num(need)+'</td><td>'+num(cap)+'</td><td><span class="d27-chip '+tone+'">'+label+'</span></td></tr>';
 }).join('')+'</tbody></table>';
 const shifts=['Day shift','Late shift','Night shift','MHE trucks'];
 const rows='<div class="d27-roster d27-roster-head"><span>Resource</span><span>Now</span><span>Next</span><span>Adjust</span></div>'+amt.map((n,i)=>{
  const name=shifts[i], help=i===3?'Leased forklifts cost '+fmt(DOT19_OPS.lease)+' each per month. A forklift needs an operator and can work on more than one shift.':'Changes take effect next month when you save. A staffed shift unlocks dock time. Shift premiums are included in the labour cost shown.';
  return '<div class="d27-roster"'+(i===3?' id="d21-mhe"':'')+'><b class="d27-with-info">'+name+d27Info('shift'+i,name,'<p>'+help+'</p>')+'</b><strong>'+num(live[i])+'</strong><strong>'+num(n)+'</strong><div class="d27-step">'+[-1,1].map(dx=>'<button type="button" data-step="'+i+':'+dx+'" aria-label="'+(dx<0?'Reduce ':'Increase ')+name+'" onclick="d21OpsStep('+i+','+dx+')"'+d27Disabled(state.finished||(dx<0?!n:i!==3&&dot19Total(d.roster)>=150))+'>'+(dx<0?'−':'+')+'</button>').join('')+'</div></div>';
 }).join('');
 return d42Notice()+'<div class="d35-capacity"><h3 id="d15-operations">Capacity next month</h3>'+d27Panel(table)+'</div>'+
   '<div class="d30-mood-head"><h3>People &amp; equipment</h3>'+d30Mood(s)+d27Info('mood','Workforce mood','<p>Mood affects how many pallet moves your team can complete. A good operations manager and better staff welfare help sustain it. Without an operations manager, mood cannot rise above Steady. Changes in mood at month-end affect the next month’s capacity.</p>')+'</div>'+d27Panel(rows+'<div class="d27-cost"><span>Labour + trucks / month</span><strong>'+fmt(ops.plannedCost)+'</strong></div>'+
   d27Button(unsaved?'Save for next month':planned?'Plan saved for next month':'No changes to save','d21ApplyOps()',!unsaved||state.finished,'wide'));
}
function d27BlobIcons(occ,auto){
 const robot='<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M8 4V2M6.8 2h2.4M3 7H1.8m12.4 0H13M5 5h6a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="6" cy="8.8" r=".8" fill="currentColor"/><circle cx="10" cy="8.8" r=".8" fill="currentColor"/></svg>';
 return '<span class="d27-indicators" role="img" aria-label="'+Math.round(occ*100)+' percent booked, '+Math.round(auto*100)+' percent automated">'+
 Array.from({length:10},(_,i)=>{const automated=i<Math.round(auto*10);return '<i class="'+(i<Math.min(10,Math.round(occ*10))?'gold':'')+' '+(automated?'auto':'')+'">'+(automated?robot:'')+'</i>';}).join('')+'</span>';
}
function d27Ops(){
 const s=selectedSite();if(!s)return d27Heading('Ops Office',s)+d27Panel('<p>No warehouse in this territory.</p>'+d27Button('Explore opening a site',"goFromNav(\'investment\')"));
 const staff=[['d15-staff','ops'],['d21-site-stock','stock'],['d21-site-safety','safety']];
 const occ=siteSpace(s)?occupancy(s)/siteSpace(s):0, auto=dot19Lanes(s,state.month).length/s.sections;
 return d27Heading('Ops Office',s)+'<section id="d21-plan" tabindex="-1">'+d27OpsPanel(s)+'</section><h3>Site managers</h3>'+
 d27Panel(staff.map(([id,role])=>{
   const def=DOT30People.roles[role], n=DOT30People.team(s).filter(x=>x.role===role).length;
   return '<div class="d27-role d30-role-row" id="'+id+'"><b class="d27-with-info">'+esc(def.name)+d27Info('role-'+role,def.name,'<p>'+esc(def.info)+'</p>')+'</b><strong>'+(n?n+' in post':'Vacant')+'</strong>'+
    d27Button(n?'View team':'Recruit',"d30PeopleOpen('"+role+"',"+!!n+")",false,'quiet')+'</div>';
 }).join(''))+
 '<h3>Warehouse operations</h3>'+d27Panel('<div id="d21-stock-levels" class="d27-blobs"><b>Storage &amp; automation</b>'+d27Info('blobs','Storage and automation','<p>Gold shows storage booked: '+num(occupancy(s))+' of '+num(siteSpace(s))+' pallet spaces. A ring shows automation: '+num(dot19Lanes(s,state.month).length)+' of '+num(s.sections)+' sections.</p>'+d27Button('Rename warehouse','d27Close(false);renameSite()',state.finished,'quiet'))+
 d27BlobIcons(occ,auto)+'</div>');
}
function d27Investment(){
 const s=selectedSite(), c=state.player, r=regionOf(selected);
 const active=!s&&D21.upgrade!=='bank'?'expansion':D21.upgrade;
 const categories=[['storage','Racking &amp; docks'],['expansion','Expansion'],['improvement','Improvement'],['flow','Automation'],['risk','Fire protection'],['bank','Borrowing'],['welfare','Welfare']];
 let html=d27Heading('Invest',s)+'<div class="d27-menu" aria-label="Investment options">'+categories.map(([k,label])=>'<button type="button" data-d27-invest="'+k+'" aria-pressed="'+(active===k)+'"'+(!s&&!['expansion','bank'].includes(k)?' disabled':'')+' onclick="d27Upgrade(\''+k+'\')">'+label+'</button>').join('')+'</div>'+
   '<div class="d27-cost d27-cash"><b>Cash available</b><strong>'+cash(c)+'</strong></div>';
 if(D21.upgrade==='bank')return html+d27Bank();
 if(D21.upgrade==='welfare'&&s)return html+d31WelfareInvest(s);
 if(D21.upgrade==='expansion'||!s){
  html+=d46ExpansionView(s,r.id);
 }else html+='<div id="d15-investment"><div id="d21-upgrade">'+d27Orders(s)+'</div></div>';
 return html+(s?.projects.length?d27Panel('<div class="d27-with-info"><h3 id="d15-projects">Work in progress · '+s.projects.length+'</h3></div>'+s.projects.map((p,i)=>'<div class="d27-project"><b>'+esc(p.type==='CI'?'Continuous improvement programme':p.type)+'</b><span>'+num(p.remaining)+' '+(p.remaining===1?'month':'months')+'</span>'+d27Button('Cancel','cancelProject('+i+')',p.mortgaged||p.type==='Replacement','quiet')+'</div>').join('')):'<div id="d15-projects"></div>');
}
function d27Upgrade(k){
 if(!['storage','flow','risk','bank','welfare','improvement','expansion'].includes(k))return;
 D21.upgrade=k; render();document.querySelector('[data-d27-invest="'+k+'"]')?.focus({preventScroll:true});
}
function d27Buy(title,price,lead,impact,action,disabled,id,help,extra='',label='',anchor=''){
 return d27Panel('<div class="d27-with-info"><h3>'+esc(title)+'</h3>'+d27Info(id,title,'<p>'+esc(help)+'</p>')+'</div>'+
 '<div class="d27-buy-numbers"><strong>'+price+'</strong><b>'+lead+'</b></div>'+extra+
 '<div class="d35-buy-foot"><p class="d27-effect">'+impact+'</p>'+d27Button(label||'Buy '+esc(title.toLowerCase()),action,disabled,'wide')+'</div>',anchor,'d27-buy');
}
function d31WelfareInvest(s){
 const c=state.player, active=DOT31Welfare.installed(s);
 const stateText=active?'On site: '+active.name:'No canteen installed';
 return '<section id="d31-welfare" tabindex="-1" aria-label="Staff welfare">'+d27Panel('<div class="d27-cost"><b>'+esc(stateText)+'</b>'+d27Info('welfare','Staff welfare','<p>Canteens can lift workforce mood as soon as they open and soften a drop caused by poor management. They do not replace good management.</p>')+'</div>')+
  DOT31Welfare.options.map(o=>{
   const q=DOT31Welfare.quote(s,o.id), installed=active?.id===o.id;
   if(!q)return installed?d27Panel('<div class="d27-cost"><b>'+esc(o.name)+'</b><span class="d27-chip safe">In use</span></div><p class="d27-effect">'+esc(o.features)+'</p>'):'';
   const note=q.credit?'Includes '+fmt(q.credit)+' reuse credit.':'No earlier tier required.';
   return d27Buy(o.name,fmt(q.cost),'Immediate',esc(o.features),'d31WelfareConfirm(this,'+o.id+')',state.finished||c.cash<q.cost,
    'welfare'+o.id,o.benefit+' '+note,q.credit?'<p class="d27-effect">'+esc(note)+'</p>':'',
    (active?'Upgrade to ':'Buy ')+o.name.toLowerCase());
  }).join('')+'</section>';
}
function d31WelfareConfirm(source,id){
 const s=selectedSite(),q=DOT31Welfare.quote(s,id);if(!q||state.finished||state.player.cash<q.cost)return;
 d27Modal(q.next.name,'<p><b>'+fmt(q.cost)+'</b> · opens immediately. '+esc(q.next.benefit)+'</p>'+
  d27Button('Confirm welfare purchase','d31WelfareBuy('+id+')',false,'wide'),source);
}
function d31WelfareBuy(id){
 const s=selectedSite(),q=DOT31Welfare.buy(state,s,id);if(!q)return;
 state.log.unshift('WELFARE: '+q.next.name+' opened at '+s.name+' for '+fmt(q.cost)+'.');
 d27Close(false);save();render();document.getElementById('d31-welfare')?.focus({preventScroll:true});
}
function d27Orders(s){
 const c=state.player, off=(cost)=>state.finished||c.cash<cost, group=D21.upgrade;
 if(group==='storage'){
  const rackLimit=Math.max(0,Math.min(s.sections*9-s.racks-s.projects.filter(p=>p.type==='Racking').length,Math.floor(c.cash/C.rack)));
  const qty=Math.min(D21.racks??1,rackLimit), before=d21Storage(s), ready=d21Storage(s,Array.from({length:qty},()=>({type:'Racking',remaining:1})));
  const step='<div class="d27-cost"><span>Packages</span><div class="d27-step">'+d27Button('−','d27RackStep(-1)',qty<=1||state.finished,'quiet')+'<b>'+qty+'</b>'+d27Button('+','d27RackStep(1)',qty>=rackLimit||state.finished,'quiet')+'</div></div>';
  const faq='Each package adds 250 pallet spaces before automation. Racking does not increase pallet move capacity. '+(!qty?(c.cash<C.rack?'Not enough cash.':'No room for more racking.'):'Cash after purchase: '+fmt(c.cash-qty*C.rack)+'.');
  const quote=DOT17Facilities.quote(s,DOT17Facilities.DOCK), roster=dot19TargetRoster(s,state.month+1), shifts=roster.filter(n=>n>0).length;
  const base=d21Projection(s), added=d21Projection(s,[{type:DOT17Facilities.DOCK,remaining:1}]);
  const dockEffect=quote.available?'Dock moves / month: '+num(DOT17Facilities.dockCapacity(base,shifts))+' → '+num(DOT17Facilities.dockCapacity(added,shifts)):'Dock doors ready: '+num(DOT17Facilities.doorCount(s));
  const doorLine='<div class="d27-cost"><span>Dock doors ready</span><strong>'+num(DOT17Facilities.doorCount(s))+'</strong></div>';
  return d27Buy('Racking package',fmt((qty||1)*C.rack),'1 month','Pallet spaces: '+num(before)+' → '+num(ready),'d21ApplyRacks()',!qty||off(qty*C.rack),'rack',faq,step,'Buy racking')+
   d27Buy('Dock door',fmt(quote.cost),'1 month',dockEffect,"orderWarehouseFacility(\'dock\')",!quote.available||off(quote.cost),'buydock',
   (!quote.available?(quote.queued?'A dock door is on order. ':'No spare dock positions. '):'')+'Extra dock capacity is based on the saved staffing plan. Labour can still limit output.',doorLine, 'Buy dock door','d17-facilities');
 }
 if(group==='improvement'){
  const ci=dot19CIAvailable(s,state.month),cost=ciCost(s);
  return d27Buy('Continuous improvement programme',fmt(cost),'3 months','1–8% productivity gain','startCI()',!ci||off(cost),'ci','At least 24 months between projects; maximum three per warehouse. Used: '+dot19CICount(s)+'.');
 }
 if(group==='flow'){
  const lane=newAutomationSection(s);
  return d27Buy('Automation',fmt(C.auto),'3 months',lane===undefined?'No eligible section':'+30% storage in section '+(lane+1),'automate()',lane===undefined||off(C.auto),'automation','One staffed automation lane can handle up to 15 pallet receipts or despatches per hour. Staffing and docks still limit site capacity.','',null,'d21-upgrade-automation')+
  (s.automationAssets.length?d27Panel('<h3>Replace automation</h3>'+s.automationAssets.map(a=>'<div class="d27-project"><b>Section '+(a.section+1)+'</b><span>Ends '+esc(monthName(a.expires))+'</span>'+d27Button('Replace','replaceAutomation('+a.section+')',state.finished,'quiet')+'</div>').join('')):'');
 }
 return [DOT20Fire.WATER,DOT20Fire.ROOF,DOT20Fire.RACK].map((type,i)=>{
  const q=DOT20Fire.quote(s,type), key=['water','roof','rack'][i], action=['tank','roof','rack'][i];
  const effects=['Water supply for sprinklers','Less fire damage','Less damage to racked stock'];
  return d27Buy(type,fmt(q.cost),q.months+' '+(q.months===1?'month':'months'),esc(!q.available&&q.reason?q.reason:effects[i]),"orderFireProtection(\'"+action+"\')",!q.available||off(q.cost),'fire'+i,
   effects[i]+'. Sprinklers reduce damage, not the chance of a fire. '+(q.reason||''),'',null,'d21-upgrade-'+key);
 }).join('');
}
function d27RackStep(dx){
 const s=selectedSite();if(!s||state.finished)return;
 const cap=Math.min(s.sections*9-s.racks-s.projects.filter(p=>p.type==='Racking').length,Math.floor(state.player.cash/C.rack));
 D21.racks=clamp(Math.min(D21.racks??1,cap)+dx,1,Math.max(1,cap));render();
 document.querySelector('#d21-upgrade .d27-step button:'+(dx<0?'first':'last')+'-child')?.focus({preventScroll:true});
}
function d27Bank(){
 const c=state.player,q=v18LoanOffer(c), starter=d26StarterOffer(c), dead=state.finished;
 const line=(label,value)=>'<div class="d27-cost"><span>'+label+'</span><strong>'+value+'</strong></div>';
 return d27Panel('<div class="d27-with-info"><h3>Borrow</h3>'+d27Info('loans','Borrowing','<p>8% annual rate, charged monthly. New loans run for 36 months. Business loan limits are based on eligible assets and the ability to repay.</p><p>Starter loans are free-play only: £25,000 at opening, up to £75,000 after three completed months, within the first year. Repaying does not restore the allowance. Business loans including starter debt are capped at £350,000. Total debt, including mortgages, is capped at £2 million.</p>')+'</div>'+
  (d26FreePlay()?line('Starter loan available',fmt(starter.available))+(starter.explanation?'<p class="d27-bank-note">'+esc(starter.explanation)+'</p>':'')+d27Button('Borrow '+fmt(Math.min(starter.available,V18.drawStep)||V18.drawStep)+' starter cash','d26BorrowStarter()',dead||!starter.available,'wide'):'')+
  line('Business credit available',fmt(q.available))+line('Room under total debt limit',fmt(q.overallRoom))+(q.explanation?'<p class="d27-bank-note">'+esc(q.explanation)+'</p>':'')+d27Button('Borrow '+fmt(Math.min(q.available,V18.drawStep)||V18.drawStep),'borrow()',dead||!q.available,'wide'),'','d27-buy')+
 d27Panel('<div class="d27-with-info"><h3>Repay</h3>'+d27Info('repay','Repayment','<p>Repay up to £25,000 from available cash. Any scheduled loan repayments continue until the balance is cleared.</p>')+'</div>'+
  line('Loan balance',fmt(c.debt))+d27Button('Repay up to £25,000','repay()',dead||c.debt<=0||c.cash<=0,'wide'),'','d27-buy')+
 (c.loans||[]).filter(l=>l.purpose==='new-site').map(l=>d27Panel('<div class="d27-with-info"><h3>'+esc(regionOf(l.region).name)+' site mortgage</h3></div>'+
  d27Numbers([['Balance',fmt(l.balance)],['Payment / month',fmt(Math.min(l.payment,l.balance+loanRound(l.balance*l.rate)))],['Months left',num(l.months)]]),'','d27-buy')).join('');
}
let d46ExpansionRegion=null;
function d46ChooseExpansionRegion(value){
 if(!regions.some(r=>r.id===value&&!owned(state.player,value).length))return;
 d46ExpansionRegion=value;if(!selectedSite()){selected=value;selectedSiteId=null;}render();document.getElementById('d46-growth-region')?.focus({preventScroll:true});
}
function d46ExpansionView(site,current){
 const unopened=regions.filter(r=>!owned(state.player,r.id).length);
 const chosen=unopened.find(r=>r.id===(!site?current:d46ExpansionRegion))||unopened[0];
 const extension=site?'<h3>Extend this warehouse</h3>'+d27Expansion(site):'';
 const newSite=chosen?'<h3>Open a warehouse in another region</h3>'+d27Panel('<label for="d46-growth-region">Region</label><select id="d46-growth-region" onchange="d46ChooseExpansionRegion(this.value)">'+
  unopened.map(r=>'<option value="'+r.id+'" '+(r===chosen?'selected':'')+'>'+esc(r.name)+(d40Pending(r.id)?' (under construction)':'')+'</option>').join('')+'</select>')+d40Invest(chosen.id):'';
 return '<section id="d46-expansion" aria-label="Warehouse expansion">'+extension+newSite+'</section>';
}
function d27Expansion(s){
 const c=state.player, q=d26FreePlay()?d26MortgageOffer(s):null, busy=s.projects.some(p=>p.type==='Expansion');
 return d27Buy('Site expansion',fmt(V18.extensionCost),EXPANSION_MONTHS+' months','+25,000 sq ft and one dock door','expand()',state.finished||busy||c.cash<V18.extensionCost,'extension','Cash purchase. Extra racking is separate. Monthly running costs increase by '+fmt(playerSiteOverhead({...s,sections:s.sections+1})-playerSiteOverhead(s))+'.',
  d27Button('View estimated cost and impact',"investmentForecast('Expansion')",false,'wide quiet')+(q?'<div class="d27-cost"><b>25-year mortgage</b>'+d27Info('mortgage','Extension mortgage','<p>'+fmt(q.deposit)+' deposit, about '+fmt(q.payment)+'/month over 25 years. You need 7 profitable months out of 9, including the last 2. Keep enough cash for the deposit and operating reserve. Recurring earnings must cover all loan payments by at least 1.5×.</p>'+(q.reasons.length?'<ul>'+q.reasons.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul>':'') )+'</div>'+
  d27Button('Use extension mortgage','d26ConfirmMortgage()',!q.available,'wide quiet'):''),'Buy extension','d21-site-expansion');
}
function d27PopupScene(index,key,source){
 const s=state.player.sites[index], route=d21SceneRoutes[key];if(!s||!route)return;
 const forecastMoves=forecast(s), cap=siteCapacity(s,managementPenalty(state.player,s));
 const construction={'tank-works':['Tank and pumps','Sprinklers'],'works-racking':['Racking'],'works-automation':['Automation','Replacement'],'works-dock':['Dock door'],'works-roof':['Roof sprinklers','Sprinklers'],'works-rack-fire':['In-rack sprinklers'],'works-expansion':['Expansion']}[key];
 if(construction){
  const queued=s.projects.filter(p=>p.remaining>0&&construction.includes(p.type));
  if(!queued.length)return;
  const next=Math.min(...queued.map(p=>p.remaining));
  const title=queued[0].type==='Replacement'?'Automation replacement':construction[0];
  return d27Modal(title,'<div class="d27-cost"><span>Status</span><strong>Under construction</strong></div><div class="d27-cost"><span>Months left</span><strong>'+num(next)+'</strong></div>'+d27Button('View in Invest',"d27SceneGo("+index+",'"+key+"')",false,'wide'),source);
 }
 const entry={
  docks:['Dock doors','Forecast pallet moves',forecastMoves,'Dock capacity',DOT17Facilities.dockCapacity(s,dot19ShiftCount(s))],
  handling:['Pallet handling','Forecast pallet moves',forecastMoves,'Handling capacity',cap],
  storage:['Pallet storage','Pallet spaces booked',occupancy(s),'Storage capacity',siteSpace(s)],
  'stock-levels':['Pallet storage','Pallet spaces booked',occupancy(s),'Storage capacity',siteSpace(s)],
  mhe:['MHE trucks','In service',dot19TruckCount(s,state.month),'Next month',dot19TruckTarget(s,state.month+1)],
  operations:['Ops managers','In post',s.managers||0,'Required',Math.floor(s.staff/10)],
  management:['Site team','Staff',s.staff,'Ops managers',s.managers||0],
  stock:['Stock manager','In post',s.stockController?'Yes':'No'],
  safety:['H&S manager','In post',s.hs?'Yes':'No'],
  tank:['Tank and pumps','Ready',DOT20Fire.view(s).water?'Yes':'No'],roof:['Roof sprinklers','Protection',DOT20Fire.view(s).roof?'Fitted':'Not fitted'],
  'rack-fire':['In-rack sprinklers','Protection',DOT20Fire.view(s).rack?'Fitted':'Not fitted'],
  welfare:['Staff welfare','Ready to use',DOT31Welfare.installed(s)?.name||'None'],
  automation:['Automation','Sections equipped',dot19Lanes(s,state.month).length],
  expansion:['Expansion','Warehouse sections',s.sections],projects:['Site work','Projects in progress',s.projects.length]
 }[key]||['Warehouse'];
 const row=(k,v)=>k?'<div class="d27-cost"><span>'+esc(k)+'</span><strong>'+(typeof v==='number'?num(v):esc(v))+'</strong></div>':'';
 const status=['docks','handling','storage','stock-levels'].includes(key)?d27Status(entry[2],entry[4]):null;
 const links=d27Button('View in '+(route[0]==='warehouse'?'Ops Office':'Invest'),'d27SceneGo('+index+',\''+key+'\')',false,'wide')+
  (key==='docks'||key==='storage'?d27Button('View in Ops Office','d27SceneGo('+index+',\''+(key==='docks'?'handling':'stock-levels')+'\')',false,'wide quiet'):'');
 d27Modal(entry[0],row(entry[1],entry[2])+row(entry[3],entry[4])+(status?'<b class="d27-chip '+status[0]+'">'+status[1]+'</b>':'')+links,source);
}
function d27SceneGo(index,key){const source=D27.modalFocus;d27Close(false);if(source)d21OpenSceneSection(index,key,source);}
function d27Rivals(){
 const firms=all().filter(c=>!c.bankrupt), idx=firm=>firm===state.player?'player':firm.name;
 const defaultRival=firms.find(c=>c!==state.player&&c.sites.some(s=>s.region===selected))||firms.find(c=>c!==state.player);
 const picks=[firms.find(c=>idx(c)===D27.pair[0])||state.player,firms.find(c=>idx(c)===D27.pair[1])||defaultRival];
 const cells=picks.map((c,i)=>'<div><select aria-label="'+(i?'Second operator':'First operator')+'" onchange="D27.pair['+i+']=this.value;render();document.querySelectorAll(\'.d27-compare select\')['+i+']?.focus()">'+firms.map(f=>'<option value="'+esc(idx(f))+'" '+(c===f?'selected':'')+'>'+esc(f===state.player?'You: '+f.name:f.name)+'</option>').join('')+'</select><b class="d27-operator-name">'+esc(c===state.player?'You · '+c.name:c?.name||'No rival')+'</b><span>'+esc(c?.ai?d23Type(c).label:'Your business')+'</span></div>');
 const metric=(label,fn)=>'<tr><th scope="row">'+label+'</th>'+picks.map(c=>'<td>'+(c?fn(c):'—')+'</td>').join('')+'</tr>';
 const table='<table class="d27-table d27-compare-table"><thead><tr><th scope="col">Measure</th><th scope="col">'+cells[0]+'</th><th scope="col">'+cells[1]+'</th></tr></thead><tbody>'+
 metric('Sites',c=>num(c.sites.length))+
 metric('Pallet spaces booked',c=>num(total(c,occupancy))+' / '+num(total(c,siteSpace)))+
 metric('Last month’s profit',c=>c.last?money(c.last.profit):'No results yet')+
 metric('Cash',c=>cash(c))+'</tbody></table>';
 return '<div class="d27-title"><h2 id="d17-screen-title" tabindex="-1">Rivals</h2></div>'+d32PublicRivals()+d27Panel('<h3>Compare operators</h3>'+table,'','d27-compare')+
  '<details class="d27-more"><summary>All operators &amp; investments</summary>'+d23PublicRivals()+rivalsView()+'</details>';
}
function d27Render(){
 const view=document.getElementById('view');
 D27.info.clear();document.body?.setAttribute('data-d27',tab);
 d27Header();
 const fn={office:d27Home,warehouse:d27Ops,investment:d27Investment,market:d27Bids,history:d27Finances,rivals:d27Rivals,people:d30PeopleScreen}[tab];
 view.innerHTML=fn();D21.renderedTab=tab;
}

const D27_OUTLINE='M95.2 201.3 L79.0 195.4 L65.7 195.8 L70.1 180.2 L65.7 164.7 L83.7 163.5 L106.8 181.4 L95.2 201.3 Z M162.0 214.8 L165.2 197.9 L150.5 179.7 L124.4 174.6 L119.2 166.7 L127.0 153.8 L120.0 145.8 L108.4 159.5 L107.1 131.5 L96.3 116.7 L104.1 86.8 L120.8 63.2 L138.0 65.5 L163.9 63.1 L140.9 94.5 L162.8 90.5 L186.4 90.6 L180.8 114.3 L161.4 140.3 L183.7 142.1 L204.5 179.4 L219.2 184.0 L232.5 217.1 L238.6 228.5 L264.7 234.1 L262.0 252.6 L251.1 261.1 L259.7 276.1 L240.3 291.3 L211.6 291.0 L175.0 299.0 L164.9 293.3 L150.7 306.9 L130.8 303.6 L115.7 314.7 L104.3 308.9 L135.8 278.4 L155.1 272.1 L121.3 267.3 L115.3 255.7 L137.7 246.8 L125.9 231.1 L130.0 212.1 L162.0 214.8 Z';

/* Portrait commercial desks: the decision is visible; the rules are opt-in. */
const d27DeskTitle=(name,help='')=>'<div class="d27-title"><h2 id="d17-screen-title" tabindex="-1">'+name+'</h2>'+help+'</div>';
const d27Choice=(label,action,on,id='')=>'<button type="button"'+(id?' id="'+id+'"':'')+' aria-pressed="'+on+'" onclick="'+action+'">'+label+'</button>';
const d27Numbers=rows=>'<dl class="d27-number-strip">'+rows.map(([l,v])=>'<div><dt>'+l+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
function d27BidView(k){if(!['all','fit','spot','mine'].includes(k))return;D27.bidView=k;D35.page=0;render();document.getElementById('d27-bid-'+k)?.focus({preventScroll:true});}
const D38_PHASE={
 steady:['Steady','New regional tenders are near normal levels.'],
 boom:['Boom','Expect more new regional tenders, bigger large jobs and higher bid budgets.'],
 bust:['Recession','As the downturn deepens, expect fewer new regional tenders, smaller large jobs and tighter bid budgets.'],
 recovery:['Recovery','New regional tenders and bid budgets are recovering, but remain below normal.']
};
function d38EconomyBadge(){
 const [phase]=D38_PHASE[state.economy?.phase]||D38_PHASE.steady;
 return '<div class="d38-economy">'+d27Button('UK economy: '+phase+' <span aria-hidden="true">ⓘ</span>','d38EconomyInfo(this)',false,'quiet')+'</div>';
}
function d38EconomyInfo(source){
 const [phase,detail]=D38_PHASE[state.economy?.phase]||D38_PHASE.steady;
 d27Modal('UK economy: '+phase,'<p>'+detail+'</p><p>Existing contract rates stay fixed. In a recession, customers may request fewer pallet moves than your booked forecast. Missed-move charges only apply to moves actually requested but not completed.</p>',source);
}
function d27Bids(){
 if(D34.tab==='national'&&d34Unlocked())return d34Board();
 const c=state.player,help=d27Info('bids-help','How Bids works','<p>Storage is priced per pallet per month. One pallet received or despatched counts as one move. The storage filter checks storage only, not staff or docks. Storage must be ready when the bid is awarded. The game checks for overlapping contracts and charges £8 per excess space only in months when active contracts exceed site capacity. Room left assumes you win just that bid and uses the saved staffing and equipment plan. Estimates are at forecast volumes, not guarantees.</p><p>Price and reputation affect normal awards; trial contracts are ranked by price. Enter your own prices, or set default rates to reuse on regional tenders. Check your costs in Finances before bidding. One-month jobs do not renew.</p>');
 const guide=d22Guide();
 const guideCard=guide?d27Panel('<div class="d27-with-info"><b>The First Contract</b>'+d27Info('first-contract','The First Contract',guide.replaceAll('onclick="','onclick="d27Close(false);'))+'</div>','','d27-guide-card'):'';
 d35Sync();const filtered=d35Regional();
 D35.page=clamp(D35.page,0,Math.max(0,Math.ceil(filtered.length/3)-1));
 const tiles=filtered.slice(D35.page*3,(D35.page+1)*3).map(t=>{
  const i=state.tenders.indexOf(t), b=state.bids[t.id], fit=availableSite(c,t), forecast=b?t.spaces*b.storage+t.moves*b.handling:null;
  const tone=b?'safe':fit?'safe':'close';
  const status=b?'Bid sent':fit?'Storage fits':owned(c,t.region).length?'Short on space':'No depot';
  return d27Panel('<div class="d27-tender-title"><div><h3>'+esc(d26TenderName(t))+'</h3><span>'+esc(regionOf(t.region).name)+' · '+esc(monthName(t.start))+' · '+num(t.term)+' '+(t.term===1?'month':'months')+'</span></div>'+
   '<span class="d27-chip '+tone+'">'+status+'</span></div>'+(t.spot?'<span class="d27-spot spot-badge">One-month storage job</span>':'')+
   d45BidSpace(t)+(forecast===null?'':d27Numbers([['Est. revenue / month',fmt(forecast)]]))+
   '<div class="d27-decision-actions">'+d35Pin(t,i)+d27Info('fit'+i,'Storage fit for '+d26TenderName(t),d22FitHtml(t))+
   d27Button(b?'Review bid':fit?'Place bid':'View tender','d27Tender('+i+',this)',false,fit&&!b?'':'quiet')+'</div>','d27-tender-'+i,'d27-tender');
 }).join('');
 return '<div class="d27-commercial">'+d27DeskTitle('UK customer tenders',help)+d38EconomyBadge()+d34Nav()+guideCard+
 '<nav class="d27-choice" aria-label="Filter tenders">'+[['all','All'],['fit','Storage fits'],['spot','Spot hire'],['mine','My bids']].map(([k,l])=>d27Choice(l,"d27BidView(\'"+k+"\')",D27.bidView===k,'d27-bid-'+k)).join('')+'</nav>'+
 '<div class="d27-decision-actions d27-bids-tools">'+d27Button('Compare ('+num(D35.shortlist.size)+')','d35Compare(this)',!D35.shortlist.size,'quiet')+d27Button('Default rates','d27BidDefaults(this)',state.finished,'quiet')+d27Button('Bid all at default rates','d27BidAll(this)',state.finished,'quiet')+'</div>'+
 d35Pager(filtered.length)+(tiles||d27Panel('<p>'+(D27.bidView==='mine'?'You have not placed any bids this month.':'No tenders match this filter.')+'</p>','','d27-empty'))+'</div>';
}
const D27_MAX_BID_RATE=1000;
function d27RateValue(id){
 const raw=document.getElementById(id)?.value.trim();
 if(!raw)return NaN;
 const n=Number(raw);
 return Number.isFinite(n)&&n>=0&&n<=D27_MAX_BID_RATE?Math.round(n*100)/100:NaN;
}
function d27RatePairOK(p){
 return !!p&&[p.storage,p.handling].every(n=>Number.isFinite(n)&&n>=0&&n<=D27_MAX_BID_RATE);
}
function d27RegionalRates(id){
 return {storage:d27RateValue('s-'+id),handling:d27RateValue('h-'+id)};
}
function d27BidDefaults(source){
 const rates=state.bidDefaults;
 const field=(key,label)=>'<label>'+label+'<input type="number" id="d27-default-'+key+'" inputmode="decimal" min="0" max="'+D27_MAX_BID_RATE+'" step="any" value="'+(d27RatePairOK(rates)?rates[key]:'')+'" oninput="d27DefaultCheck()" required></label>';
 d27Modal('Default rates','<p>Set your own prices to reuse on regional tenders. Existing bids and contracts won’t change.</p><div class="d27-quote-fields">'+
  field('storage','Storage (£ / pallet / month)')+field('handling','Pallet move (£ / move)')+'</div>'+
  d27Button('Save default rates','d27SaveDefaults()',!d27RatePairOK(rates),'wide').replace('<button ','<button id="d27-default-save" '),source);
}
function d27ReadDefaults(){
 return {storage:d27RateValue('d27-default-storage'),handling:d27RateValue('d27-default-handling')};
}
function d27DefaultCheck(){
 const button=document.getElementById('d27-default-save');
 if(button)button.disabled=!d27RatePairOK(d27ReadDefaults());
}
function d27SaveDefaults(){const rates=d27ReadDefaults();if(d27RatePairOK(rates))return setBidDefaults(rates);}
function d27BulkTenders(g){
 return g.tenders.filter(t=>!t.national&&!g.bids[t.id]&&availableSite(g.player,t));
}
function d27BidAll(source){
 const rates=state.bidDefaults;
 if(!d27RatePairOK(rates)){d27BidDefaults(source);return;}
 const count=d27BulkTenders(state).length;
 d27Modal('Bid all at default rates?',count?'<p>Submit '+num(count)+' new regional bid'+(count===1?'':'s')+' where storage fits. Each uses £'+rates.storage+' per pallet per month and £'+rates.handling+' per move. Existing bids stay as they are. Bidding does not reserve capacity.</p>'+
  d27Button('Submit default bids','bidAll()',false,'wide'):'<p>No unbid regional tenders fit your available storage. National tenders need a site split and are bid separately.</p>',source);
}
function d27UseDefaults(i){
 const t=state.tenders[i],r=state.bidDefaults;
 if(!t||t.national||!d27RatePairOK(r))return;
 const space=document.getElementById('s-'+t.id),moves=document.getElementById('h-'+t.id);
 if(space&&moves){space.value=String(r.storage);moves.value=String(r.handling);d27Quote(space);}
}
function d27Tender(i,source){
 const t=state.tenders[i];if(!t)return;if(t.national){d34View(i,source);return;}
 const id=esc(t.id), c=state.player,fit=availableSite(c,t),b=state.bids[t.id];
 const detail=d27Numbers([['Starts',esc(monthName(t.start))],['Term',num(t.term)+' '+(t.term===1?'month':'months')]]);
 const markup=b?d27Numbers([['Your storage price','£'+b.storage],['Your move price','£'+b.handling],['Est. revenue / month',fmt(t.spaces*b.storage+t.moves*b.handling)]])+
  d27Button('Withdraw bid','d27FinishBid('+i+',true)',state.finished,'quiet wide'):
  fit?'<div class="d27-quote-fields"><label>Storage (£ / pallet / month)<input type="number" id="s-'+id+'" inputmode="decimal" min="0" max="'+D27_MAX_BID_RATE+'" step="any" required oninput="d27Quote(this)"></label>'+
  '<label>Pallet move (£ / move)<input type="number" id="h-'+id+'" inputmode="decimal" min="0" max="'+D27_MAX_BID_RATE+'" step="any" required oninput="d27Quote(this)"></label></div>'+
  (d27RatePairOK(state.bidDefaults)?d27Button('Use default rates','d27UseDefaults('+i+')',false,'quiet'):'')+
  '<p class="d27-estimate" id="q-'+id+'" role="status">Enter both rates to see your estimate.</p>'+
  d27Button('Submit bid','d27FinishBid('+i+',false)',true,'wide').replace('<button ','<button id="d27-submit-'+id+'" '):
  '<p class="d27-warning">'+esc(d22Fit(t).label)+'</p>';
 d27Modal(d26TenderName(t),'<div class="d27-tender-popup">'+detail+d45BidSpace(t)+markup+'</div>',source);
}
function d27Quote(input){
 const id=input.id.slice(2),t=state.tenders.find(t=>t.id===id);if(!t)return;
 const prices=d27RegionalRates(id),valid=d27RatePairOK(prices);
 const estimate=document.getElementById('q-'+id),submit=document.getElementById('d27-submit-'+id);
 if(estimate)estimate.textContent=valid?'Est. '+fmt(t.spaces*prices.storage+t.moves*prices.handling)+' / month':d27RateHint('s-'+id,'h-'+id);
 if(submit)submit.disabled=state.finished||!valid;
}
function d27RateHint(...ids){
 const hasBad=ids.some(id=>{
  const input=document.getElementById(id);
  return input?.validity?.badInput||input?.value.trim()&&!Number.isFinite(d27RateValue(id));
 });
 return hasBad?'Enter rates from £0 to £'+D27_MAX_BID_RATE.toLocaleString('en-GB')+'.':'Enter both rates to see your estimate.';
}
function d27FinishBid(i,withdraw){
 const t=state.tenders[i];if(!t||state.finished)return;
 if(withdraw)removeBid(t.id);else if(d27RatePairOK(d27RegionalRates(t.id)))placeBid(t.id);
 if(!!state.bids[t.id]===withdraw)return;
 d27Close(false);document.querySelector('#d27-tender-'+i+' .d27-decision-actions .d27-button:last-child')?.focus({preventScroll:true});
}
function d27FinanceSwitch(k){
 if(!['trading','contracts','company'].includes(k))return;D27.financeView=k;render();document.getElementById('d27-fin-'+k)?.focus({preventScroll:true});
}
const D27_FIN_WINDOW=6;
function d27WindowControls(kind,index,max,caption){
 if(!max)return '';
 const before=kind==='contracts'?'Earlier months':'Newer months', after=kind==='contracts'?'Later months':'Older months';
 return '<nav class="d27-period" aria-label="'+(kind==='contracts'?'Contract timeline period':'Financial history period')+'">'+
 '<button class="d27-button quiet" type="button" id="d27-'+kind+'-back" onclick="d27PagePeriod(\''+kind+'\',-1)"'+d27Disabled(index===0)+' aria-label="'+before+'">‹</button>'+
 '<strong>'+esc(caption)+'</strong><button class="d27-button quiet" type="button" id="d27-'+kind+'-forward" onclick="d27PagePeriod(\''+kind+'\',1)"'+d27Disabled(index>=max)+' aria-label="'+after+'">›</button></nav>';
}
function d27PagePeriod(kind,delta){
 const key=kind==='contracts'?'contractOffset':'financePage';
 D27[key]=Math.max(0,D27[key]+delta);render();
 const next=document.getElementById('d27-'+kind+'-'+(delta<0?'back':'forward'));
 (next?.disabled?document.getElementById('d27-'+kind+'-'+(delta<0?'forward':'back')):next)?.focus({preventScroll:true});
}
function d27RecordedMoney(value){return Number.isFinite(value)?money(value):'—';}
function d27FinanceMonthCost(r){
 const revenue=(r.storage||0)+(r.handling||0);
 return Number.isFinite(r.profit)?revenue-r.profit:null;
}
function d27HistoryTable(c){
 const results=c.history.filter(r=>Number.isFinite(r.month)).slice().reverse();
 if(!results.length)return '';
 const max=Math.floor((results.length-1)/D27_FIN_WINDOW);D27.financePage=Math.min(D27.financePage,max);
 const rows=results.slice(D27.financePage*D27_FIN_WINDOW,(D27.financePage+1)*D27_FIN_WINDOW);
 const hasOldDebt=rows.some(r=>!Number.isFinite(r.debt));
 const body=rows.map(r=>'<tr><th scope="row"><button class="d27-month-link" type="button" aria-label="View '+esc(monthName(r.month))+' trading details" onclick="d27OpenFinanceMonth(this,'+r.month+')">'+esc(monthName(r.month))+'</button></th>'+
 '<td>'+money((r.storage||0)+(r.handling||0))+'</td><td>'+d27RecordedMoney(d27FinanceMonthCost(r))+'</td><td class="'+(r.profit<0?'d27-negative':'')+'">'+d27RecordedMoney(r.profit)+'</td><td>'+d27RecordedMoney(r.closingCash??r.cash)+'</td><td>'+d27RecordedMoney(r.debt)+'</td></tr>').join('');
 return d27Panel('<div class="d27-with-info"><h3>Month by month</h3>'+d27Info('monthly-history','Month by month','<p>Tap a month for its costs and sales. Costs include interest and any tax, not repayment of loan principal. Cash and debt are recorded at month close, not what is available right now.</p>')+'</div>'+
 d27WindowControls('history',D27.financePage,max,monthName(rows.at(-1).month)+' to '+monthName(rows[0].month))+
 '<p class="d27-fin-swipe">Swipe for cash and debt.</p><div class="d27-fin-scroll" role="region" aria-label="Trading history. Scroll across for all columns." tabindex="0"><table class="d27-fin-ledger d27-fin-history" aria-label="Month-by-month company finances"><thead><tr><th scope="col">Month</th><th scope="col">Revenue</th><th scope="col">Costs</th><th scope="col">Profit</th><th scope="col">Closing cash</th><th scope="col">Closing debt</th></tr></thead><tbody>'+body+'</tbody></table></div>'+
 (hasOldDebt?'<p class="d27-history-note">Older months did not record closing debt.</p>':''),'','d27-fin-card d27-history-card');
}
function d27OpenFinanceMonth(source,m){
 const h=state.player.history,i=h.findIndex(r=>r.month===m);if(i<0)return;
 const r=h[i], costs=d22Drivers(r,h[i-1]);
 const list=costs.filter(x=>x.value).map(x=>'<tr><th scope="row">'+esc(x.name)+'</th><td>'+money(x.value)+'</td></tr>').join('');
 d27Modal(monthName(m)+' trading details','<table class="d27-fin-ledger" aria-label="Trading breakdown"><tbody>'+list+
 '<tr><th scope="row">Profit</th><td>'+d27RecordedMoney(r.profit)+'</td></tr>'+
 '<tr><th scope="row">Loan principal repaid</th><td>'+d27RecordedMoney(r.principal)+'</td></tr>'+
 '<tr><th scope="row">Closing cash</th><td>'+d27RecordedMoney(r.closingCash??r.cash)+'</td></tr>'+
 '<tr><th scope="row">Closing debt</th><td>'+d27RecordedMoney(r.debt)+'</td></tr></tbody></table>'+
 (r.incidents?.length?incidentSummary(r):''),source);
}
function d27ChooseContractSite(id){
 if(!state.player.sites.some(s=>s.id===id))return;
 D27.contractSite=id;D27.contractOffset=0;render();document.getElementById('d27-contract-site')?.focus({preventScroll:true});
}
function d27StorageSeries(s,start,count,current){
 // Apply only storage-changing work in the same order and at the same month boundary as progress().
 const next={...s,projects:(s.projects||[]).map(p=>({...p})),automationAssets:(s.automationAssets||[]).map(a=>({...a}))};
 const advance=m=>{
  for(const p of [...next.projects])if(--p.remaining<=0){
   if(p.type==='Racking')next.racks++;
   if(p.type==='Expansion')next.sections++;
   if(p.type==='Automation'){
    const i=p.section??newAutomationSection(next);
    if(i!==undefined&&!assetFor(next,i))next.automationAssets.push({section:i,commissioned:m,expires:m+AUTO_LIFE});
   }
   if(p.type==='Replacement'){
    const a=assetFor(next,p.section);
    if(a){a.commissioned=m;a.expires=m+AUTO_LIFE;}
   }
   next.projects.splice(next.projects.indexOf(p),1);
  }
 };
 for(let m=current+1;m<=start;m++)advance(m);
 return Array.from({length:count},(_,i)=>{
  const m=start+i;if(i)advance(m);
  const capacity=Math.round(Array.from({length:next.sections},(_,j)=>sectionBaseSpaces(next,j)*sectionFactor(next,j,m)).reduce((a,b)=>a+b,0));
  const booked=contracts(s,m).reduce((a,k)=>a+(k.spaces||0),0);
  return {m,capacity,booked};
 });
}
function d27StorageChart(points){
 const max=Math.max(1,...points.flatMap(p=>[p.booked,p.capacity]));
 const coords=points.map(p=>'<div class="d27-storage-point"><div class="d27-storage-track"><b aria-hidden="true" style="height:'+Math.round(p.booked/max*100)+'%"></b><i aria-hidden="true" style="height:'+Math.round(p.capacity/max*100)+'%"></i></div><strong>'+esc(monthName(p.m).slice(0,3))+'</strong></div>').join('');
 return '<div class="d27-storage-key" aria-hidden="true"><span>Forecast storage</span><span>Usable capacity</span></div><div class="d27-storage-chart" aria-hidden="true">'+coords+'</div>'+
 '<details class="d27-storage-details"><summary>Monthly pallet spaces</summary><table class="d27-fin-ledger"><thead><tr><th scope="col">Month</th><th scope="col">Forecast</th><th scope="col">Capacity</th></tr></thead><tbody>'+
 points.map(p=>'<tr><th scope="row">'+esc(monthName(p.m))+'</th><td class="'+(p.booked>p.capacity?'d27-negative':'')+'">'+num(p.booked)+(p.booked>p.capacity?' · over':'')+'</td><td>'+num(p.capacity)+'</td></tr>').join('')+'</tbody></table></details>';
}
function d27ContractDesk(c){
 const site=c.sites.find(s=>s.id===D27.contractSite)||selectedSite()||c.sites[0];
 if(!site)return d27Panel('<p>No warehouses to forecast.</p>','','d27-empty');
 const now=state.month, all=committed(site,now).slice().sort((a,b)=>a.end-b.end||a.start-b.start);
 const max=Math.max(0,Math.floor((Math.max(now,...all.map(k=>k.end))-now)/D27_FIN_WINDOW));D27.contractOffset=Math.min(D27.contractOffset,max);
 const from=now+D27.contractOffset*D27_FIN_WINDOW,to=from+D27_FIN_WINDOW-1;
 const points=d27StorageSeries(site,from,D27_FIN_WINDOW,now);
 const pick=c.sites.length>1?'<div class="d27-contract-picker"><label for="d27-contract-site">Warehouse</label><select id="d27-contract-site" onchange="d27ChooseContractSite(this.value)">'+c.sites.map(s=>'<option value="'+esc(s.id)+'"'+(s===site?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></div>':'';
 const rows=all.filter(k=>k.start<=to&&k.end>=from).map(k=>{
  const left=Math.max(k.start,from)-from,end=Math.min(k.end,to)-from+1;
  return '<li class="d27-timeline-row"><div><h4>'+esc(d26TenderName(k))+'</h4><p>'+esc(monthName(k.start))+' to '+esc(monthName(k.end))+' · '+num(k.end-k.start+1)+' '+(k.end===k.start?'month':'months')+' · '+num(k.spaces)+' spaces</p></div>'+
  '<div class="d27-timeline-track" aria-hidden="true"><span style="grid-column:'+(left+1)+' / '+(end+1)+'"></span></div><details><summary>Contract details</summary>'+
   d27Numbers([['Moves / month',num(k.moves)],['Storage / pallet','£'+Number(k.storage||0).toFixed(2)],['Per move','£'+Number(k.handling||0).toFixed(2)]])+'</details></li>';
 }).join('');
 const labels=points.map(p=>'<span>'+esc(monthName(p.m).slice(0,3))+'</span>').join('');
 const shortage=points.find(p=>p.booked>p.capacity);
 return d27Panel(pick+'<div class="d27-with-info"><h3>Storage forecast</h3>'+d27Info('storage-outlook','Storage forecast','<p>Forecast uses the pallet spaces on signed contracts, by their start and end months. It excludes open bids and volume swings. Capacity includes work already ordered and known automation downtime.</p>')+'</div>'+
 d27WindowControls('contracts',D27.contractOffset,max,monthName(from)+' to '+monthName(to))+
 (shortage?'<p class="d27-negative">Over capacity in '+esc(monthName(shortage.m))+': '+num(shortage.booked-shortage.capacity)+' spaces short.</p>':'')+
 '<p>'+esc(monthName(from))+': '+num(points[0].booked)+' forecast / '+num(points[0].capacity)+' spaces available.</p>'+d27StorageChart(points),'','d27-fin-card d27-contract-card')+
 d27Panel('<h3>Contract timeline</h3>'+(rows?'<div class="d27-timeline-axis" aria-hidden="true">'+labels+'</div><ul class="d27-timeline">'+rows+'</ul>':'<p>'+(all.length?'No signed contracts in these months.':'No customer contracts.')+'</p>'),'','d27-fin-card d27-contract-card');
}
function d27Finances(){
 const c=state.player,r=c.last;
 const explain=d27Info('finance-help','How Finances works','<p>Profit includes the month’s interest but does not subtract loan principal repayments. Those reduce cash. Current cash can also change after the month closes when you buy, borrow or repay.</p><p>Revenue estimates on bids are not money already earned.</p>');
 const nav='<nav class="d27-choice" aria-label="Finance sections">'+[['trading','Trading'],['contracts','Contracts'],['company','Company']].map(([k,l])=>d27Choice(l,"d27FinanceSwitch(\'"+k+"\')",D27.financeView===k,'d27-fin-'+k)).join('')+'</nav>';
 const top=d27Panel('<h3>Profit &amp; cash</h3>'+d27Numbers([['Cash now',cash(c)],['Last month '+(r?.profit<0?'loss':r?.profitBeforeTax===undefined?'profit':'profit after tax'),r?money(r.profit):'—'],['Loan balance',fmt(c.debt||0)]]),'','d27-fin-top');
 let main='';
 if(D27.financeView==='trading'){
  if(!r)main=d27Panel('<h3>Monthly financial results</h3><p>Complete a month to see results.</p>','','d27-fin-card');
  else {
   const costs=d22Drivers(r,c.history.at(-2)), revenue=(r.storage||0)+(r.handling||0), expense=-costs.filter(x=>x.value<0&&x.type!=='Tax').reduce((n,x)=>n+x.value,0);
   const body=costs.filter(x=>x.value).map(x=>'<tr><th scope="row">'+esc(x.name)+'</th><td>'+money(x.value)+'</td></tr>').join('');
   main=d27Panel('<div class="d27-with-info"><h3>'+esc(monthName(r.month))+'</h3>'+d27Info('cost-help','Trading result','<p>Costs include labour, site overhead, safety, equipment, inspections, excess stock and missed move charges, and loan interest. New turns do not charge corporation tax. Past results are unchanged. Cash change also includes loan principal and investment.</p>')+'</div>'+
    d27Numbers([['Revenue',fmt(revenue)],['Trading costs',fmt(expense)],['Moves completed',num(r.handled||0)+' / '+num(r.demand||0)]])+
    '<details><summary>Monthly financial results</summary><table class="d27-fin-ledger">'+body+(r.corporationTax<=0||!r.corporationTax?'':'<tr><th scope="row">Profit before tax</th><td>'+money(r.profitBeforeTax)+'</td></tr><tr><th scope="row">Profit after tax</th><td>'+money(r.profit)+'</td></tr>')+
    '<tr><th scope="row">Loan amount repaid, excluding interest</th><td>'+fmt(r.principal||0)+'</td></tr>'+
    '<tr><th scope="row">Pallet moves requested</th><td>'+num(r.demand||0)+'</td></tr><tr><th scope="row">Pallet moves completed</th><td>'+num(r.handled||0)+'</td></tr></table></details>'+
    '<details><summary>Revenue and profit trend</summary>'+trendChart()+'</details>'+
    (r.incidents?.length?'<details><summary>Safety incidents · '+r.incidents.length+'</summary>'+incidentSummary(r)+'</details>':''),'','d27-fin-card')+d27HistoryTable(c);
  }
 }else if(D27.financeView==='contracts'){
  main=d27ContractDesk(c);
 }else {
  main=d27Panel('<h3>Company</h3>'+d27Numbers([['Business value',fmt(valuation(c))],['Cash now',cash(c)],['Loan balance',fmt(c.debt||0)]])+
   '<div class="d27-decision-actions">'+d27Button('Borrowing',"d27Upgrade(\'bank\');goFromNav(\'investment\')")+d27Button('Rename business','renameBusiness()',false,'quiet')+
    d27Button('Start new game','confirmReset()',false,'danger')+'</div>','','d27-fin-card');
 }
 return '<div class="d27-commercial">'+d27DeskTitle('Finances',explain+d45HallButton())+top+nav+main+'</div>';
}
