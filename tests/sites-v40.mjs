import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
const game=()=>{const g=boot(app,30);setup(g);return g;};

test('Northern England prices construction plus land and offers a separate 25-year site loan',()=>{
 const g=game();
 assert.equal(g.run("d40Quote('north').cost"),1250000);
 assert.equal(g.run("d40Quote('north').deposit"),375000);
 assert.equal(g.run("d40Quote('north').loan"),875000);
 assert.equal(g.run("d40Quote('south').cost"),1750000);
 assert.equal(g.run("d40Order('north',true)"),false);
 assert.equal(g.run("d40Order('invalid',false)"),false);
 g.run('state.player.cash=700000;state.player.history=Array.from({length:9},()=>({profit:24000}))');
 assert.equal(g.run("d40Quote('north').mortgageOK"),true);
 assert.equal(g.run("d40Order('north',true)"),true);
 assert.equal(g.run('state.player.cash'),325000);
 assert.equal(g.run('state.player.debt'),875000);
 assert.equal(g.run('state.player.loans[0].months'),300);
 assert.equal(g.run('state.player.loans[0].purpose'),'new-site');
 assert.equal(g.run('state.player.loans[0].region'),'north');
 assert.equal(g.run("d40Order('north',true)"),false);
 g.run('nextMonth(true)');
 assert.equal(g.run('state.player.loans[0].months'),299);
 assert.ok(g.run('state.player.last.interest')>0);
 assert.ok(g.run('state.player.last.principal')>0);
});

test('site finance checks existing obligations, not just this payment or spot trading',()=>{
 const g=game();
 g.run("state.player.cash=900000;state.player.history=Array.from({length:9},()=>({profit:12000}));");
 assert.equal(g.run("d40Quote('north').mortgageOK"),true);
 g.run("d26Loan(state.player,750000,300,'extension')");
 assert.equal(g.run("d40Quote('north').mortgageOK"),false);
 assert.match(g.run("d40Quote('north').reasons.join(' ')"),/total monthly loan payments/);
 g.run("state.player.history.forEach(r=>{r.profit=20000;r.spotRevenue=18000})");
 assert.equal(g.run("d40Quote('north').mortgageOK"),false);
 g.run("state.player.history.forEach(r=>{r.profit=40000;r.spotRevenue=0});state.player.cash=375000;");
 assert.equal(g.run("d40Quote('north').mortgageOK"),false);
 assert.match(g.run("d40Quote('north').reasons.join(' ')"),/operating reserve/);
});

test('cash-funded worksite has no capacity, overhead or national bids until commissioned',()=>{
 const g=game();
 g.run("state.player.cash=4e6;pickRegion('north');go('investment');");
 assert.match(g.u(),/£1,250,000/);
 assert.equal(g.run("d40Order('north',false)"),true);
 assert.equal(g.run('state.player.cash'),2750000);
 assert.equal(g.run('state.player.debt'),0);
 assert.equal(g.run("owned(state.player,'north').length"),0);
 assert.match(g.u(),/Warehouse under construction/);
 assert.equal(g.run("d40Order('north',false)"),false);
 g.run("tab='office';D27.region='north';D32.selected='build-north';render()");
 assert.match(g.u(),/data-construction="new-site"/);
 assert.match(g.u(),/25,000 sq ft · 6 mo left/);
 g.run('for(let i=0;i<5;i++)nextMonth(true)');
 assert.equal(g.run("d40Pending('north').remaining"),1);
 assert.equal(g.run('d34Unlocked()'),false);
 assert.equal(g.run('state.tenders.some(t=>t.national)'),false);
 const previous=g.run('state.player.last.rent');
 g.run('var completed=nextMonth(true)');
 assert.equal(g.run('state.player.last.rent'),previous);
 assert.equal(g.run('d34Unlocked()'),true);
 assert.equal(g.run('state.tenders.filter(t=>t.national).length'),1);
 assert.equal(g.run("owned(state.player,'north')[0].ownedSiteCost"),1250000);
 assert.match(g.run('completed.progressNotes.join(" ")'),/opened/);
 assert.equal(g.run("!!d40Pending('north')"),false);
 g.run('nextMonth(true)');
 assert.equal(g.run('state.player.last.rent'),previous+21875);
});

test('an older saved Northern site stays open without a new mortgage, and a pending build survives reload',()=>{
 const g=game();
 g.run("state.player.cash=2e6;state.player.sites.push(site('north'));save()");
 const key=g.run('key'),before=g.store.get(key), store=new Map([['warehouse_tycoon_dotv39',before]]);
 const imported=boot(app,30,store);
 assert.equal(imported.run("owned(state.player,'north').length"),1);
 assert.equal(imported.run('state.player.debt'),0);
 assert.equal(imported.run("d40Builds().length"),0);
 assert.equal(store.get('warehouse_tycoon_dotv39'),before);
 imported.run("d40Order('south',false);nextMonth(true)");
 const reloaded=boot(app,30,store);
 assert.equal(reloaded.run("d40Pending('south').remaining"),5);
 assert.equal(reloaded.run("owned(state.player,'south').length"),0);
});
