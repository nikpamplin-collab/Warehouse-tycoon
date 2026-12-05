import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {boot,compile,setup} from './runtime.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const app=compile(new URL('../',import.meta.url).pathname);
const g=boot(app);setup(g,'Pamplin Logistics','Ashby DC');
g.run('state.month=66;save()');
const key='warehouse_tycoon_dotv44', backup=g.store.get(key);
const old=JSON.stringify({...JSON.parse(backup),month:16,seed:0.88});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const base=process.env.TEST_URL||'http://127.0.0.1:8993/';
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(new URL('save-recovery.html',base).href);
 await p.evaluate(([k,value])=>localStorage.setItem(k,value),[key,old]);
 await p.getByLabel('Choose save file').setInputFiles({name:'warehouse-tycoon-month-66.json',mimeType:'application/json',buffer:Buffer.from(backup)});
 const dialog=p.getByRole('dialog');
 assert.match(await dialog.locator('#restore-detail').innerText(),/Pamplin Logistics · June 2031 · Ashby DC/);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),old);
 await dialog.getByRole('button',{name:'Restore this copy'}).click();
 assert.match(await dialog.getByRole('status').innerText(),/Active save verified: Pamplin Logistics · June 2031/);
 await dialog.getByRole('link',{name:'Open Solo'}).click();
 assert.match(await p.locator('#headline').innerText(),/June 2031/);
 assert.match(await p.locator('header h1').innerText(),/Pamplin Logistics/);
 assert.equal(await p.evaluate(()=>wtSaveDecode(localStorage.getItem('warehouse_tycoon_pre_restore'))),old);
 assert.deepEqual(errors,[]);
 console.log('File preview, explicit restore, backup preservation and reopen passed at iPhone width.');
}finally{await browser.close();}
