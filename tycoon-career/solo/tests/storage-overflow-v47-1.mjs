import test from 'node:test';
import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
function fixture(){
 const g=boot(app);setup(g);
 g.run(`var c=state.player,s=c.sites[0];
 state.month=12; state.rivals=[];
 Math.random=()=>.99;
 siteSpace=site=>site===s?2250:5000;
 var deal=(id,spaces,start,end)=>({id,name:id,spaces,start,end,storage:12,handling:0,moves:0,spot:true});
 s.contracts=[deal('original',2000,1,12)];`);
 return g;
}
test('an awarded renewal fits without overflow or early revenue',()=>{
 const g=fixture();
 g.run(`var renewal={...deal('renewal',2000,13,36),spot:false,region:s.region,term:24,marketPrice:1};
 state.tenders=[renewal]; state.bids={renewal:{storage:12,handling:0}};
 var fit=availableSite(c,renewal)===s;
 resolveTenders(); var current=runSite(c,s,12), following=runSite(c,s,13);`);
 assert.equal(g.run('fit'),true);
 assert.equal(g.run('s.contracts.length'),2);
 assert.equal(g.run('current.overflowCost+following.overflowCost'),0);
 assert.equal(g.run('current.spaces'),2000);
 assert.equal(g.run('current.storage'),24000);
 assert.equal(g.run('following.spaces'),2000);
});
test('real same-month overflow remains £8 per excess space and earns storage revenue',()=>{
 const g=fixture();
 g.run(`s.contracts.push(deal('overlap',350,12,15)); var bill=companyMonth(c,12), site=s.last;`);
 assert.equal(g.run('site.spaces'),2350);
 assert.equal(g.run('bill.overflowCost'),800);
 assert.equal(g.run('bill.storage'),28200);
});
test('Bids still blocks overlapping awards above site capacity',()=>{
 const g=fixture();
 g.run(`var bid={...deal('overlap',350,12,12),region:s.region,term:1,marketPrice:1};
 state.tenders=[bid]; state.bids={overlap:{storage:12,handling:0}};
 var fits=!!availableSite(c,bid); resolveTenders();`);
 assert.equal(g.run('fits'),false);
 assert.equal(g.run('s.contracts.length'),1);
});
test('a future contract is not charged early but genuine later overlap is charged',()=>{
 const g=fixture();
 g.run(`s.contracts=[deal('original',2000,1,15),deal('future',350,13,15)];
 var before=runSite(c,s,12), during=runSite(c,s,13);`);
 assert.equal(g.run('before.overflowCost'),0);
 assert.equal(g.run('during.overflowCost'),800);
});
