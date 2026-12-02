import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:320,height:720},isMobile:true,hasTouch:true}), errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.TEST_URL||'http://127.0.0.1:8883');
 const button=name=>p.getByRole('button',{name,exact:true});
 await button('Start playing').click();
 await p.evaluate(()=>{
  selectedSite().racks=9;
  state.tenders=[{id:'regional-check',name:'Regional check',region:'mid',term:4,start:2,spaces:110,moves:330}];
  state.bids={};
 });
 await p.locator('#d17-nav-market').click();
 await button('Bid all at default rates').click();
 assert.equal(await p.locator('#d27-default-storage').inputValue(),'');
 assert.equal(await p.locator('#d27-default-handling').inputValue(),'');
 assert.equal(await button('Save default rates').isEnabled(),false);
 await p.locator('#d27-default-storage').fill('0');
 assert.equal(await button('Save default rates').isEnabled(),false);
 await p.locator('#d27-default-handling').fill('4.31');
 await button('Save default rates').click();
 await button('Place bid').click();await button('Use default rates').click();
 assert.equal(await p.locator('#s-regional-check').inputValue(),'0');
 assert.equal(await p.locator('#h-regional-check').inputValue(),'4.31');
 await button('Close').click();
 await button('Bid all at default rates').click();
 await button('Submit default bids').click();
 await button('Review bid').click();
 assert.match(await p.locator('#dialog').innerText(),/£4\.31/);
 assert.deepEqual(errors,[]);
 console.log('Mobile default form starts blank, saves explicit zero, supports single and bulk bidding.');
}finally{await browser.close();}
