import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const url=process.env.TEST_URL||'http://127.0.0.1:8794';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,HOME:'/tmp/parity-chrome'}});
try{
 const host=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const guest=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true});
 await host.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(link){window.copied=link;}}}));
 const a=await host.newPage(),b=await guest.newPage(), errors=[];
 for(const p of [a,b])p.on('pageerror',err=>errors.push(err.message));
 await a.goto(url);await a.waitForURL('**/career/');await a.getByRole('button',{name:'Create Duel',exact:true}).click();
 await a.locator('#career-invite').click();const link=await a.evaluate(()=>window.copied);
 assert.match(link,/\/career\/#room=.*&invite=/);
 await b.goto(link);await b.locator('#career-lobby').waitFor({state:'hidden'});
 await a.getByText('Both players lock to close the month.',{exact:false}).waitFor();
 const expected=['Home','Ops Office','Bids','Invest','Finances','People','Rivals'];
 for(const p of [a,b]){
  const nav=p.locator('#tabs');
  for(const tab of expected){
   await nav.getByRole('button',{name:tab,exact:true}).click();
   assert.ok(await p.locator('#view').innerText());
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,tab);
   if(tab==='Finances'){
    await p.getByRole('button',{name:/Hall of Fame/}).click();
    await p.locator('#d45-hall-mode').getByRole('option',{name:'Classic Duel'}).waitFor({state:'attached'});
    await p.keyboard.press('Escape');
   }
  }
  await nav.getByRole('button',{name:'Ops Office',exact:true}).click();
  await p.locator('header #metrics .advance').click();
  await p.getByRole('button',{name:'Lock my month'}).click();
 }
 await a.locator('#d27-dialog-title').waitFor();await b.locator('#d27-dialog-title').waitFor();
 await b.reload();await b.locator('#career-lobby').waitFor({state:'hidden'});
 assert.match(await b.locator('#career-status').textContent(),/Feb|Month 2/i);
 const classic=await browser.newPage();const dummy='a'.repeat(48);
 await classic.goto(url+'/#room='+dummy+'&invite='+dummy);await classic.waitForURL('**/classic/**');
 assert.equal(await classic.getByText('CLASSIC DUEL',{exact:true}).count(),1);
 assert.deepEqual(errors,[]);
 console.log('Full Duel smoke passed on 390px and 320px: root, same tabs, invite, Hall of Fame, both lock, reconnect and Classic links.');
}finally{await browser.close();}
