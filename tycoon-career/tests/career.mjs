import assert from 'node:assert/strict';
import test from 'node:test';
import {createEngine} from '../generated/engine.mjs';
import {roomCreate,roomJoin,roomRead,roomAction,roomLock} from '../src/room.mjs';
const game=()=>{const e=createEngine(53);return {e,g:e.startCareer()};};
test('equal solo-style starts; regional market and AI rivals are shared',()=>{
 const {e,g}=game();const [a,b]=[e.display(g,0),e.display(g,1)];
 assert.equal(a.player.cash,250000);assert.equal(b.player.cash,a.player.cash);assert.equal(a.sites[0].spaces,b.sites[0].spaces);
 assert.notEqual(a.sites[0].id,b.sites[0].id);assert.deepEqual(a.tenders,b.tenders);assert.ok(a.ui.rivals.length>=4);
});
test('each player runs their own site, staffing, lending, recruitment, and capital projects',()=>{
 const {e,g}=game(),a=e.display(g,0),site=a.sites[0].id,actions=[
  {type:'starter'},{type:'racks',site,count:5},{type:'dock',site},{type:'fire',site,stage:'tank'},
  {type:'hire',site,role:'ops',id:a.sites[0].people[0].candidates[0].id},
  {type:'ops',site,roster:[3,1,0],trucks:4},{type:'welfare',site,tier:1}
 ];
 const x=actions.reduce((s,act)=>e.command(s,0,act),g);
 const mine=e.display(x,0),theirs=e.display(x,1);
 assert.equal(mine.player.debt,25000);assert.equal(theirs.player.debt,0);
 assert.deepEqual(mine.player.sites[0].staffPlan.shifts,[3,1,0]);
 assert.equal(theirs.player.sites[0].staffPlan,undefined);
 assert.equal(mine.player.sites[0].peopleHires.length,1);
 assert.equal(mine.player.sites[0].projects.length,7);
 assert.doesNotMatch(JSON.stringify(theirs),new RegExp(mine.player.sites[0].id));
 assert.equal(g.companies[0].cash,250000);
 const y=e.advance(x);assert.equal(y.month,2);assert.equal(y.companies[0].sites[0].racks,5);
 assert.equal(y.companies[0].last.corporationTax,0);
 assert.equal(y.companies[0].sites[0].staff,4);
});
test('server rejects another seat’s site, forged credit and illegal rates',()=>{
 const {e,g}=game();const site=g.companies[1].sites[0].id;
 for(const act of [{type:'racks',count:3,site},{type:'borrow'},{type:'bid',id:g.world.tenders[0].id,storage:-50,handling:10},{type:'expand',site:g.companies[0].sites[0].id,mortgage:true}]){
  assert.throws(()=>e.command(g,0,act));assert.equal(g.companies[0].cash,250000);
 }
});
test('locks wait for both players, one shared award, duplicate requests never settle twice',()=>{
 const r=roomCreate({host:'host',invite:'invite',seed:53,now:0});roomJoin(r,'invite','guest');
 const act=(seat,a)=>roomAction(r,seat,{month:r.game.month,revision:r.rev[seat],action:a});
 for(let s=0;s<2;s++){
  act(s,{type:'racks',site:r.game.companies[s].sites[0].id,count:5});
  act(s,{type:'ops',site:r.game.companies[s].sites[0].id,roster:[5,0,0],trucks:5});
 }
 assert.equal(roomLock(r,0,1).month,1);assert.equal(roomLock(r,1,1).month,2);
 const match=roomRead(r,0);const offer=match.tenders.find(t=>t.region==='mid'&&t.spaces<=1500);
 assert.ok(offer);const before=roomRead(r,1).revision;
 act(0,{type:'bid',id:offer.id,storage:13.75,handling:4.31});
 const b=roomRead(r,1);
 assert.equal(b.revision,before);assert.deepEqual(b.bids,{});assert.doesNotMatch(JSON.stringify(b),/13\.75|4\.31/);
 act(1,{type:'bid',id:offer.id,storage:1,handling:1});
 assert.equal(roomLock(r,0,2).month,2);const after=roomLock(r,1,2);
 assert.equal(after.month,3);assert.equal(after.awards.find(x=>x.id===offer.id).winner,'Guest Logistics');
 assert.equal(roomLock(r,1,2).month,3);
 assert.equal(r.game.companies[0].sites[0].contracts.filter(k=>k.id===offer.id).length,0);
 assert.throws(()=>roomAction(r,1,{month:2,revision:0,action:{type:'starter'}}),/month changed/);
});
test('a funded mortgage opens a Northern depot in six closes and enables national bidding',()=>{
 const {e,g}=game(), f=g.companies[0];
 f.cash=800000;f.history=Array.from({length:9},()=>({profit:60000}));
 let x=e.command(g,0,{type:'new-site',region:'north',mortgage:true});
 assert.equal(x.companies[0].loans[0].balance,968750);
 assert.equal(x.companies[0].sites.length,1);
 for(let m=0;m<6;m++){
  x=e.advance(x);
  assert.equal(x.companies[0].sites.length,m===5?2:1);
 }
 assert.equal(x.companies[1].sites.length,1);
 assert.ok(e.display(x,0).ui.player.sites.some(s=>s.region==='north'));
});
test('two eligible multi-region companies compete for one national contract',()=>{
 const {e,g}=game();
 for(let i=0;i<2;i++){
  const s=g.companies[i].sites[0];Object.assign(s,{racks:9,staff:5,shiftStaff:[5,0,0],mheTrucks:5,managers:1});
  g.companies[i].sites.push({...structuredClone(s),id:'north-'+i,region:'north',name:'Northern depot'});
 }
 const t={id:'fixture-national',name:'National test',national:true,regions:['mid','north'],minimum:200,region:'mid',spaces:1000,moves:2000,term:18,start:2,segment:'Retail',marketPrice:1};
 g.world.tenders=[t];
 let s=e.command(g,0,{type:'bid',id:t.id,storage:14,handling:4,shares:[500,500]});
 s=e.command(s,1,{type:'bid',id:t.id,storage:6,handling:2,shares:[500,500]});
 const r=e.advance(s);
 assert.equal(r.awards[0].winner,'Guest Logistics');
 assert.equal(r.companies[1].sites.filter(x=>x.contracts.some(k=>k.nationalGroup===t.id)).length,2);
 assert.equal(r.companies[0].sites.filter(x=>x.contracts.some(k=>k.nationalGroup===t.id)).length,0);
});
test('a 30-month career settles deterministically with snapshots and three regional markets',()=>{
 const {e,g}=game();
 for(const c of g.companies){c.cash=2000000;c.sites[0].racks=9;c.sites[0].staff=6;c.sites[0].mheTrucks=6;}
 function play(start){
  let x=start;
  for(let i=0;i<30;i++){
   for(let seat=0;seat<2;seat++){
    const d=e.display(x,seat), site=d.sites[0];
    for(const t of d.tenders.filter(t=>!t.national&&t.region==='mid'&&t.spaces+site.spaces/3<=site.spaces).slice(0,2)){
     try{x=e.command(x,seat,{type:'bid',id:t.id,storage:16+seat,handling:5});}catch{}
    }
   }
   x=e.advance(JSON.parse(JSON.stringify(x)));
  }
  return x;
 }
 const a=play(structuredClone(g)), b=play(structuredClone(g));
 assert.deepEqual(a,b);assert.equal(a.month,31);assert.equal(a.companies.every(x=>x.history.length===30),true);
 assert.ok(new Set(a.world.tenders.filter(t=>!t.national).map(t=>t.region)).size>=2);
 assert.ok(JSON.stringify(a).length<400000);
});

test('Rivals comparison exposes final results, never purchases or bids during the open turn',()=>{
 const {e,g}=game(), initial=e.display(g,1).comparison;
 const x=e.command(g,0,{type:'racks',site:g.companies[0].sites[0].id,count:2});
 assert.deepEqual(e.display(x,1).comparison,initial);
 const closed=e.advance(x), seen=e.display(closed,1).comparison;
 assert.equal(seen.month,1);
 assert.equal(seen.companies[0].cash,Math.round(closed.companies[0].cash));
 assert.equal(seen.companies[1].profit,Math.round(closed.companies[1].last.profit));
 assert.deepEqual(Object.keys(seen.companies[0]).sort(),['awards','cash','closed','name','profit','regions','revenue','service','sites']);
});

test('month 360 locks one net cash result for each solvent seat and both can keep playing',()=>{
 const r=roomCreate({host:'host',invite:'invite',seed:53,now:0});roomJoin(r,'invite','guest');
 r.game.month=360;r.game.world.month=360;
 for(const f of r.game.companies){f.cash=15000000;f.loans=[{id:'sample',balance:60000,months:30,rate:.06,payment:4000}];}
 assert.equal(roomRead(r,0).ui.careerResult,null);
 roomLock(r,0,360);const guest=roomLock(r,1,360); const host=roomRead(r,0);
 assert.equal(guest.month,361);assert.equal(host.ui.careerResult.month,360);
 assert.match(guest.ui.careerResult.id,/^[a-f0-9-]{36}$/);assert.notEqual(guest.ui.careerResult.id,host.ui.careerResult.id);
 assert.ok(Number.isSafeInteger(host.ui.careerResult.score));assert.ok(host.ui.careerResult.debt>0);assert.equal(host.ui.careerResult.score,host.ui.careerResult.cash-host.ui.careerResult.debt);
 const pinned=structuredClone(host.ui.careerResult);
 const x=roomAction(r,0,{month:361,revision:r.rev[0],action:{type:'rename-business',name:'Nottingham Logistics'}});
 assert.deepEqual(x.ui.careerResult,pinned);
 roomLock(r,0,361);roomLock(r,1,361);
 assert.deepEqual(roomRead(r,0).ui.careerResult,pinned);
 assert.equal(roomRead(r,0).ui.player.name,'Nottingham Logistics');
});

test('opening career rows without new metadata still work',()=>{
 const {e,g}=game();
 const x=e.advance(g);
 assert.equal(x.month,2);assert.equal(e.display(x,0).ui.careerResult,null);
 assert.ok(Array.isArray(e.display(x,0).rivalNews));
});

test('the optional First Contract guide supplies the same starter jobs to both seats',()=>{
 const e=createEngine(53),g=e.startCareer({guide:true});
 const [a,b]=[e.display(g,0),e.display(g,1)];
 assert.equal(a.ui.firstContract.mode,'guide');assert.equal(b.ui.firstContract.mode,'guide');
 assert.deepEqual(a.tenders,b.tenders);
 assert.ok(a.tenders.some(t=>t.name==='Avon Toolworks'));
 const x=e.command(g,0,{type:'skip-guide'});
 assert.equal(e.display(x,0).ui.firstContract.mode,'sandbox');assert.equal(e.display(x,1).ui.firstContract.mode,'guide');
 assert.ok(e.advance(x).world.tenders.some(t=>t.name==='Wye Tool & Fastener'));
});
test('all three solo scenarios are available with separate results and no ranked score',()=>{
 for(const mode of ['cash','peak','region']){
  const e=createEngine(53),g=e.startCareer({mode,guide:true}),[a,b]=[e.display(g,0),e.display(g,1)];
  assert.equal(a.ui.challenge.kind,mode);assert.equal(b.ui.challenge.kind,mode);
  assert.equal(a.player.cash,b.player.cash);assert.equal(a.ui.firstContract.mode,'sandbox');
  assert.equal(a.player.sites.length,b.player.sites.length);assert.equal(a.player.sites.length,mode==='region'?2:1);
  for(const c of g.companies)c.cash=10000000;
  let x=g;for(let i=0;i<10;i++)x=e.advance(x);
  assert.equal(e.display(x,0).ui.challenge.result.ended,true);
  x.month=x.world.month=360;x=e.advance(x);
  assert.equal(e.display(x,0).ui.careerResult,null);
 }
});

test('live standings snapshot is settled pence, never open-turn spending or rival debt',()=>{
 const r=roomCreate({host:'host',invite:'invite',seed:53,now:0});roomJoin(r,'invite','guest');
 assert.equal(r.game.liveSnapshots,undefined);
 roomLock(r,0,1);assert.equal(r.game.liveSnapshots,undefined);
 roomLock(r,1,1);
 const snap=structuredClone(r.game.liveSnapshots);
 assert.equal(snap.length,2);assert.equal(snap[0].month,1);assert.equal(snap[0].cash,Math.round(r.game.companies[0].cash*100));
 roomAction(r,0,{month:2,revision:r.rev[0],action:{type:'starter'}});
 assert.notEqual(Math.round(r.game.companies[0].cash*100),snap[0].cash);
 assert.deepEqual(r.game.liveSnapshots,snap);
 assert.equal('liveSnapshots' in roomRead(r,1),false);
 assert.equal('debt' in roomRead(r,1).comparison.companies[0],false);
});

test('optional default rates are blank until set, private per seat, and only add eligible regional bids',()=>{
 const r=roomCreate({host:'host',invite:'invite',seed:53,now:0});roomJoin(r,'invite','guest');
 const mine=r.game.companies[0].sites[0];mine.racks=9;
 const t=r.game.world.tenders.find(x=>x.region==='mid'&&!x.national&&x.spaces<=2500);assert.ok(t);
 r.game.world.tenders.push({...t,id:'existing-default-test'},{...t,id:'national-default-test',national:true});
 const apply=(seat,action)=>roomAction(r,seat,{month:1,revision:r.rev[seat],action});
 assert.equal(roomRead(r,0).ui.bidDefaults,null);
 assert.throws(()=>apply(0,{type:'bid-all'}),/Set both default rates/);
 assert.throws(()=>apply(0,{type:'set-bid-defaults',storage:8}),/Enter both/);
 assert.deepEqual(apply(0,{type:'set-bid-defaults',storage:0,handling:4.31}).ui.bidDefaults,{storage:0,handling:4.31});
 apply(0,{type:'bid',id:'existing-default-test',storage:12,handling:5});
 const placed=apply(0,{type:'bid-all'}).bids;
 assert.deepEqual(placed[t.id],{storage:0,handling:4.31});
 assert.deepEqual(placed['existing-default-test'],{storage:12,handling:5});
 assert.equal(placed['national-default-test'],undefined);
 assert.equal(roomRead(r,1).ui.bidDefaults,null);
 assert.deepEqual(roomRead(r,1).bids,{});
});

test('existing Full Duel rooms keep old results and publish only their own new debt and safety cost breakdowns',()=>{
 let chosen;
 for(let seed=1;seed<=80&&!chosen;seed++){
  const r=roomCreate({host:'host',invite:'invite',seed,now:0});roomJoin(r,'invite','guest');
  // Representative v46.1 save: no month-end debt field, and a flat safety cost.
  r.game.month=r.game.world.month=2;
  const prior={month:1,profit:-900,incidents:[{kind:'Safety',cost:1500,netMissed:10}]};
  const c=r.game.companies[0],s=c.sites[0];c.history.push(prior);c.last=prior;
  Object.assign(s,{staff:4,shiftStaff:[4,0,0],mheTrucks:4,racks:8});
  s.contracts=[{id:'legacy-work',name:'Existing customer',start:1,end:5,spaces:2000,moves:10000,storage:16,handling:5,spot:true}];
  const resumed=JSON.parse(JSON.stringify(r));
  roomAction(resumed,0,{month:2,revision:resumed.rev[0],action:{type:'starter'}});
  assert.equal(roomLock(resumed,0,2).month,2);
  assert.equal(roomLock(resumed,1,2).month,3);
  const mine=roomRead(resumed,0);
  const incident=mine.ui.player.last.incidents.find(i=>i.kind==='Safety');
  if(incident&&incident.netMissed>0&&incident.recovered===0)chosen={resumed,mine,incident,prior};
 }
 assert.ok(chosen,'Expected a deterministic fixture with lost moves');
 const {resumed,mine,incident,prior}=chosen, settled=mine.ui.player.last;
 assert.deepEqual(mine.ui.player.history[0],prior);
 assert.equal(mine.ui.player.history[0].debt,undefined);
 assert.equal(settled.month,2);
 assert.equal(settled.debt,mine.ui.player.debt);
 assert.ok(settled.debt>0&&settled.debt<25000);
 assert.ok(incident.responseCost>0);
 assert.ok(Math.abs(incident.responseCost*4-(incident.lostHandlingRevenue+incident.missedMoveCharge))<15);
 assert.equal(settled.incidentCost,incident.responseCost);
 const other=roomRead(resumed,1);
 assert.equal(other.ui.player.last.debt,0);
 assert.doesNotMatch(JSON.stringify(other),/legacy-work|Existing customer/);
 assert.equal(roomLock(resumed,1,2).month,3);
 assert.equal(roomRead(resumed,0).ui.player.history.length,2);
});

test('year-end rival dividends are included in Full Duel closing cash, not trading profit',()=>{
 const r=roomCreate({host:'host',invite:'invite',seed:53,now:0});roomJoin(r,'invite','guest');
 r.game.month=r.game.world.month=12;
 const rival=r.game.world.rivals[0];
 rival.cash=1000000;rival.sites[0].racks=9;rival.sites[0].staff=10;
 rival.sites[0].contracts=[{id:'dividend-fixture',name:'Rival fixture',start:1,end:18,spaces:2000,moves:10000,storage:100,handling:20}];
 r.game.companies[0].shares[rival.name]=10;
 roomLock(r,0,12);roomLock(r,1,12);
 const mine=roomRead(r,0),other=roomRead(r,1);
 assert.ok(mine.news.some(n=>n.includes('Dividend from')));
 assert.ok(mine.ui.player.last.closingCash>mine.ui.player.last.cash);
 assert.equal(mine.ui.player.last.closingCash,mine.ui.player.cash);
 assert.equal(mine.ui.player.history.at(-1).closingCash,mine.ui.player.cash);
 assert.equal(other.ui.player.last.closingCash,other.ui.player.last.cash);
});

test('Full Duel only charges bookings active in each settlement month',()=>{
 const r=roomCreate({host:'host',invite:'invite',seed:53,now:0});roomJoin(r,'invite','guest');
 r.game.month=r.game.world.month=12;
 const c=r.game.companies[0],s=c.sites[0];
 s.racks=8;
 const deal=(id,spaces,start,end)=>({id,name:id,start,end,spaces,moves:0,storage:12,handling:0,spot:true});
 s.contracts=[deal('ending',2000,1,12),deal('replacement',2000,13,16),deal('extra',350,13,13)];
 c.history.push({month:11,overflowCost:14000});
 roomLock(r,0,12);roomLock(r,1,12);
 assert.equal(roomRead(r,0).ui.player.last.overflowCost,0);
 assert.equal(roomRead(r,0).ui.player.history.find(x=>x.month===11).overflowCost,14000);
 roomLock(r,0,13);roomLock(r,1,13);
 assert.equal(roomRead(r,0).ui.player.last.overflowCost,800);
});
