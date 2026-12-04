import test from 'node:test';
import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
const testSite=(moves,cap,incident=true)=>{
 const g=boot(app,93);setup(g);
 g.run(`var c=state.player,s=c.sites[0];state.economy.phase='normal';
  s.contracts=[{id:'test',name:'Fixture',start:1,end:1,spaces:${moves/4},moves:${moves},storage:16,handling:5,spot:true}];
  siteCapacity=()=>${cap};let draws=0;Math.random=()=>draws++ < ${incident?3:0} ?.2:.99;
  var r=companyMonth(c,1),i=r.incidents[0];`);
 return g;
};
test('non-fire incident is proportional to handled throughput and splits full disruption 80/20',()=>{
 const small=testSite(1000,1000),large=testSite(4000,4000);
 assert.equal(small.run('i.kind'),'Safety');
 assert.equal(small.run('i.severity'),'Small');
 assert.equal(small.run('i.netMissed'),30);
 assert.equal(small.run('i.responseCost'),75);
 assert.equal(small.run('i.lostHandlingRevenue'),150);
 assert.equal(small.run('i.missedMoveCharge'),150);
 assert.equal(small.run('r.missedMoveCharge'),150);
 assert.equal(large.run('i.responseCost'),300);
 assert.equal(large.run('i.lostHandlingRevenue+i.missedMoveCharge'),1200);
 assert.match(small.run('incidentSummary(r)'),/Fixed incident cost £75; lost handling revenue £150; customer charge on missed moves £150/);
});
test('recovering the moves removes volume loss but not fixed response cost',()=>{
 const g=testSite(1000,1100);
 assert.equal(g.run('i.netMissed'),0);
 assert.equal(g.run('i.responseCost'),75);
 assert.equal(g.run('i.lostHandlingRevenue+i.missedMoveCharge'),0);
 assert.equal(g.run('r.missedMoveCharge'),0);
});
test('incident only adds its own missed volume to the pre-existing shortage',()=>{
 const g=testSite(1000,900);
 assert.equal(g.run('i.netMissed'),27);
 assert.equal(g.run('i.lostHandlingRevenue'),135);
 assert.equal(g.run('i.missedMoveCharge'),135);
 assert.equal(g.run('r.missedMoveCharge'),635);
 const baseline=testSite(1000,900,false);
 assert.equal(baseline.run('r.profit-r.corporationTax')-g.run('r.profit-r.corporationTax'),338);
});
test('records exact outgoing debt on new months and preserves older records',()=>{
 const g=boot(app,93);setup(g);
 g.run('var c=state.player;c.history=[{month:1,profit:1000}];d26Loan(c,25000,36,"starter");var r=companyMonth(c,2);save()');
 assert.equal(g.run('r.debt'),g.run('c.debt'));
 assert.ok(g.run('r.debt')<25000);
 assert.equal(g.run('c.history[0].debt'),undefined);
 const resumed=boot(app,81,g.store);
 assert.equal(resumed.run('state.player.history[1].debt'),g.run('r.debt'));
});
