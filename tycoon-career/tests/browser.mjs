import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright-core'), url=process.env.TEST_URL;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
try{
 const [a,b]=await Promise.all([390,320].map(width=>browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true})));
 await a.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(x){globalThis.copied=x;}}}));
 const [p,q]=await Promise.all([a.newPage(),b.newPage()]);const errors=[];
 for(const x of [p,q])x.on('pageerror',e=>errors.push(e.message));
 const nav=(x,n)=>x.getByRole('navigation',{name:'Game sections'}).getByRole('button',{name:n,exact:true});
 const btn=(x,n)=>x.getByRole('button',{name:n,exact:true});
 await p.goto(url);await btn(p,'Create career').click();await btn(p,'Copy invite').click();
 await q.goto(await p.evaluate(()=>globalThis.copied));
 await q.getByText(/Both players lock to close the month/).waitFor();
 await nav(p,'Invest').click();await btn(p,'Buy racking').click();
 await p.waitForFunction(()=>state.player.cash===235000);
 await nav(q,'Invest').click();assert.equal(await q.evaluate(()=>state.player.cash),250000);
 await nav(p,'People').click();await nav(p,'Finances').click();await nav(q,'Ops Office').click();
 await p.getByText(/Both players lock to close the month/).waitFor();
 await nav(p,'Ops Office').click();
 for(const x of [p,q]){
  await nav(x,'Ops Office').click();
  const layout=await x.evaluate(()=>{
   const header=document.querySelector('body > header'),tabs=document.querySelector('body > main > #tabs');
   const buttons=[...tabs.querySelectorAll('button')];
   const tops=new Set(buttons.map(b=>Math.round(b.getBoundingClientRect().top)));
   const metrics=header.querySelector('#metrics'),home=header.querySelector('#headline button'),end=metrics.querySelector('.advance');
   return {tabs:buttons.length,rows:tops.size,overflow:document.documentElement.scrollWidth>innerWidth,head:Math.round(header.getBoundingClientRect().height),
    aligned:Math.abs(home.getBoundingClientRect().top-end.getBoundingClientRect().top)<=8, mode:getComputedStyle(tabs).position};
  });
  assert.deepEqual([layout.tabs,layout.rows,layout.overflow,layout.mode,layout.aligned],[7,1,false,'fixed',true],JSON.stringify(layout));
  assert.ok(layout.head<=85,JSON.stringify(layout));
 }
 if(process.env.SCREENSHOT)await p.screenshot({path:process.env.SCREENSHOT});
 await btn(p,'Complete month').click();await btn(p,'Lock my month').click();
 await btn(p,'Turn locked').waitFor();
 await q.reload();await q.getByText(/Other player is ready/).waitFor();
 await btn(q,'Complete month').click();await btn(q,'Lock my month').click();
 await q.getByText(/^Month 2 ·/).waitFor();await p.getByText(/^Month 2 ·/).waitFor();
 assert.equal(await p.evaluate(()=>selectedSite().racks),1);
 assert.equal(await q.evaluate(()=>selectedSite().racks),0);
 await p.getByRole('dialog',{name:/results/}).waitFor();await btn(p,'Continue').click();
 await nav(p,'Rivals').click();await p.getByText('You vs your workmate',{exact:true}).waitFor();await p.getByRole('columnheader',{name:'Guest Logistics'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS v44 Home, Ops, People, Invest and Finance render in a two-seat match, private purchase survives shared month close.');
}finally{await browser.close();}
