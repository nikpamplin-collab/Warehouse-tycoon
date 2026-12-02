/* Solo career finish and opt-in community leaderboard. */
const D45Hall=Object.freeze({
 months:360,
 endpoint:'https://warehouse-tycoon-duel.nik-pamplin.workers.dev/api/hall-of-fame'
});
let d45HallRequest=0;
function d45HallFinish(g,m){
 if(m!==D45Hall.months||g.challenge||g.finished||g.player.bankrupt||g.careerResult)return;
 const cash=Math.round(g.player.cash*100),debt=Math.round(d43Debt(g.player).balance*100);
 const id=globalThis.crypto?.randomUUID?.()||null;
 g.careerResult={id,month:m,cash,debt,score:cash-debt};

}
function d45HallLegacy(g){
 // Allow long-running older saves to continue without inventing a year-30 score.
 if(g.careerResult&&!g.player.bankrupt)g.finished=false;
}
function d45HallMoney(n){
 return new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:2,minimumFractionDigits:2}).format(n/100);
}
function d45HallButton(){
 return d27Button('🏆 Hall of Fame','d45HallOpen(this)',false,'quiet d45-hall-menu');
}
function d45HallResult(source){
 const r=state.careerResult;
 if(!r)return;
 if(r.legacy){
  d27Modal('Career complete','<p>This save had already passed year 30 before the Hall of Fame was added. The game did not record the loan balance at that point, so there is no ranked score for this career.</p>'+d27Button('Hall of Fame','d45HallOpen(this)'),source);
  return;
 }
 d27Modal('Year 30 complete','<div class="d45-hall-finish"><span class="d45-hall-trophy" aria-hidden="true">🏆</span><p>Your locked career score</p><strong class="d45-hall-score">'+d45HallMoney(r.score)+'</strong><p>Cash '+d45HallMoney(r.cash)+' − loans and mortgages '+d45HallMoney(r.debt)+'</p><p id="d45-hall-rank" role="status">'+(r.entered?'Checking your Hall of Fame place…':'Enter the Hall of Fame to see your rank.')+'</p>'+(r.entered?d27Button('View Hall of Fame','d45HallOpen(this)'):r.id?'<label for="d45-hall-alias">Name to show on the leaderboard</label><input id="d45-hall-alias" maxlength="32" autocomplete="off" placeholder="Choose a nickname"><p>Only your nickname, score and mode are shown.</p>'+d27Button('Enter Hall of Fame','d45HallSubmit(this)'):'<p>Your browser could not create a leaderboard entry. Your score is saved on this device.</p>')+'</div>',source,'Keep playing');
 if(r.entered)d45HallLoad(true);
}
async function d45HallFetch(id,body,mode){
 const url=new URL(D45Hall.endpoint);
 if(id)url.searchParams.set('entry',id);
 if(mode)url.searchParams.set('mode',mode);
 const options={signal:AbortSignal.timeout(8000),cache:'no-store'};
 if(body)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const response=await fetch(url,options);
 if(!response.ok)throw new Error('Leaderboard unavailable');
 return response.json();
}
async function d45HallSubmit(button){
 const r=state.careerResult, name=document.getElementById('d45-hall-alias')?.value.trim();
 const status=document.getElementById('d45-hall-rank');
 if(!r?.id||r.entered||!status)return;
 if(!name||!/^\p{L}[\p{L}\p{N} ._'-]{0,31}$/u.test(name)){status.textContent='Enter a nickname starting with a letter (up to 32 characters).';return;}
 button.disabled=true;status.textContent='Saving your place…';
 try{
  const x=await d45HallFetch(null,{id:r.id,name,month:r.month,cash:r.cash,debt:r.debt});
  if(!Number.isSafeInteger(x.rank)||x.rank<1)throw new Error('Rank unavailable');
  if(state.careerResult!==r)return;
  r.entered=true;save();
  if(status.isConnected){d45HallResult(D27.modalFocus);}
 }catch{if(status.isConnected)status.textContent='Could not reach the Hall of Fame. Your score is saved. Try again when online.';}
 finally{button.disabled=false;}
}
function d45HallOpen(source){
 const r=state.careerResult;
 d27Modal('Hall of Fame','<p>One board for Free Play (30 years) and Duel (12 months). Scores are cash minus outstanding loans and mortgages.</p><p class="muted">Duel scores are verified online. Free Play scores are submitted from players’ devices.</p><label for="d45-hall-mode">Show scores</label><select id="d45-hall-mode" onchange="d45HallLoad(false)"><option value="">All modes</option><option value="free-play">Free Play</option><option value="duel">Duel</option></select><div id="d45-hall-board" aria-live="polite">Loading leaderboard…</div>'+(r?d27Button('View your career result','d45HallResult(this)',false,'quiet'):''),source);
 d45HallLoad(false);
}
async function d45HallLoad(rankOnly){
 const request=++d45HallRequest, r=state.careerResult;
 const target=document.getElementById(rankOnly?'d45-hall-rank':'d45-hall-board');
 if(!target)return;
 try{
  const mode=rankOnly?null:document.getElementById('d45-hall-mode')?.value;
  const x=await d45HallFetch(r?.entered?r.id:null,null,mode);
  if(request!==d45HallRequest||!target.isConnected)return;
  const rank=Number.isSafeInteger(x.rank)&&x.rank>0?'Your overall place: #'+x.rank+'.':'';
  if(rankOnly){target.textContent=rank||'Your rank is not available yet.';return;}
  const rows=(Array.isArray(x.rows)?x.rows:[]).filter(e=>Number.isSafeInteger(e.rank)&&Number.isSafeInteger(e.score)&&typeof e.name==='string');
  target.innerHTML=(rank?'<p><strong>'+esc(rank)+'</strong></p>':'')+
   (rows.length?'<table class="d27-table"><thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Mode</th><th scope="col">Score</th></tr></thead><tbody>'+rows.map(e=>'<tr><td>'+e.rank+'</td><th scope="row">'+esc(e.name)+'</th><td>'+(e.mode==='duel'?'Duel':'Free Play')+'</td><td>'+d45HallMoney(e.score)+'</td></tr>').join('')+'</tbody></table>':'<p>No completed careers on the board yet.</p>');
 }catch{if(request===d45HallRequest&&target.isConnected)target.textContent='Leaderboard unavailable. Try again when online.';}
}
