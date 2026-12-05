/* Read-only onboarding. The guide navigates and highlights; it never places a bid,
   saves a staffing plan, borrows, advances a turn or resets a game. */
const D46Guide={
 stage:-1, source:null, circle:null, observer:null, scheduled:false,
 steps:[
  {title:'Run one month at a time', copy:'Check space and pallet moves, decide what work to bid for, then close the month. This tour shows where to make each decision. It will not buy anything or advance the game.',
   target:()=>document.getElementById('d17-nav-office')},
  {title:'Open Ops Office', copy:'Tap the highlighted Ops Office tab. This is where you check whether you can handle the work you’re bidding for.',
   click:'#d17-nav-warehouse', action:'Open Ops Office'},
  {title:'Check capacity', copy:'Compare forecast demand with capacity next month. Storage is a separate limit. Usable pallet moves depend on both dock capacity and the people and equipment on each shift.',
   screen:'warehouse',target:()=>document.querySelector('.d35-capacity')},
  {title:'Staff take one month to arrive', copy:'Use the shift controls and save for next month. Compare Now and Next: adding people today won’t fix a shortfall this month. Plan before the work starts.',
   screen:'warehouse',target:()=>document.querySelector('.d27-roster')?.closest('.d27-panel')},
  {title:'Open your trading account', copy:'Open Finances, then Trading. This is the main account for understanding where the money has gone.',
   click:'#d17-nav-history',action:'Open Finances',before:()=>{D27.financeView='trading';}},
  {title:'Read overheads and trading costs', copy:'After the first month, open Monthly financial results. Check wages, forklift leases, penalties and interest. The starter Midlands warehouse alone costs £25,000 a month before staffing. Equipment purchases and loan principal also reduce cash, even if they aren’t trading costs.',
   screen:'history',target:()=>document.querySelector('#d27-fin-card details')||document.getElementById('d27-fin-card')},
  {title:'Watch the £25,000 overdraft limit', copy:'You can be profitable and still run short of cash. The business closes if cash ends a month below −£25,000. If you only have £25,000 left, check the next month’s wages, overheads and loan payments before buying anything else.',
   screen:'history',target:()=>document.getElementById('d27-fin-top')},
  {title:'Open Bids', copy:'Use Bids to look at the size, timing and term of the work. Check whether it fits before you quote.',
   click:'#d17-nav-market',action:'Open Bids',before:()=>{D34.tab='regional';}},
  {title:'Set your own rates', copy:'Set your price per pallet space per month and your price per pallet move. Once you’ve worked them out, you can save your own default rates in Bids. Multiply each rate by the forecast volume, then compare the total with the cost of doing the work and what it needs to contribute to overheads. Quoted revenue is not a profit forecast.',
   screen:'market',target:()=>document.querySelector('.d27-tender')||document.querySelector('#d27-bid-all')},
  {title:'Know where to invest', copy:'Use Invest to find racking, docks, borrowing and site expansion. Check the build time and the cash left after the purchase. An order won’t create usable capacity until it’s finished.',
   click:'#d17-nav-investment',action:'Open Invest'},
  {title:'Check before closing the month', copy:'Complete month opens a checklist before anything advances. Check your bids, saved staffing and cash first. Use Tutorial to replay this, or Reset to start a new game after confirmation.',
   target:()=>document.querySelector('#metrics .advance')}
 ]
};
function d46GuideInit(){
 if(typeof document.createElement!=='function'||D46Guide.observer)return;
 const root=document.querySelector('body > main');
 if(!root)return;
 const tools=document.createElement('nav');
 tools.id='d46-game-tools';
 tools.setAttribute('aria-label','Game controls');
 tools.innerHTML='<button type="button" id="d46-guide-start">Tutorial</button><button type="button" id="d46-save-copy">Download save</button><button type="button" id="d46-reset">Reset</button>';
 const view=document.getElementById('view');
 if(!view)return;
 view.before(tools);
 const coach=document.createElement('section');
 coach.id='d46-guide';
 coach.hidden=true;
 coach.setAttribute('aria-labelledby','d46-guide-title');
 // Keep the controls within main so the existing Duel lobby hides them.
 root.prepend(coach);
 document.getElementById('d46-guide-start').onclick=e=>d46GuideStart(e.currentTarget);
 document.getElementById('d46-save-copy').onclick=()=>d35DownloadSave();
 document.getElementById('d46-reset').onclick=e=>{
  d46GuideEnd(false);
  // Always use the current mode's own confirmation. Duel overrides this function.
  confirmReset();
  const popup=document.querySelector('#dialog [role=dialog]');
  if(popup&&!D27.modalOpen){
   popup.setAttribute('data-d46-reset-dialog','');
   const heading=popup.querySelector('h2');
   if(heading){heading.id='d27-dialog-title';heading.tabIndex=-1;popup.setAttribute('aria-labelledby',heading.id);heading.focus({preventScroll:true});}
  }
 };
 // Native navigation redraws its targets; also keep annotations current on a Duel poll.
 D46Guide.observer=new MutationObserver(()=>d46GuideQueue());
 for(const id of ['tabs','view','metrics'])D46Guide.observer.observe(document.getElementById(id),{childList:true,subtree:false});
 new MutationObserver(()=>d46GuideQueue()).observe(document.getElementById('dialog'),{attributes:true,attributeFilter:['class']});
 document.addEventListener('click',e=>{
  const step=D46Guide.steps[D46Guide.stage];
  if(!step?.click||!e.target.closest?.(step.click))return;
  const from=D46Guide.stage;
  step.before?.();
  queueMicrotask(()=>{if(D46Guide.stage===from)d46GuideShow(from+1);});
 },true);
 document.addEventListener('keydown',e=>{
  const reset=document.querySelector('#dialog [data-d46-reset-dialog]');
  if(reset&&e.key==='Escape'){
   e.preventDefault();e.stopPropagation();closeDialog();document.getElementById('d46-reset')?.focus({preventScroll:true});return;
  }
  if(reset&&e.key==='Tab'){
   const buttons=[...reset.querySelectorAll('button:not(:disabled)')];
   const focus=document.activeElement;
   if(buttons.length&&e.shiftKey&&(focus===buttons[0]||focus===reset.querySelector('h2'))){e.preventDefault();buttons.at(-1).focus();}
   else if(buttons.length&&!e.shiftKey&&focus===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
   return;
  }
  if(e.key==='Escape'&&D46Guide.stage>=0&&document.getElementById('dialog').classList.contains('hidden')){
   e.preventDefault();d46GuideEnd();
  }
 },true);
 // Free Play setup offers the tour, while Duel offers it from its shared game tools.
 if(!document.body.classList.contains('career-page'))d46GuideSetupOffer();
}
function d46GuideSetupOffer(){
 const dialog=document.getElementById('dialog');
 if(!dialog)return;
 const decorate=()=>{
  const button=dialog.querySelector('button[onclick="startConfiguredGame()"]');
  if(!button||button.parentElement.querySelector('#d46-start-with-guide'))return;
  const guided=document.createElement('button');
  guided.type='button';guided.id='d46-start-with-guide';guided.className='btn secondary';
  guided.textContent='Start with tutorial';
  guided.onclick=()=>{
   startConfiguredGame();
   if(state.setupDone&&dialog.classList.contains('hidden'))d46GuideStart(document.getElementById('d46-guide-start'));
  };
  button.after(guided);
 };
 decorate();
 new MutationObserver(decorate).observe(dialog,{childList:true,subtree:false});
}
function d46GuideQueue(){
 if(D46Guide.stage<0||D46Guide.scheduled)return;
 D46Guide.scheduled=true;
 queueMicrotask(()=>{
  D46Guide.scheduled=false;
  if(D46Guide.stage>=0)d46GuideHighlight(false);
 });
}
function d46GuideStart(source){
 D46Guide.source=source;
 if(tab!=='office')goFromNav('office');
 d46GuideShow(0);
}
function d46GuideEnd(restore=true){
 if(D46Guide.stage<0)return;
 D46Guide.stage=-1;
 D46Guide.circle?.classList.remove('d46-guide-focus');
 D46Guide.circle=null;
 document.body.removeAttribute('data-d46-guide');
 const body=document.getElementById('d46-guide');
 if(body){body.hidden=true;body.innerHTML='';}
 if(restore&&D46Guide.source?.isConnected)D46Guide.source.focus({preventScroll:true});
 D46Guide.source=null;
}
function d46GuideShow(index){
 if(index<0||index>=D46Guide.steps.length){d46GuideEnd();return;}
 D46Guide.stage=index;
 const step=D46Guide.steps[index];
 if(step.screen&&tab!==step.screen){
  if(step.screen==='history')D27.financeView='trading';
  goFromNav(step.screen);
 }
 const isLast=index===D46Guide.steps.length-1, coach=document.getElementById('d46-guide');
 document.body.setAttribute('data-d46-guide','on');
 coach.hidden=false;
 coach.innerHTML='<div class="d46-guide-top"><span>Tutorial · '+(index+1)+' of '+D46Guide.steps.length+'</span><button type="button" id="d46-guide-skip" aria-label="Skip tutorial">Skip</button></div>'+
  '<h2 id="d46-guide-title" tabindex="-1">'+step.title+'</h2><p>'+step.copy+'</p>'+
  '<div class="d46-guide-actions"><button type="button" id="d46-guide-back"'+(index===0?' disabled':'')+'>Back</button>'+
  '<button type="button" id="d46-guide-next">'+(isLast?'Finish':step.action||'Next')+'</button></div>';
 coach.querySelector('#d46-guide-next').onclick=()=>{
  if(step.click){
   const control=document.querySelector(step.click);
   if(control){control.click();return;}
  }
  d46GuideShow(index+1);
 };
 coach.querySelector('#d46-guide-back').onclick=()=>d46GuideShow(index-1);
 coach.querySelector('#d46-guide-skip').onclick=()=>d46GuideEnd();
 coach.querySelector('h2').focus({preventScroll:true});
 d46GuideHighlight(true);
}
function d46GuideHighlight(scroll){
 const step=D46Guide.steps[D46Guide.stage];
 if(!step)return;
 const target=step.click?document.querySelector(step.click):step.target?.();
 if(D46Guide.circle!==target){
  D46Guide.circle?.classList.remove('d46-guide-focus');
  D46Guide.circle=target;
  target?.classList.add('d46-guide-focus');
 }
 const coach=document.getElementById('d46-guide');
 const dialog=document.getElementById('dialog');
 coach.toggleAttribute('data-d46-paused',!dialog.classList.contains('hidden'));
 if(scroll&&target&&target.closest('#view')){
  const available=window.innerHeight-coach.getBoundingClientRect().bottom-57, rect=target.getBoundingClientRect();
  if(rect.top<coach.getBoundingClientRect().bottom+10||rect.bottom>window.innerHeight-57){
   const top=window.scrollY+rect.top-coach.getBoundingClientRect().bottom-10;
   if(available>12)window.scrollTo({top:Math.max(0,top),behavior:'instant'});
  }
 }
}
if(typeof document!=='undefined'&&typeof document.createElement==='function'){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',d46GuideInit,{once:true});
 else queueMicrotask(d46GuideInit);
}
