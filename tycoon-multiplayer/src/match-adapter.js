// Loaded inside the generated engine closure, not a standalone browser script.
const duration=12;
function newGame(labels){
 const c0=firm(labels[0]),c1=firm(labels[1]);
 for(const c of [c0,c1]){
  const s=site('mid');c.sites=[s];
  Object.assign(s,{racks:4,staff:4,shiftStaff:[4,0,0],mheTrucks:3});
  c.cash=190000;
  // The same small anchor book leaves spare room and avoids a cash race
  // before both players have had a chance to bid.
  s.contracts=[{id:'anchor-'+s.id,name:'Anchor contract',region:'mid',start:1,end:12,term:12,
   spaces:550,moves:2750,storage:24,handling:8,segment:'Industrial',variableVolume:false}];
 }
 state={month:1,player:c0,rivals:[c1],tenders:[],bids:{},events:[],seed:Math.random(),setupDone:true};
 ensureEconomy(state);state.tenders=makeTenders(state);
 return {month:1,firms:[c0,c1],tenders:state.tenders,economy:state.economy,results:[],rng};
}
function attach(game,seat=0){
 rng=game.rng>>>0;
 state={month:game.month,player:game.firms[seat],rivals:[game.firms[1-seat]],tenders:game.tenders,bids:{},events:[],economy:game.economy,seed:game.seed??.46,finished:false};
}
function view(game,seat){
 attach(game,seat);
 const c=state.player,s=c.sites[0],next=state.month+1;
 const roster=dot19TargetRoster(s,next), trucks=dot19TruckTarget(s,next);
 const ops=d21OpsModel(s,roster,trucks);
 return {month:game.month,duration,done:game.month>duration||game.firms.some(x=>x.bankrupt),economy:game.economy.phase,
  me:{name:c.name,cash:Math.round(c.cash),bankrupt:c.bankrupt,capacity:siteSpace(s),availableMoves:ops.future,forecast:ops.demand,roster,trucks,racks:s.racks,
   last:c.last?{profit:Math.round(c.last.profit),handled:Math.round(c.last.handled),missed:Math.round(c.last.missed)}:null},
  rival:{name:game.firms[1-seat].name,bankrupt:game.firms[1-seat].bankrupt},
  result:game.results.map(r=>({title:r.title,winner:r.winner})),
  tenders:game.tenders.map(t=>({id:t.id,title:d26TenderName(t),start:t.start,term:t.term,spaces:t.spaces,moves:Math.min(t.moves,t.spaces*5),spot:!!t.spot,fit:!!availableSite(c,t),storage:tenderDefault(t,'storage'),handling:tenderDefault(t,'handling')})),
  score:game.month>duration||game.firms.some(x=>x.bankrupt)?game.firms.map(x=>({name:x.name,cash:Math.round(x.cash),bankrupt:x.bankrupt})):null};
}
function cleanPlan(game,seat,input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Enter a plan.');
 attach(game,seat);
 const c=state.player,s=c.sites[0];
 const {roster,trucks,racks,bids}=input;
 if(!Array.isArray(roster)||roster.length!==3||!roster.every(x=>Number.isInteger(x)&&x>=0&&x<=40)||dot19Total(roster)>60)throw Error('Choose up to 60 staff across the three shifts.');
 if(!Number.isInteger(trucks)||trucks<0||trucks>60)throw Error('Choose up to 60 trucks.');
 if(!Number.isInteger(racks)||racks<0||racks>9-s.racks||racks*C.rack>c.cash)throw Error('That racking order does not fit your depot or cash.');
 if(!bids||typeof bids!=='object'||Array.isArray(bids)||Object.keys(bids).length>state.tenders.length)throw Error('Invalid bids.');
 const valid={};
 for(const [id,b] of Object.entries(bids)){
  const t=state.tenders.find(x=>x.id===id);
  if(!t||!availableSite(c,t)||!b||![b.storage,b.handling].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000))throw Error('A bid is not valid for this month or depot.');
  valid[id]={storage:Math.round(b.storage*100)/100,handling:Math.round(b.handling*100)/100};
 }
 return {roster:[...roster],trucks,racks,bids:valid};
}
function close(game,plans){
 attach(game);
 const [a,b]=game.firms;
 for(let i=0;i<2;i++){
  const c=game.firms[i],s=c.sites[0],p=plans[i];
  c.cash-=p.racks*C.rack;
  for(let j=0;j<p.racks;j++)s.projects.push({type:'Racking',remaining:1,cost:C.rack});
  s.staffPlan={count:dot19Total(p.roster),shifts:p.roster,effective:state.month+1};
  s.mhePlan={count:p.trucks,effective:state.month+1};
 }
 state.bids=plans[0].bids;
 resolveTenders(b,plans[1].bids);
 // Expose winner names, never prices or private operations data.
 const result=game.tenders.map(t=>({title:d26TenderName(t),
  winner:game.firms.find(c=>c.sites.some(s=>s.contracts.some(k=>k.id===t.id)))?.name||null}));
 for(let i=0;i<2;i++){
  state.player=game.firms[i];state.rivals=[game.firms[1-i]];
  companyMonth(state.player,state.month);progress(state.player);
 }
 state.month++;
 for(const c of game.firms){state.player=c;dot17SettleStaff(state);}
 state.player=a;state.rivals=[b];advanceEconomy(state);
 const tenders=state.month>duration||game.firms.some(c=>c.bankrupt)?[]:[...renewalTenders(state),...makeTenders(state)];
 return {...game,month:state.month,tenders,economy:state.economy,results:result,rng};
}
return {newGame,view,cleanPlan,close};
