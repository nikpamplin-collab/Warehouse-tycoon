import {test} from 'node:test';import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
test('the first missed move costs £5, including below the reputation threshold',()=>{
 const g=boot(app,92);setup(g);
 g.run(`var c=state.player;var openingReputation=c.rep, cashBefore=c.cash;
  runSite=()=>({storage:750,handling:495,rent:100,labour:100,hs:0,incidentCost:0,overflowCost:0,forecast:140,demand:100,capacity:99,handled:99,missed:1,spaces:120,profit:1045});
  var r=companyMonth(c,1);`);
 assert.equal(g.run('r.missedMoveCharge'),5);
 assert.equal(g.run('r.profitBeforeTax'),1040);
 assert.equal(g.run('r.profit'),811.20);
 assert.equal(g.run('Math.round((c.cash-cashBefore)*100)/100'),811.20);
 assert.equal(g.run('c.rep'),g.run('openingReputation'));
 g.run('report([],[])');assert.match(g.el('dialog').innerHTML,/Missed move charge: £5 \(£5 per move\)/);
 g.run('go("history")');assert.match(g.u(),/Missed pallet move charge/);
});
test('company bills whole actual misses, not forecast gap, and only once across sites',()=>{
 const g=boot(app,92);setup(g);
 g.run(`var c=state.player;c.sites.push(site('north'));var first=c.sites[0],cashBefore=c.cash;
  runSite=(company,s)=>{const missed=s===first?59.52:60.47;return {storage:0,handling:0,rent:0,labour:0,hs:0,incidentCost:0,overflowCost:0,forecast:600,demand:500,capacity:450,handled:500-missed,missed,spaces:50,profit:0};};
  var r=companyMonth(c,1);`);
 assert.equal(g.run('r.missedMoveCharge'),600);
 assert.equal(g.run('r.profit'),-600);
 assert.equal(g.run('c.cash-cashBefore'),-600);
 assert.equal(g.run('d22Drivers(r,null).find(x=>x.name==="Missed pallet move charge").value'),-600);
});
test('no charge when all actual demand was completed despite a higher forecast',()=>{
 const g=boot(app,92);setup(g);
 g.run(`var c=state.player;
  runSite=()=>({storage:0,handling:0,rent:0,labour:0,hs:0,incidentCost:0,overflowCost:0,forecast:600,demand:100,capacity:150,handled:100,missed:0,spaces:50,profit:0});
  var r=companyMonth(c,1);`);
 assert.equal(g.run('r.missedMoveCharge'),0);
 assert.equal(g.run('r.profit'),0);
 g.run('report([],[])');assert.doesNotMatch(g.el('dialog').innerHTML,/Missed move charge: /);
});
test('v35 save and previous results stay intact on import',()=>{
 const g=boot(app,92);setup(g);
 g.run('state.player.last={month:1,profit:1200,missed:110};state.player.history=[state.player.last];save()');
 const old=g.store.get(g.run('key')),s=new Map([['warehouse_tycoon_dotv35',old]]);
 const migrated=boot(app,55,s);
 assert.equal(migrated.run('state.player.last.profit'),1200);
 assert.equal(migrated.run('state.player.last.missedMoveCharge'),undefined);
 assert.equal(s.get('warehouse_tycoon_dotv35'),old);
});
