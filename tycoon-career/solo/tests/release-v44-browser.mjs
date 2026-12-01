import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const roots=[process.env.WT_V43, new URL('..',import.meta.url).pathname];
let active=0;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://local'), f=url.pathname.replace(/^\/game\//,'')||'index.html',src=path.join(roots[active],f);
 if(!/^[\w.-]+$/.test(f)||!mime[path.extname(src)]||!fs.existsSync(src))return res.writeHead(404).end();
 res.setHeader('Content-Type',mime[path.extname(src)]);res.setHeader('Cache-Control','no-cache');res.end(fs.readFileSync(src));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(process.env.WT_CHROMIUM?{executablePath:process.env.WT_CHROMIUM,args:['--no-sandbox']}:{});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const p=await ctx.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port+'/game/';
 const k43='warehouse_tycoon_dotv43', k44='warehouse_tycoon_dotv44';
 await p.goto(url);assert.match(await p.title(),/DOTv43/);
 await p.locator('#newBusiness').fill('Release save check');await p.getByRole('button',{name:'Start playing'}).click();
 const prior=await p.evaluate(k=>{
  state.month=19;state.player.cash=438177;state.settings.storage=18.24;
  state.player.history=[{month:18,profit:12345,corporationTax:3482,profitBeforeTax:15827}];
  d26Loan(state.player,700000,300,'extension');save();return localStorage.getItem(k);
 },k43);
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
 active=1;await p.reload();assert.match(await p.title(),/DOTv44/);
 const migrated=await p.evaluate(([a,b])=>({old:localStorage.getItem(a),new:JSON.parse(localStorage.getItem(b))}),[k43,k44]);
 assert.equal(migrated.old,prior);assert.equal(migrated.new.month,19);
 assert.equal(migrated.new.player.loans[0].payment,5402.71);assert.equal(migrated.new.player.history[0].corporationTax,3482);
 assert.equal(migrated.new.settings.storage,18.24);
 await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('DOTv44'));
 await p.evaluate(()=>{state.player.cash+=75;save();});
 await ctx.setOffline(true);await p.reload();assert.match(await p.title(),/DOTv44/);
 assert.equal(await p.evaluate(()=>state.player.cash),438252);
 await ctx.setOffline(false);
 active=0;await p.reload();assert.match(await p.title(),/DOTv43/);
 assert.equal(await p.evaluate(()=>state.player.cash),438177);
 assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).player.cash,k44),438252);
 assert.deepEqual(errors,[]);
 console.log('PASS v43 → v44 save copy with history and loan; offline v44, then exact v43 rollback on the same browser origin.');
}finally{await browser.close();server.close();}
