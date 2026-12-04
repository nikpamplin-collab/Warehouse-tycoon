// Runs inside the pinned solo-engine closure. Inputs are commands, never saves.
const VERSION='career-v44-1';
const invalid=(s)=>{throw Error(s);};
const need=(b,s)=>{if(!b)invalid(s);};
const whole=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const quotePrice=(n)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1000;
const clone=(x)=>JSON.parse(JSON.stringify(x));
const noWrite=()=>{};
let otherCompany;
function careerScore(actors,awards=[],month=0){
 return {month,companies:actors.map(c=>({name:c.name,sites:c.sites.length,regions:[...new Set(c.sites.map(s=>s.region))],
  cash:Math.round(c.cash),profit:c.last?Math.round(c.last.profit):null,
  revenue:c.last?Math.round(c.last.storage+c.last.handling):null,
  service:c.last?.demand?100*(1-c.last.missed/c.last.demand):null,
  awards:awards.filter(a=>a.winner===c.name).length,closed:c.bankrupt}))};
}
function startCareer(options={}){
 const a=fresh(),hostCompany=a.player,b=firm('Guest Logistics');
 a.player.name='Host Logistics';b.sites=[site('mid')];
 a.setupDone=true;a.settings={storage:C.storage,handling:C.handling};a.achievements=[];a.milestones=[];
 state=a;state.tenders=careerTenders(a,b);
 const mode=options.mode??'sandbox', first=mode==='sandbox'&&options.guide===true?'guide':'sandbox';
 const meta=[a.player,b].map((player,i)=>{
  state.player=player;
  state.firstContract={mode:first,result:null};delete state.challenge;
  if(mode!=='sandbox'){
   document.getElementById('d25-mode').value=mode;d25Start();
   for(const s of player.sites)for(const k of s.contracts)k.id+='-'+i;
  }
  return {settings:clone(a.settings),peoplePool:null,bids:{},firstContract:state.firstContract,challenge:state.challenge??null};
 });
 const host=hostCompany;
 state.player=host;delete state.firstContract;delete state.challenge;
 if(first==='guide')giveGuideTenders(state,host,b);

 return {version:VERSION,month:1,rng,world:clone(a),companies:[clone(host),clone(b)],publicScores:careerScore([host,b]),options:{mode,guide:first==='guide'},meta};
}
function loadSeat(root,seat){
 need(root.version===VERSION,'Unsupported career version.');
 rng=root.rng>>>0;otherCompany=root.companies[1-seat];
 const meta=root.meta[seat];
 state={...clone(root.world),player:clone(root.companies[seat]),month:root.month,settings:clone(meta.settings),peoplePool:clone(meta.peoplePool),bids:clone(meta.bids),finished:!!root.companies[seat].bankrupt};
 state.bidDefaults=clone(meta.bidDefaults??null);
 state.firstContract=clone(meta.firstContract??null);state.challenge=clone(meta.challenge??null);
 window.scrollTo=noWrite;
 save=noWrite;render=noWrite;
 selected='mid';selectedSiteId=state.player.sites[0].id;
}
function takeSeat(root,seat){
 root.companies[seat]=state.player;
 root.meta[seat]={...root.meta[seat],firstContract:state.firstContract,challenge:state.challenge,settings:state.settings,bidDefaults:state.bidDefaults,peoplePool:state.peoplePool??null,bids:state.bids};
}
function ownSite(ref){
 const s=state.player.sites.find(x=>x.id===ref);
 need(s,'Choose one of your warehouses.');
 selected=s.region;selectedSiteId=s.id;return s;
}
function validCompanyName(value){
 const name=typeof value==='string'?value.trim():'';
 need(name.length>=1&&name.length<=45&&!/[\u0000-\u001f\u007f]/.test(name),'Enter a name of up to 45 characters.');
 return name;
}
function apply(act){
 const c=state.player;
 need(!state.finished&&act&&typeof act==='object','This company cannot act.');
 if(act.type==='rename-business'){
  const name=validCompanyName(act.name);need(![otherCompany,...state.rivals].some(f=>f?.name.toLowerCase()===name.toLowerCase()),'Choose a different company name.');
  c.name=name;return;
 }
 if(act.type==='skip-guide'){if(state.firstContract)state.firstContract.mode='sandbox';return;}
 if(act.type==='set-bid-defaults'){
  need(quotePrice(act.storage)&&quotePrice(act.handling),'Enter both default rates from £0 to £1,000.');
  state.bidDefaults={storage:Math.round(act.storage*100)/100,handling:Math.round(act.handling*100)/100};return;
 }
 if(act.type==='bid-all'){
  need(state.bidDefaults&&d27RatePairOK(state.bidDefaults),'Set both default rates first.');
  for(const t of d27BulkTenders(state))state.bids[t.id]={...state.bidDefaults};
  return;
 }
 if(act.type==='share'){
  const f=state.rivals.find(r=>r.name===act.name&&r.ai&&!r.bankrupt);
  need(f,'Investment not available.');
  const my=shares(f), other=otherCompany?.shares?.[f.name]||0;
  need(my+other<100&&c.cash>=Math.ceil(valuation(f)*.10*(my>=50?1.15:1)/1000)*1000,'Insufficient cash or all shares already owned.');
  buyShares(f.name);return;
 }
 if(act.type==='buy-assets'){
  const o=state.bankruptOffers?.[act.index];
  need(whole(act.index,0,(state.bankruptOffers||[]).length-1)&&o&&o.expires>=state.month&&c.cash>=o.price,'That asset purchase is not available.');
  buyAssets(act.index);return;
 }
 const bid=act.type==='bid'||act.type==='withdraw';
 if(bid){
  const t=state.tenders.find(x=>x.id===act.id);need(t,'That tender is no longer available.');
  if(act.type==='withdraw'){delete state.bids[t.id];return;}
  need(quotePrice(act.storage)&&quotePrice(act.handling),'Enter valid bid prices.');
  let b={storage:Math.round(act.storage*100)/100,handling:Math.round(act.handling*100)/100};
  if(t.national){need(d34Unlocked()&&d34Check(c,t,act.shares).ok,'This national split does not fit.');b.shares=act.shares.slice();}
  else need(availableSite(c,t),'Not enough installed racking.');
  state.bids[t.id]=b;return;
 }
 if(act.type==='starter'){
  need(d26StarterAvailable(c)>0,'Starter loan unavailable.');d26BorrowStarter();return;
 }
 if(act.type==='borrow'){need(v18Draw(c,V18.drawStep)>0,'Business credit unavailable.');return;}
 if(act.type==='repay'){need(v18Prepay(c,V18.drawStep)>0,'No repayment available.');return;}
 if(act.type==='new-site'){
  need(typeof act.mortgage==='boolean'&&d40Order(act.region,act.mortgage),'Cannot order the site under current lending and cash rules.');return;
 }
 const s=ownSite(act.site);
 if(act.type==='rename-site'){s.name=validCompanyName(act.name);return;}
 if(act.type==='ops'){
  const {roster,trucks}=act;
  need(Array.isArray(roster)&&roster.length===3&&roster.every(x=>whole(x,0,150))&&dot19Total(roster)<=150&&whole(trucks,0,150),'Invalid roster or forklift plan.');
  if(roster.every((n,i)=>n===dot19Roster(s)[i]))delete s.staffPlan;
  else s.staffPlan={count:dot19Total(roster),shifts:roster.slice(),effective:state.month+1};
  if(trucks===dot19TruckCount(s,state.month))delete s.mhePlan;
  else s.mhePlan={count:trucks,effective:state.month+1};
 }else if(act.type==='racks'){
  need(whole(act.count,1,Math.min(250,s.sections*9-s.racks-s.projects.filter(p=>p.type==='Racking').length))&&c.cash>=C.rack*act.count,'Racking does not fit or cannot be afforded.');
  for(let i=0;i<act.count;i++)buyRack();
 }else if(act.type==='dock'){
  const q=DOT17Facilities.quote(s,DOT17Facilities.DOCK);need(q.available&&q.cost<=c.cash,'Dock cannot be ordered.');orderWarehouseFacility('dock');
 }else if(act.type==='fire'){
  const t={tank:DOT20Fire.WATER,roof:DOT20Fire.ROOF,rack:DOT20Fire.RACK}[act.stage];need(t&&DOT20Fire.order(s,c,t),'Cannot order that fire protection stage.');
 }else if(act.type==='automation'){
  need(newAutomationSection(s)!==undefined&&c.cash>=C.auto,'Automation cannot be ordered.');automate();
 }else if(act.type==='replace-automation'){
  need(whole(act.section,0,s.sections-1)&&beginReplacement(c,s,act.section),'Cannot replace that automation.');
 }else if(act.type==='ci'){
  need(dot19CIAvailable(s,state.month)&&c.cash>=ciCost(s),'Continuous improvement is unavailable.');startCI();
 }else if(act.type==='expand'){
  need(!s.projects.some(p=>p.type==='Expansion')&&typeof act.mortgage==='boolean','Expansion already underway or invalid funding.');
  if(act.mortgage){need(d26MortgageOffer(s).available,'Extension mortgage unavailable.');d26TakeMortgage();}
  else {need(c.cash>=V18.extensionCost,'Not enough cash.');expand();}
 }else if(act.type==='hire'){
  need(['ops','stock','safety'].includes(act.role)&&typeof act.id==='string'&&act.id.length<100,'Invalid candidate.');
  need(DOT30People.hire(state,s,act.role,act.id),'Candidate unavailable.');
 }else if(act.type==='release'){
  need(['ops','stock','safety'].includes(act.role)&&typeof act.id==='string'&&act.id.length<100,'Invalid employee.');
  need(DOT30People.release(state,s,act.role,act.id),'Employee not found.');
 }else if(act.type==='welfare'){
  need(whole(act.tier,1,3)&&DOT31Welfare.buy(state,s,act.tier),'Welfare cannot be ordered.');
 }else if(act.type==='cancel'){
  const p=s.projects[act.index];need(whole(act.index,0,s.projects.length-1)&&p&&!p.mortgaged&&p.type!=='Replacement','Project cannot be cancelled.');
  c.cash+=Math.round((p.cost??0)*.75);s.projects.splice(act.index,1);
 }else invalid('Unknown action.');
}
function command(root,seat,act){
 need(seat===0||seat===1,'Invalid seat.');
 const draft=clone(root);loadSeat(draft,seat);apply(act);takeSeat(draft,seat);
 draft.world.rivals=state.rivals;draft.world.bankruptOffers=state.bankruptOffers;
 draft.rng=rng;return draft;
}
function giveGuideTenders(g,a,b){
 const starter=k=>k.id.startsWith(D22.starter);
 const player=[a,b].find(c=>!c.bankrupt&&!c.sites.some(s=>s.contracts.some(starter)));
 if(!player)return;
 const original=g.player,previous=g.firstContract;
 try{g.player=player;g.firstContract={mode:'guide'};d22Seed(g);}
 finally{g.player=original;g.firstContract=previous;}
}
function careerTenders(g,other){
 const saved=g.rivals;
 // Both human footprints feed the same regional demand and renewal list.
 g.rivals=[...saved,other];
 try{
  const calendar=[...renewalTenders(g),...makeTenders(g)];
  const renew=d34Renewals(g), a=g.player;
  const extra=d34Offer(g);
  g.player=other;g.rivals=[...saved,a];
  try{
   const more=d34Offer(g).filter(x=>!extra.some(y=>x.regions.join(',')===y.regions.join(','))).map(t=>({...t,id:t.id+'-'+t.regions.join('-')}));
   return [...calendar,...renew,...extra,...more];
  }finally{g.player=a;}
 }finally{g.rivals=saved;}
}
function careerNational(t,second,secondBids){
 if(!second)return d34Result(t);
 const a=state.player, aBids=state.bids, candidates=[];
 try{
  for(const [c,bids] of [[a,aBids],[second,secondBids]]){
   const b=bids[t.id];state.player=c;
   if(!d34Unlocked()||!b||!d34Check(c,t,b.shares).ok)continue;
   const total=b.storage*t.spaces+b.handling*t.moves, base=(C.storage*t.spaces+C.handling*t.moves)*t.marketPrice;
   if(Number.isFinite(total)&&total<=base*1.18)candidates.push({c,bids,score:c.rep*7-70*total/Math.max(1,base)+rand(-3,3)});
  }
  const w=candidates.sort((x,y)=>y.score-x.score)[0];
  if(!w)return null;
  state.player=w.c;state.bids=w.bids;return d34Result(t);
 }finally{state.player=a;state.bids=aBids;}
}
function advance(root){
 const next=clone(root);loadSeat(next,0);
 const a=state.player,b=next.companies[1],actors=[a,b];
 need(!actors.every(c=>c.bankrupt),'Both companies have closed.');
 state.events=[];const m=state.month, rivalBefore=d32Snapshot();
 const signals=next.meta.map(x=>x.playerSignals).filter(Boolean);
 if(signals.length)state.playerSignals={months:Math.max(...signals.map(x=>x.months)),bidRatio:signals.reduce((s,x)=>s+x.bidRatio,0)/signals.length,capacityRatio:signals.reduce((s,x)=>s+x.capacityRatio,0)/signals.length};
 const activeRivals=state.rivals.filter(c=>!c.bankrupt);
 for(const c of activeRivals)aiPrepare(c);
 // Alternate lead seat. Humans compete under the same scoring and eligibility rules.
 const lead=m%2?0:1, peer=1-lead;state.player=actors[lead];state.bids=next.meta[lead].bids;
 const bidResults=resolveTenders(actors[peer],next.meta[peer].bids);
 for(let i=0;i<2;i++){
  const meta=next.meta[i];state.player=actors[i];state.bids=meta.bids;state.playerSignals=meta.playerSignals;
  learnPlayer(state);meta.playerSignals=state.playerSignals;
  state.firstContract=meta.firstContract;d22Record(state,bidResults);
 }
 delete state.playerSignals;
 const awards=state.tenders.map(t=>({
  id:t.id,region:t.national?'national':t.region,title:d26TenderName(t),
  winner:[...actors,...activeRivals].find(c=>c.sites.some(s=>s.contracts.some(k=>k.id===t.id||k.nationalGroup===t.id)))?.name??null}));
 const personal=[[],[]];
 for(let i=0;i<2;i++){
  const c=actors[i];state.player=c;state.peoplePool=next.meta[i].peoplePool;state.events=[];
  if(!c.bankrupt){
   companyMonth(c,m);
   state.challenge=next.meta[i].challenge;state.finished=c.bankrupt;d25AfterMonth();
   next.meta[i].challenge=state.challenge;personal[i]=progress(c).concat(state.events);
  }
  next.meta[i].bids={};next.meta[i].peoplePool=state.peoplePool??null;
 }
 state.player=a;state.events=[];
 const emergency=[];
 for(const c of activeRivals){
  if(c.bankrupt)continue;
  const record=companyMonth(c,m);progress(c);
  if(record&&m%12===0&&!c.bankrupt){
   const totalPay=Math.min(Math.max(0,c.cash),Math.max(0,record.profit*2));
   for(let i=0;i<2;i++){
    const owner=actors[i], pay=loanRound(totalPay*(owner.shares[c.name]||0)/100);
    if(pay){c.cash-=pay;owner.cash+=pay;personal[i].push('Dividend from '+c.name+': '+fmt(pay));}
   }
  }
  if(c.bankrupt){
   const cursor=state.tenders.length;bankruptcy(c);emergency.push(...state.tenders.slice(cursor));
  }
 }
 // Player trading records are created before rival dividends; capture final cash for the history view.
 for(const c of actors)if(c.last?.month===m)c.last.closingCash=c.cash;
 const marketNotes=state.events.slice();
 // Fleet, new sites and project due dates use the solo month boundary.
 state.month++;
 for(let i=0;i<2;i++){
  state.player=actors[i];if(state.player.bankrupt)continue;
  personal[i].push(...d40Advance(),...dot17SettleStaff(state));
  const meta=next.meta[i];
  state.log=[];state.achievements=meta.achievements??[];state.milestones=meta.milestones??[];
  gameplayTick();
  for(const goal of objectives(state.player))if(goal.done&&!state.milestones.includes(goal.id)){
   state.milestones.push(goal.id);state.log.push('OBJECTIVE ACHIEVED: '+goal.label+'.');
  }
  personal[i].push(...state.log);meta.achievements=state.achievements;meta.milestones=state.milestones;
  if(m===D45Hall.months&&!meta.careerResult&&!meta.challenge){
   const cash=Math.round(state.player.cash*100),debt=Math.round(d43Debt(state.player).balance*100);
   meta.careerResult={month:m,cash,debt,score:cash-debt};
  }
 }
 state.player=a;repairBankruptRivals();advanceEconomy(state);
 next.rivalNews=d32Changes(rivalBefore,d32Snapshot());
 delete state.latestAchievement;delete state.latestCompetitor;
 state.tenders=[...emergency,...careerTenders(state,b)];state.bids={};state.events=[];
 if(next.options?.guide&&next.meta.some(x=>x.firstContract?.mode==='guide'))giveGuideTenders(state,a,b);
 delete state.firstContract;delete state.challenge;state.finished=false;
 state.bankruptOffers=state.bankruptOffers.filter(o=>o.expires>=state.month);
 for(const c of [...actors,...state.rivals])if(c.history.length>120)c.history=c.history.slice(-120);
 state.log=[];state.player=null;state.peoplePool=null;
 next.month=state.month;next.rng=rng;next.world=state;next.companies=actors;
 next.liveSnapshots=actors.flatMap((company,seat)=>{
  if(next.meta[seat].challenge)return [];
  const prior=root.liveSnapshots?.find(x=>x.seat===seat);
  if(prior?.finished)return [prior];
  return [{seat,month:m,cash:Math.round(company.cash*100),debt:Math.round(d43Debt(company).balance*100),finished:company.bankrupt||m>=D45Hall.months}];
 });
 next.awards=awards;next.publicScores=careerScore(actors,awards,m);next.personal=personal.map(rows=>[...marketNotes,...rows].slice(0,50));return next;
}
function display(root,seat){
 loadSeat(root,seat);
 const c=state.player,opp=root.companies[1-seat];
 // Do not transmit opponent contracts, cash, staffing, bid book or project plans.
 const ui={month:state.month,player:c,rivals:state.rivals.filter(x=>x.ai),tenders:state.tenders,bids:state.bids,economy:state.economy,settings:state.settings,bidDefaults:state.bidDefaults,
  peoplePool:state.peoplePool,log:root.personal?.[seat]??[],events:[],bankruptOffers:state.bankruptOffers,finished:c.bankrupt,setupDone:true,seed:state.seed,milestones:root.meta[seat].milestones??[],achievements:root.meta[seat].achievements??[],careerResult:root.meta[seat].careerResult??null,firstContract:state.firstContract,challenge:state.challenge};
 return {version:VERSION,ui,month:state.month,player:c,settings:state.settings,bids:state.bids,economy:state.economy.phase,
  publicRival:{name:opp.name,closed:opp.bankrupt},comparison:root.publicScores,
  tenders:state.tenders,awards:root.awards??[],rivalNews:root.rivalNews??[],news:root.personal?.[seat]??[],
  sites:c.sites.map(s=>({id:s.id,region:s.region,name:s.name,racks:s.racks,spaces:siteSpace(s),forecast:d21OpsModel(s,dot19TargetRoster(s,state.month+1),dot19TruckTarget(s,state.month+1)),
   people:['ops','stock','safety'].map(role=>({role,candidates:DOT30People.pool(state,s,role)})),mortgage:d26MortgageOffer(s)})),
  newSites:regions.filter(r=>!owned(c,r.id).length).map(r=>({id:r.id,name:r.name,...d40Quote(r.id)}))};
}
return {startCareer,command,advance,display};
