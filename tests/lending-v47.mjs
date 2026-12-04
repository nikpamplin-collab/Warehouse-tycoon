import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile,boot,setup,planHandling} from './runtime.mjs';

const app=compile(new URL('..',import.meta.url).pathname);
function play(seed=26,mode=''){const g=boot(app,seed);if(mode)g.el('d25-mode').value=mode;setup(g);g.run('var c=state.player,s=selectedSite();');return g;}

test('starter explains the unlock, repeat draw, lifetime allowance and window',()=>{
 const g=play();
 assert.equal(g.run('d26StarterOffer(c).available'),25000);
 g.run('d26BorrowStarter()');
 assert.equal(g.run('d26StarterOffer(c).blocker'),'trading');
 assert.match(g.run('d26StarterOffer(c).explanation'),/Two more draws of up to £25,000.*0 of 3/);
 g.run('state.month=4;c.history=[{},{},{}]');
 assert.equal(g.run('d26StarterOffer(c).available'),50000);
 g.run('d26BorrowStarter();d26BorrowStarter();v18Prepay(c,75000)');
 assert.equal(g.run('d26StarterOffer(c).blocker'),'used');
 assert.match(g.run('d26StarterOffer(c).explanation'),/£75,000.*doesn’t reset/);
 g.run('state.month=13');
 assert.equal(g.run('d26StarterOffer(c).blocker'),'expired');
 const mode=play(26,'cash');
 assert.equal(mode.run('d26StarterOffer(c).blocker'),'mode');
 const maxed=play();
 maxed.run('d26Loan(c,350000,36,"business")');
 assert.equal(maxed.run('d26StarterOffer(c).blocker'),'debt');
});

test('business loan diagnoses distinct gates without softening them',()=>{
 const g=play();
 assert.equal(g.run('v18LoanOffer(c).blocker'),'trading');
 g.run('c.history=Array.from({length:9},(_,i)=>({profit:i<5?20000:-40000}))');
 assert.equal(g.run('v18LoanOffer(c).blocker'),'profit');
 assert.match(g.run('v18LoanOffer(c).explanation'),/5 of the last 9.+at least 6/);
 g.run('c.history[5].profit=20000');
 assert.equal(g.run('v18LoanOffer(c).blocker'),'collateral');
 assert.match(g.run('v18LoanOffer(c).explanation'),/Limited by owned assets/);
 g.run('s.racks=8');
 assert.equal(g.run('v18LoanOffer(c).blocker'),'earnings');
 g.run('c.history[8].profit=-45000');
 assert.match(g.run('v18LoanOffer(c).explanation'),/−£556\/month/);
 g.run('c.history.forEach(r=>r.profit=35000);d26Loan(c,350000,36,"business");s.ownedExtensions=3;c.cash=1500000');
 assert.equal(g.run('v18LoanOffer(c).blocker'),'debt');
 assert.match(g.run('v18LoanOffer(c).explanation'),/£350,000 debt cap/);
});

test('healthy single-site trading can qualify without buying property after the starter loan',()=>{
 const g=play();
 g.run('d26BorrowStarter();s.racks=8;c.history=Array.from({length:9},(_,i)=>({profit:i<3?-5000:15000}));c.last=c.history.at(-1);for(let i=0;i<9;i++)v18LoanPayment(c);state.month=10');
 assert.equal(g.run('v18OwnedValue(c)'),120000);
 assert.ok(g.run('v18LoanOffer(c).available')>=25000);
 assert.equal(g.run('v18LoanOffer(c).blocker'),null);
 assert.equal(g.run('d26StarterOffer(c).available'),50000);
});

test('fit-out, profitable bids and staffing lead to follow-on credit in real seeded turns',()=>{
 const rows=[31,41,51,67,79,91,108,143].map(seed=>{
  const g=play(seed);
  return g.run(planHandling+`(()=>{
   let firstCredit=null,firstFullDraw=null,month4Starter=0;
   for(let m=1;m<=18&&!state.finished;m++){
    if(m===1){d26BorrowStarter();for(let i=0;i<5;i++)buyRack();hs();dot17ToggleSiteOps('stock');}
    if(m===2)for(let i=0;i<4;i++)buyRack();
    if(m===4)month4Starter=d26StarterAvailable(c);
    const live=contracts(s,m+1),tenders=state.tenders.filter(t=>availableSite(c,t)&&t.region==='mid'&&t.start===m+1).sort((a,b)=>b.spaces-a.spaces);
    let booked=live.reduce((a,k)=>a+k.spaces,0),moves=live.reduce((a,k)=>a+k.moves,0);
    for(const t of tenders){
     if(t.spot||t.spaces+booked>siteSpace(s)||!planHandling(s,moves+t.moves))continue;
     state.bids[t.id]={storage:13,handling:5};booked+=t.spaces;moves+=t.moves;
    }
    saveHandling(s,planHandling(s,moves));
    const q=v18LoanOffer(c);
    if(!firstCredit&&q.available)firstCredit={m,available:q.available};
    if(!firstFullDraw&&q.available>=25000)firstFullDraw={m,available:q.available};
    nextMonth(true);
   }
   return {firstCredit,firstFullDraw,month4Starter,cash:Math.round(c.cash),alive:!state.finished};
  })()`);
 });
 assert.ok(rows.every(r=>r.month4Starter===50000),JSON.stringify(rows));
 assert.ok(rows.filter(r=>r.firstFullDraw).length>=6,JSON.stringify(rows));
 assert.ok(rows.every(r=>r.alive),JSON.stringify(rows));
 console.log('Lending playtest:',JSON.stringify(rows));
});
