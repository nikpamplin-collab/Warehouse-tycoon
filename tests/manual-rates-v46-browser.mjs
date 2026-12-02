import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=fileURLToPath(new URL('..',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://local').pathname.slice(1)||'index.html';
 if(!/^[\w.-]+$/.test(file)||!mime[path.extname(file)]||!fs.existsSync(path.join(base,file)))return res.writeHead(404).end();
 res.setHeader('Content-Type',mime[path.extname(file)]);res.end(fs.readFileSync(path.join(base,file)));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(process.env.WT_CHROMIUM?{executablePath:process.env.WT_CHROMIUM,args:['--no-sandbox']}:{});
try{
 for(const width of [320,390]){
  const p=await browser.newPage({viewport:{width,height:760},isMobile:true,hasTouch:true});const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.getByRole('button',{name:'Start playing',exact:true}).click();
  await p.evaluate(()=>{
   state.settings.storage=88;state.settings.handling=77;selectedSite().racks=9;
   state.tenders=[{id:'regional-manual',name:'Manual rates fixture',region:'mid',start:2,term:4,spaces:300,moves:900}];
   save();render();
  });
  await p.locator('#tabs').getByRole('button',{name:'Bids',exact:true}).click();
  assert.equal(await p.getByRole('button',{name:'Default prices'}).count(),0);
  await p.getByRole('button',{name:'Place bid',exact:true}).click();
  const s=p.locator('#s-regional-manual'),h=p.locator('#h-regional-manual'),submit=p.getByRole('button',{name:'Submit bid',exact:true});
  assert.equal(await s.inputValue(),'');assert.equal(await h.inputValue(),'');
  assert.equal(await s.getAttribute('placeholder'),null);assert.equal(await submit.isDisabled(),true);
  await s.fill('0');assert.equal(await submit.isDisabled(),true);
  await h.fill('2.25');assert.equal(await submit.isEnabled(),true);
  assert.match(await p.locator('#q-regional-manual').innerText(),/2,025/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  await submit.click();
  await p.getByRole('button',{name:'Review bid',exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>state.bids['regional-manual']),{storage:0,handling:2.25});
  await p.getByRole('button',{name:'Withdraw bid',exact:true}).click();
  await p.getByRole('button',{name:'Place bid',exact:true}).click();
  assert.equal(await s.inputValue(),'');assert.equal(await h.inputValue(),'');assert.equal(await submit.isDisabled(),true);
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS '+width+'px: bid rates start blank, entered zero is valid, price preview, submission and withdrawal');
 }
}finally{await browser.close();server.close();}
