import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('..',import.meta.url).pathname);
function fixture(){
 const g=boot(app,91);setup(g);
 g.run(`var s=selectedSite();Object.assign(s,{racks:9,staff:4,shiftStaff:[4,0,0],mheTrucks:4,managers:1,contracts:[]});
 var t1={id:'v45-a',name:'Long deal',region:'mid',spaces:1300,moves:2400,start:2,term:12};
 var t2={id:'v45-b',name:'Spot load',region:'mid',spaces:1300,moves:2400,start:2,term:1,spot:true};
 state.tenders=[t1,t2];state.bids={'v45-a':{storage:14,handling:5},'v45-b':{storage:16,handling:5}};`);
 return g;
}
test('regional list and quote show room left with term and the spot filter',()=>{
 const g=fixture();g.run('d27Bids()');
 assert.match(g.run('d45BidSpace(t1)'),/1,300 needed/);
 assert.match(g.run('d45BidSpace(t1)'),/1,200 left/);
 g.run("D27.bidView='spot';go('market');");
 assert.match(g.u(),/Spot load/);assert.doesNotMatch(g.u(),/Long deal/);
 g.run('d27Tender(0,{})');assert.match(g.el('dialog').innerHTML,/12 months/);
});
test('month end warns once for a combined storage gap without blocking or changing the turn',()=>{
 const g=fixture();const before=g.run('JSON.stringify(state)');
 g.run('d27Complete({})');
 const html=g.el('dialog').innerHTML;
 assert.equal(html.match(/These bids fit on their own, but not together/g)?.length,1);
 assert.match(html,/Review bids/);assert.match(html,/nextMonth\(\)/);
 assert.equal(g.run('JSON.stringify(state)'),before);
 g.run('d45ReviewBids()');assert.equal(g.run('D27.bidView'),'mine');
});
test('back-to-back contracts and a single bid do not show a warning',()=>{
 const g=fixture();g.run('t2.start=14;');assert.equal(g.run('d45BidOverlap()'),false);
 g.run('t2.start=2;delete state.bids[t1.id];');assert.equal(g.run('d45BidOverlap()'),false);
});
test('handling overlap warns only when both bids individually fit saved moves',()=>{
 const g=fixture();
 g.run('t1.spaces=t2.spaces=1000;t1.moves=t2.moves=4200;');
 assert.equal(g.run('d45BidOverlap()'),true);
 g.run('t2.moves=10000;t2.spaces=2000;t1.spaces=300');
 assert.equal(g.run('d45BidOverlap()'),false);
});
test('separate regions do not pool their capacity in the warning',()=>{
 const g=fixture();
 g.run("var n=site('north');n.racks=9;n.staff=4;n.shiftStaff=[4,0,0];n.mheTrucks=4;n.managers=1;state.player.sites.push(n);t2.region='north'");
 assert.equal(g.run('d45BidOverlap()'),false);
});
test('a national bid and regional bid can compete for capacity at the same depot',()=>{
 const g=fixture();
 g.run("var n=site('north');n.racks=9;n.staff=4;n.shiftStaff=[4,0,0];n.mheTrucks=4;n.managers=1;state.player.sites.push(n);Object.assign(t2,{national:true,regions:['mid','north'],minimum:200,spaces:2400,moves:1800});state.bids[t2.id].shares=[1201,1199];");
 assert.equal(g.run('d45BidOverlap()'),true);
});
