/* DOTv26: early working capital, project-only mortgages, and physical capacity. */
const D26=Object.freeze({starter:75000,starterUntil:12,starterUnlockMonths:3,mortgageShare:.775,mortgageMonths:300,profitMonths:7,reserveMonths:1.5});
const d26FreePlay=()=>!state.challenge;
function d26StarterOffer(c){
 const used=c.starterBorrowed||0, completed=c.history.length, unlock=D26.starterUnlockMonths;
 const allDrawsUnlocked=completed>=unlock;
 const unlocked=allDrawsUnlocked?D26.starter:V18.drawStep;
 const allowanceLeft=Math.max(0,unlocked-used), room=d43Debt(c).businessRoom;
 const blocker=!d26FreePlay()?'mode':state.finished||c!==state.player?'closed':state.month>D26.starterUntil?'expired':
  !allowanceLeft?(allDrawsUnlocked?'used':'trading'):!room?'debt':null;
 const available=blocker?0:Math.min(room,allowanceLeft);
 let explanation;
 if(blocker==='mode')explanation='The starter loan is only available in Free Play.';
 else if(blocker==='closed')explanation='No active player business.';
 else if(blocker==='expired')explanation='The starter loan closed at the end of month 12.';
 else if(blocker==='used')explanation=`You’ve drawn the full ${fmt(D26.starter)}. Repaying it doesn’t reset this allowance.`;
 else if(blocker==='trading')explanation=`Starter draw used. Two more draws of up to ${fmt(V18.drawStep)} unlock after ${unlock} completed months (${completed} of ${unlock} so far).`;
 else if(blocker==='debt')explanation='No room under your current debt limit.';
 else if(room<allowanceLeft)explanation=`Your debt limit leaves ${fmt(room)} of your ${fmt(allowanceLeft)} unlocked allowance available.`;
 else if(!allDrawsUnlocked)explanation=`First draw available. Two more draws of up to ${fmt(V18.drawStep)} unlock after ${unlock} completed months.`;
 else explanation=`${fmt(used)} drawn of the ${fmt(D26.starter)} allowance. Draw up to ${fmt(V18.drawStep)} at a time until the end of month ${D26.starterUntil}.`;
 return {available,used,unlocked,allowanceLeft,room,blocker,explanation};
}
function d26StarterAvailable(c){return d26StarterOffer(c).available;}
function d26Loan(c,n,months,purpose){
 const l={balance:n,rate:V18.loanRate,payment:loanRound(monthlyPayment(n,V18.loanRate,months)),months,purpose};
 syncV18Loans(c).push(l);
 c.debt=loanRound(c.debt+n);
 return l;
}
function d26BorrowStarter(){
 const c=state.player,n=Math.min(V18.drawStep,d26StarterAvailable(c));
 if(!n)return;
 d26Loan(c,n,V18.loanTerm,'starter');
 c.starterBorrowed=(c.starterBorrowed||0)+n;c.cash=Math.round((c.cash+n)*100)/100;
 save();render();
}
function d43MortgageRisk(c,loan,payment,addedOverhead){
 const debt=d43Debt(c),trading=d43Trading(c);
 const base=Math.max(0,playerRecurringCosts(c)-(c.debt||0)*V18.loanRate);
 const future=d40Builds(c).reduce((n,b)=>n+playerSiteOverhead({region:b.region,sections:1}),0)+
  total(c,s=>s.projects.filter(p=>p.type==='Expansion').length*playerSiteOverhead({...s,sections:1}));
 const existing=debt.service, reserve=Math.ceil(D26.reserveMonths*(base+existing+future+addedOverhead+payment));
 const reasons=[];
 if(trading.months<V18.tradingMonths||trading.profitable<D26.profitMonths||trading.latest<2)
  reasons.push('Need 7 profitable months out of 9, including the last 2 ('+trading.profitable+'/9 profitable).');
 else if(trading.earnings<V18.loanCover*(existing+payment))
  reasons.push('Recurring earnings must be at least 1.5× total monthly loan payments: '+fmt(V18.loanCover*(existing+payment))+' required.');
 if(debt.overallRoom<loan)reasons.push('This mortgage would exceed the '+fmt(V18.totalDebtCap)+' company debt limit.');
 if(c.sites.some(w=>w.projects.some(p=>p.mortgaged))||d40Builds(c).some(b=>b.mortgaged))
  reasons.push('Finish your existing mortgage-funded build first.');
 return {trading,existing,reserve,reasons};
}
function d26MortgageOffer(s){
 const c=state.player,loan=V18.extensionCost*D26.mortgageShare,deposit=V18.extensionCost-loan;
 const payment=loanRound(monthlyPayment(loan,V18.loanRate,D26.mortgageMonths));
 const expansionOverhead=playerSiteOverhead({...s,region:s?.region,sections:1});
 const bank=d43MortgageRisk(c,loan,payment,expansionOverhead);
 const used=s?contracts(s).reduce((n,k)=>n+k.spaces,0)/Math.max(1,siteSpace(s)):0;
 const reserve=bank.reserve;
 const reasons=[];
 if(!d26FreePlay())reasons.push('Only available in free play.');
 if(state.finished||!s||!c.sites.includes(s))reasons.push('No trading warehouse selected.');
 if(s?.projects.some(p=>p.type==='Expansion'))reasons.push('An extension is already under way at this site.');
 reasons.push(...bank.reasons);
 if(c.cash<deposit+reserve)reasons.push('Have '+fmt(deposit+reserve)+' cash for the deposit and operating reserve.');
 return {loan,deposit,payment,reserve,used,streak:bank.trading.profitable,reasons,available:!reasons.length};
}
function d26ConfirmMortgage(){
 const q=d26MortgageOffer(selectedSite());if(!q.available)return;
 dialog('<h2>Order the extension with a mortgage?</h2><p>Pay '+fmt(q.deposit)+' now. The bank pays '+fmt(q.loan)+' directly towards the build. Repay about '+fmt(q.payment)+' a month over 25 years at an 8% annual rate, starting when you complete this month.</p><p>Racking is extra. Running costs increase when the extension opens in '+EXPANSION_MONTHS+' months. You cannot cancel this order after drawing the mortgage.</p><div class="modal-actions"><button class="btn secondary" onclick="closeDialog()">Back</button><button class="btn" onclick="d26TakeMortgage()">Confirm mortgage</button></div>');
}
function d26TakeMortgage(){
 const s=selectedSite(),c=state.player,q=d26MortgageOffer(s);if(!q.available)return;
 d26Loan(c,q.loan,D26.mortgageMonths,'extension');
 c.cash=loanRound(c.cash-q.deposit);
 s.projects.push({type:'Expansion',remaining:EXPANSION_MONTHS,cost:V18.extensionCost,mortgaged:true});
 closeDialog();save();render();
}
function d26MortgageCard(s){
 if(!d26FreePlay())return '';
 const q=d26MortgageOffer(s);
 return '<h3>Extension mortgage</h3><p><b>'+q.streak+' profitable months in the latest nine</b> · '+Math.floor(q.used*100)+'% of this site’s space booked this month.</p><p>'+fmt(q.deposit)+' cash deposit · '+fmt(q.loan)+' loan · about '+fmt(q.payment)+'/month for 25 years.</p><p>Cash now: '+cash(state.player)+' · cash after deposit: '+money(state.player.cash-q.deposit)+'. Undrawn credit does not count as cash.</p><p>First payment this month. Keep at least '+fmt(q.reserve)+' cash after the deposit. The mortgage pays only for construction. Budget for extra racking and higher running costs before ordering.</p>'+
 (q.reasons.length?'<ul class="list">'+q.reasons.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul>':'')+
 '<button class="btn secondary" onclick="d26ConfirmMortgage()" '+(!q.available?'disabled':'')+'>Use extension mortgage</button>';
}
function d26Bank(){
 const c=state.player,q=v18LoanOffer(c),starter=d26StarterAvailable(c);
 const card=d26FreePlay()?'<section class="d21-sub"><h3>Starter loan</h3><p>Up to £75,000 in your first 12 months. £25,000 available from opening; the rest after three completed months. 8% annual rate, repaid over 36 months. Repayments do not renew the allowance.</p><p>'+fmt(starter)+' left to borrow'+(state.month>12?' · First-year window closed':'')+'.</p><button class="btn" onclick="d26BorrowStarter()" '+(!starter?'disabled':'')+'>Borrow '+fmt(Math.min(V18.drawStep,starter)||V18.drawStep)+' starter cash</button></section>':'';
 return card+d17Bank()+'<p class="muted">For a 25-year extension mortgage, open Sites &amp; expansion.</p>';
}
function d26Infrastructure(s){
 const doors=DOT17Facilities.doorCount(s), q=DOT17Facilities.quote(s,DOT17Facilities.DOCK);
 const shifts=dot19ShiftCount(s);
 const next=d21Projection(s);
 const nowSpace=siteSpace(s), nextSpace=d21Storage(s);
 const extra=q.available?d21Projection(s,[{type:DOT17Facilities.DOCK,remaining:1}]):next;
 const futureShifts=dot19TargetRoster(s,state.month+1).filter(n=>n>0).length;
 return '<section class="d21-option" id="d17-facilities"><h3>Racking &amp; dock capacity</h3>'+
 '<div class="d21-line"><span>Pallet spaces</span><strong>'+num(nowSpace)+'</strong></div>'+
 '<div class="d21-line"><span>Dock doors ready to use</span><strong>'+num(doors)+'</strong></div>'+
 '<p>'+num(DOT17Facilities.dockCapacity(s,shifts))+' pallet moves per month through the docks on currently staffed shifts. Receipt and despatch share this limit. A new door takes one month.</p>'+
 '<p>Next month with existing orders: '+num(nextSpace)+' pallet spaces and '+num(DOT17Facilities.doorCount(next))+' dock doors.'+(q.queued?' A dock door is already on order.':'')+'</p>'+
 (q.available?'<p>With one more door: '+num(DOT17Facilities.dockCapacity(next,futureShifts))+' → '+num(DOT17Facilities.dockCapacity(extra,futureShifts))+' moves the docks can handle next month on the saved shift plan. Staff can still limit output.</p>':!q.queued?'<p>The available dock positions are already built or on order.</p>':'')+
 '<button class="btn secondary" onclick="orderWarehouseFacility(\'dock\')" '+(!q.available||state.finished||state.player.cash<q.cost?'disabled':'')+'>Order dock door · '+fmt(q.cost)+'</button></section>';
}


/* A new-region warehouse is work in progress, not a trading site. */
function d40Builds(c=state.player){return c.siteBuilds||[];}
function d40Pending(id){return d40Builds().find(b=>b.region===id);}
function d40Quote(id){
 const c=state.player,r=regions.find(x=>x.id===id);
 if(!r)return null;
 const cost=V18.extensionCost+r.cost, loan=loanRound(cost*D26.mortgageShare), deposit=cost-loan;
 const payment=loanRound(monthlyPayment(loan,V18.loanRate,D26.mortgageMonths)), operating=playerSiteOverhead({region:id,sections:1});
 const bank=d43MortgageRisk(c,loan,payment,operating);
 const {reserve,existing}=bank;
 const available=!state.finished&&!owned(c,id).length&&!d40Pending(id);
 const reasons=[...bank.reasons];
 if(c.cash<deposit+reserve)reasons.push('Have '+fmt(deposit+reserve)+' cash for the deposit and operating reserve.');
 return {cost,loan,deposit,payment,operating,existing,reserve,reasons,cashOK:available&&c.cash>=cost,mortgageOK:available&&!reasons.length};
}
function d40Order(id,mortgage=false){
 const c=state.player,q=d40Quote(id);
 if(!q||!(mortgage?q.mortgageOK:q.cashOK))return false;
 if(mortgage){const loan=d26Loan(c,q.loan,D26.mortgageMonths,'new-site');loan.region=id;}
 c.cash=loanRound(c.cash-(mortgage?q.deposit:q.cost));
 (c.siteBuilds??=[]).push({region:id,cost:q.cost,mortgaged:mortgage,remaining:EXPANSION_MONTHS});
 selected=id;selectedSiteId=null;
 if(D27.modalOpen)d27Close(false);
 save();render();document.getElementById('d40-site-build')?.focus({preventScroll:true});
 return true;
}
function d40Advance(){
 const c=state.player, notes=[];
 if(c.bankrupt)return notes;
 const next=[];
 for(const b of d40Builds(c)){
  if(--b.remaining>0){next.push(b);continue;}
  const s=site(b.region);s.ownedSiteCost=b.cost;c.sites.push(s);
  notes.push(s.name+' opened · 25,000 sq ft ready to fit out.');
 }
 if(c.siteBuilds)c.siteBuilds=next;
 return notes;
}
function d40Confirm(id,mortgage,source){
 const q=d40Quote(id);
 if(!q||!(mortgage?q.mortgageOK:q.cashOK))return;
 const details=mortgage?'Pay '+fmt(q.deposit)+' now. The bank pays '+fmt(q.loan)+' directly towards the build. Repay about '+fmt(q.payment)+' a month for 25 years at 8%, starting when you complete this month.':'Pay '+fmt(q.cost)+' in cash now. No new loan.';
 d27Modal('Build in '+regionOf(id).name+'?','<p>'+details+'</p><p>The 25,000 sq ft warehouse opens in '+EXPANSION_MONTHS+' months. Site overhead of '+fmt(q.operating)+'/month starts on opening. Racking and staff are extra. Build orders cannot be cancelled.</p>'+d27Button(mortgage?'Confirm site mortgage':'Confirm cash purchase',"d40Order('"+id+"',"+mortgage+")",false,'wide'),source);
}
function d40Invest(id){
 const b=d40Pending(id),q=d40Quote(id);
 if(b)return d27Panel('<div class="d27-with-info"><h3 id="d40-site-build" tabindex="-1">Warehouse under construction</h3></div>'+d27Numbers([['Months left',num(b.remaining)],['New floor area','25,000 sq ft'],['Funding',b.mortgaged?'Site mortgage':'Cash']])+d27Button('View construction on Home',"goFromNav('office');d32Region('"+id+"');d32Select(d32RegionSites('"+id+"').findIndex(e=>e.build))",false,'wide quiet'),'','d27-buy');
 if(!q)return '';
 const help='<p>Base build: '+fmt(V18.extensionCost)+'. Regional land: '+fmt(q.cost-V18.extensionCost)+'. Site overhead starts on opening at '+fmt(q.operating)+'/month. Racking and staff are extra.</p><p>The 25-year mortgage has a '+(Math.round(1000*(1-D26.mortgageShare))/10)+'% deposit and an 8% annual rate. The bank checks your trading record, all loan payments and cash reserve.</p>'+(q.reasons.length?'<ul>'+q.reasons.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'');
 return d27Panel('<div class="d27-with-info"><h3>Open warehouse</h3>'+d27Info('newsite','New warehouse in '+regionOf(id).name,help)+'</div>'+
  d27Numbers([['Full cost',fmt(q.cost)],['Build time',EXPANSION_MONTHS+' months'],['Floor area','25,000 sq ft']])+
  d27Button('Open warehouse',"d40Confirm('"+id+"',false,this)",!q.cashOK,'wide quiet')+
  '<div class="d27-with-info"><h3>25-year site mortgage</h3>'+d27Info('newsite-loan','Site mortgage',help)+'</div>'+
  d27Numbers([['Deposit',fmt(q.deposit)],['New payment / month',fmt(q.payment)],['All loan payments / month',fmt(q.existing+q.payment)]])+
  d27Button('Use site mortgage',"d40Confirm('"+id+"',true,this)",!q.mortgageOK,'wide'),'','d27-buy');
}
