import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile,boot,setup} from './runtime.mjs';

const app=compile(new URL('..',import.meta.url).pathname);
function fixture(){
 const g=boot(app,91);setup(g);
 g.run(`var home=selectedSite();Object.assign(home,{racks:9,staff:6,shiftStaff:[6,0,0],mheTrucks:4,contracts:[{id:'booked',name:'Booked deal',spaces:200,moves:800,storage:12,handling:3,start:1,end:5}]});
 var second=site('north');Object.assign(second,{racks:9,staff:6,shiftStaff:[6,0,0],mheTrucks:4});state.player.sites.push(second);
 var reg={id:'manual-rates-regional',region:'mid',name:'New regional deal',spaces:300,moves:900,start:2,term:12};
 var national={id:'manual-rates-national',name:'New national deal',national:true,regions:['mid','north'],region:'mid',minimum:200,spaces:600,moves:1800,start:2,term:12};state.tenders=[reg,national];state.bids={};`);
 return g;
}
function getBids(g){return JSON.parse(g.run('JSON.stringify(state.bids)'));}

test('regional bids start blank and ignore legacy seeded rates',()=>{
 const g=fixture();g.run("state.settings={storage:88,handling:77};");
 assert.doesNotMatch(g.run('d27Bids()'),/Default prices|Bid on all that fit|Est\. revenue \/ month/);
 g.run('d27Tender(0,{})');
 const popup=g.el('dialog').innerHTML;
 assert.doesNotMatch(popup,/placeholder=|value="/);
 assert.match(popup,/id="d27-submit-manual-rates-regional"[^>]*disabled/);
 g.run('bidAll();placeBid(reg.id);d27FinishBid(0,false)');
 assert.deepEqual(getBids(g),{});
 Object.assign(g.el('s-manual-rates-regional'),{id:'s-manual-rates-regional',value:'0'});
 g.run("d27Quote(document.getElementById('s-manual-rates-regional'));d27FinishBid(0,false)");
 assert.equal(g.el('d27-submit-manual-rates-regional').disabled,true);
 assert.deepEqual(getBids(g),{});
 Object.assign(g.el('h-manual-rates-regional'),{id:'h-manual-rates-regional',value:'2.25'});
 g.run("d27Quote(document.getElementById('h-manual-rates-regional'))");
 assert.equal(g.el('d27-submit-manual-rates-regional').disabled,false);
 assert.match(g.el('q-manual-rates-regional').textContent,/2,025/);
 g.run('d27FinishBid(0,false)');
 assert.deepEqual(getBids(g),{'manual-rates-regional':{storage:0,handling:2.25}});
 assert.match(g.run('d27Bids()'),/Est\. revenue \/ month/);
 g.run('d27Tender(0,{})');
 assert.match(g.el('dialog').innerHTML,/Your storage price.*£0.*Your move price.*£2\.25/);
 assert.equal(g.run('home.contracts[0].storage'),12);
});

test('national rates start blank, update quotes, and block invalid or missing rates',()=>{
 const g=fixture();g.el('d34-split-0').value='300';
 g.run('d34View(1,{})');
 assert.doesNotMatch(g.el('dialog').innerHTML,/id="d34-(?:handling|storage)"[^>]+value=/);
 assert.equal(g.el('d34-submit').disabled,true);
 g.el('d34-storage').value='1001';
 g.el('d34-handling').value='2.50';
 g.run('d34Refresh(1);d34Submit(1,false)');
 assert.match(g.el('d34-quote').textContent,/from £0 to £1,000/);
 assert.deepEqual(getBids(g),{});
 g.el('d34-storage').value='0';
 g.run('d34Refresh(1)');
 assert.equal(g.el('d34-submit').disabled,false);
 assert.match(g.el('d34-quote').textContent,/4,500/);
 g.run('d34Submit(1,false)');
 assert.deepEqual(getBids(g),{'manual-rates-national':{storage:0,handling:2.5,shares:[300,300]}});
 g.run('d34View(1,{})');
 assert.match(g.el('dialog').innerHTML,/Storage rate.*£0.*Move rate.*£2\.5/);
});

test('comparison leaves revenue blank until the player has bid prices',()=>{
 const g=fixture();
 assert.equal(g.run('d35TenderView(reg).gross'),null);
 g.run("state.bids[reg.id]={storage:13,handling:3}");
 assert.equal(g.run('d35TenderView(reg).gross'),6600);
});

test('defaults start blank, require a pair, persist, and only bulk-bid eligible unbid regional work',()=>{
 const g=fixture();
 g.run("state.settings={storage:88,handling:77};d27BidDefaults({})");
 assert.match(g.el('dialog').innerHTML,/id="d27-default-storage"[^>]*value=""/);
 assert.match(g.el('dialog').innerHTML,/id="d27-default-handling"[^>]*value=""/);
 assert.equal(g.run('bidAll()'),false);
 g.el('d27-default-storage').value='0';g.run('d27SaveDefaults()');
 assert.equal(g.run('state.bidDefaults'),undefined);
 g.el('d27-default-handling').value='4.31';g.run('d27SaveDefaults()');
 g.run("state.tenders.push({...reg,id:'existing'}, {...reg,id:'does-not-fit',spaces:999999});state.bids.existing={storage:33,handling:14};bidAll();");
 assert.deepEqual(getBids(g),{existing:{storage:33,handling:14},'manual-rates-regional':{storage:0,handling:4.31}});
 assert.equal(g.run('home.contracts[0].storage'),12);
 const copy=boot(app,92,g.store);assert.equal(copy.run('state.bidDefaults.handling'),4.31);
});
