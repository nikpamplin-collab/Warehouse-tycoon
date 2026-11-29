import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('..',import.meta.url).pathname);
function play(){const g=boot(app,111);setup(g);g.run('var c=state.player,s=selectedSite();');return g;}
test('22% corporation tax is charged on positive company profit only, after interest and before principal',()=>{
 const g=play();
 g.run(`c.sites.push(site('north'));d26Loan(c,100000,36,'starter');
   runSite=(_,w)=>({profit:w===s?24500:-4500,storage:29500,handling:0,missed:0});
   var start=c.cash, r=companyMonth(c,1);`);
 assert.equal(g.run('r.profitBeforeTax'),19333.33);
 assert.equal(g.run('r.corporationTax'),4253.33);
 assert.equal(g.run('r.profit'),15080);
 assert.equal(g.run('Math.round((c.cash-start)*100)/100'),g.run('Math.round((r.profit-r.principal)*100)/100'));
 assert.equal(g.run('d43CorporationTax(-1250)'),0);
 assert.equal(g.run('d43CorporationTax(0)'),0);
 assert.equal(g.run('d43CorporationTax(12.34)'),2.71);
 g.run('report([],[]);');assert.match(g.el('dialog').innerHTML,/Corporation tax: £4,253/);
 g.run('go("history");');assert.match(g.u(),/Profit after tax/i);
 g.run('runRivalSite=()=>({profit:100000,management:0});var r2=companyMonth(state.rivals[0],1);');assert.equal(g.run('r2.corporationTax'),undefined);
});
test('workforce mood responds to management, welfare cushions a fall, and actual capacity reflects mood',()=>{
 const g=play();
 const a=Array.from(g.run(`(()=>{
   const simulate=(people,mood,tier)=>{const w={...s,staff:4,shiftStaff:[4,0,0],mheTrucks:4,welfareTier:tier,peopleMood:mood,managers:1,peopleHires:[{id:'ops',role:'ops',people,experience:people,salary:3000}]};
    const before=siteCapacity(w,managementPenalty(c,w));DOT30People.record(w,1,{demand:1,handled:1});
    const first=w.peopleMood;DOT30People.record(w,1,{demand:1,handled:1});
    return {change:first-mood,same:first===w.peopleMood,before,after:siteCapacity(w,managementPenalty(c,w))};
   };
   return [simulate(1,6,0),simulate(1,6,3),simulate(10,3,0)];
 })()`));
 assert.equal(a[0].change,-2.5);assert.equal(a[2].change,2.5);
 assert.ok(a[1].change<0&&a[1].change>a[0].change);
 assert.ok(a.every(x=>x.same));
 assert.ok(a[0].after<a[0].before*.9&&a[2].after>a[2].before*1.1);
});
test('lending cap applies to every route and terms on legacy debt remain unchanged',()=>{
 const g=play();
 g.run("c.cash=4e6;c.history=Array.from({length:9},()=>({profit:80000}));s.ownedExtensions=5;d26Loan(c,1700000,300,'extension');var old=JSON.stringify(c.loans[0]);");
 assert.equal(g.run('d43Debt(c).overallRoom'),300000);
 assert.equal(g.run('v18LoanOffer(c).available'),300000);
 assert.match(g.run("d40Quote('north').reasons.join(' ')"),/£2,000,000/);
 assert.equal(g.run("d40Order('north',true)"),false);
 g.run('v18Draw(c,400000);');assert.equal(g.run('c.debt'),2000000);
 assert.equal(g.run('JSON.stringify(c.loans[0])'),g.run('old'));
 assert.equal(g.run('d26StarterAvailable(c)'),0);
 assert.equal(g.run('v18Draw(c,25000)'),0);
});
test('mortgage considers a temporary loss, recent profit and already committed debt and construction',()=>{
 const g=play();
 g.run('c.cash=2e6;c.history=Array.from({length:9},(_,i)=>({profit:i===3?-5000:35000}));');
 assert.equal(g.run('d26MortgageOffer(s).available'),true);
 g.run('c.history[8].profit=-5000');
 assert.equal(g.run('d26MortgageOffer(s).available'),false);
 g.run('c.history[8].profit=35000;d26TakeMortgage()');
 assert.equal(g.run('c.debt'),700000);
 assert.match(g.run("d40Quote('north').reasons.join(' ')"),/existing mortgage-funded build/);
});
test('published v42 save migrates without rewriting prior history, debt or handling grace',()=>{
 const g=play();
 g.run("state.month=18;c.history=[{month:17,profit:12345}];s.peopleMood=3.5;d26Loan(c,750000,300,'extension');");
 const old=g.run('JSON.stringify(state)'),store=new Map([['warehouse_tycoon_dotv42',old]]);
 const m=boot(app,111,store);
 assert.equal(m.run('state.month'),18);
 assert.equal(m.run('state.handlingGraceMonth'),undefined);
 assert.equal(m.run('state.player.history[0].corporationTax'),undefined);
 assert.equal(m.run('state.player.history[0].profit'),12345);
 assert.equal(m.run('state.player.loans[0].payment'),5788.62);
 assert.equal(m.run('selectedSite().peopleMood'),3.5);
 assert.equal(store.get('warehouse_tycoon_dotv42'),old);
});
test('owned assets, not headline revenue or unbuilt space, secure standard credit',()=>{
 const g=play();
 g.run("c.history=Array.from({length:9},()=>({profit:90000,storage:250000}));s.projects=[{type:'Expansion',remaining:6,cost:1e6}];");
 assert.equal(g.run('v18LoanOffer(c).available'),0);
 g.run('s.projects=[];s.ownedExtensions=3;');
 assert.equal(g.run('v18LoanOffer(c).available'),350000);
 g.run('v18Draw(c,500000)');
 assert.equal(g.run('c.debt'),350000);
 assert.equal(g.run('v18LoanOffer(c).available'),0);
 assert.equal(g.run('d26StarterAvailable(c)'),0);
});
test('only an operations manager removes the per-site mood cap, without resetting morale',()=>{
 const g=play();
 g.run("s.peopleMood=9;s.hs=true;s.stockController=true;");
 assert.equal(g.run('DOT30People.mood(s)'),5);
 assert.equal(g.run('DOT30People.influence(s).productivity'),.95);
 g.run('DOT31Welfare.buy(state,s,3);DOT30People.record(s,1,{})');
 assert.equal(g.run('s.peopleMood'),5);
 g.run('var p=DOT30People.hire(state,s,"ops",DOT30People.pool(state,s,"ops")[0].id);p.people=p.experience=10;');
 assert.equal(g.run('DOT30People.mood(s)'),5);
 g.run('DOT30People.record(s,2,{})');
 assert.equal(g.run('DOT30People.mood(s)'),7.5);
 g.run('DOT30People.release(state,s,"ops",p.id)');
 assert.equal(g.run('s.peopleMood'),5);
 assert.equal(g.run('s.peopleMoodTrend'),-1);
 g.run('s.managers=1;s.peopleMood=1;');
 assert.equal(g.run('DOT30People.influence(s).productivity'),.75);
});
