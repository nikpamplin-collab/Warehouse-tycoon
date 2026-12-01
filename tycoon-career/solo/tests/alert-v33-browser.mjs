import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('..',import.meta.url));
let base=root;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://local').pathname.replace(/^\/game\//,'')||'index.html',src=path.join(base,f);if(!/^[\w.-]+$/.test(f)||!mime[path.extname(src)]||!fs.existsSync(src))return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(src)]);res.end(fs.readFileSync(src));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch(process.env.WT_CHROMIUM?{executablePath:process.env.WT_CHROMIUM,args:['--no-sandbox']}:undefined);
try{
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const btn=name=>p.getByRole('button',{name,exact:true});
 const url='http://127.0.0.1:'+server.address().port+'/game/';
 if(process.env.WT_V31_FOLDER&&process.env.WT_V32_FOLDER){
  base=process.env.WT_V31_FOLDER;
  await p.goto(url);await p.locator('#newBusiness').fill('Migrating v31');await btn('Start playing').click();
  const baseline=await p.evaluate(()=>localStorage.getItem('warehouse_tycoon_dotv31'));assert.ok(baseline);
  base=process.env.WT_V32_FOLDER;await p.goto(url+'?from=v31');assert.match(await p.title(),/DOTv32/);
  await p.getByRole('heading',{name:'Midlands DC',exact:true}).waitFor();
  const next=await p.evaluate(()=>localStorage.getItem('warehouse_tycoon_dotv32'));assert.ok(next);assert.equal(JSON.parse(next).player.name,'Migrating v31');
  base=root;await p.goto(url+'?from=v32');assert.match(await p.title(),/DOTv33/);
  assert.equal(await p.evaluate(()=>state.player.name),'Migrating v31');
  assert.equal(await p.evaluate(()=>localStorage.getItem('warehouse_tycoon_dotv31')),baseline);
  assert.equal(await p.evaluate(()=>localStorage.getItem('warehouse_tycoon_dotv32')),next);
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('DOTv33'));
  await p.context().setOffline(true);await p.reload();assert.match(await p.title(),/DOTv33/);
  await btn('− Zoom out to region').click();
  await p.waitForFunction(async()=>{const r=await fetch('dotv32-fields.webp?release=DOTv32');return r.ok});
  await p.context().setOffline(false);await p.locator('#tabs').getByRole('button',{name:'Home',exact:true}).click();
  console.log('PASS v31 → v32 → v33, old saves intact and region terrain works offline');
 }else{
  await p.goto(url);await p.locator('#newBusiness').fill('Alert test');await btn('Start playing').click();
 }
 await p.evaluate(()=>{const s=selectedSite();s.racks=9;s.staff=7;s.shiftStaff=[6,1,0];s.contracts=[{name:'Fixture',start:1,end:12,spaces:2400,moves:12000,storage:16,handling:5.5}];render();});
 const mark=p.locator('[data-scene-hit="capacity-alert"]');assert.equal(await mark.count(),1);
 await mark.focus();await p.keyboard.press('Enter');
 await p.getByRole('dialog',{name:'Staffing across shifts limits pallet moves'}).waitFor();
 await btn('Open Ops Office').click();
 assert.equal(await p.locator('#d21-plan').evaluate(e=>e===document.activeElement),true);
 await btn('⌂ Return to Home').click();
 assert.equal(await mark.evaluate(e=>e===document.activeElement),true);
 await p.evaluate(()=>{selectedSite().shiftStaff=[4,3,0];render();});assert.equal(await mark.count(),0);
 await p.evaluate(()=>{D32.news=[{owner:'Test operator',text:'Test operator opened a depot in Midlands.'}];state.player.last={month:state.month,profit:0,forecast:0,demand:0,capacity:0,handled:0,missed:0,incidents:[]}; d27Report([],[]);});
 await btn('Continue').click();await p.getByRole('dialog',{name:/market news/}).waitFor();await btn('Close').click();
 assert.deepEqual(errs,[]);console.log('PASS one warning, keyboard access, correct control, return focus, warning clears and Continue shows market news');
}finally{await b.close();server.close();}
