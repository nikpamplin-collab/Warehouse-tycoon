import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('..',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://local').pathname.replace(/^\/game\//,'')||'index.html',src=path.join(root,f);if(!/^[\w.-]+$/.test(f)||!mime[path.extname(src)]||!fs.existsSync(src))return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(src)]);res.end(fs.readFileSync(src));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch(process.env.WT_CHROMIUM?{executablePath:process.env.WT_CHROMIUM,args:['--no-sandbox']}:undefined);
try{
 for(const [width,height,reducedMotion] of [[320,568,'reduce'],[390,844,'no-preference'],[844,390,'no-preference'],[1280,900,'reduce']]){
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<=844,hasTouch:width<=844,reducedMotion});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  await p.goto('http://127.0.0.1:'+server.address().port+'/game/');
  await p.locator('#newBusiness').fill('Mercia Logistics');await btn('Start playing').click();
  const initial=await p.evaluate(()=>{const r=state.rivals[0];r.name='Redbridge';const s=r.sites[0];s.region='mid';s.sections=2;s.racks=12;s.staff=9;s.projects=[{type:'Expansion',remaining:3}];s.automationAssets=[{section:1,expires:99}];save();return {site:selectedSite()?.id,state:JSON.stringify(state)}});
  await btn('− Zoom out to region').click();
  const pin=p.locator('[data-footprint="50000"][data-construction="expansion"]');await pin.waitFor();
  if(reducedMotion==='no-preference')assert.ok(await p.locator('.d32-ghost').count());else assert.equal(await p.locator('.d32-ghost').count(),0);
  await p.waitForTimeout(440);
  if(width===390)await p.screenshot({path:'/tmp/wt32-region.png',fullPage:true});
  await pin.focus();await p.keyboard.press('Enter');await btn('Inspect site ›').click();
  await p.getByRole('heading',{name:'Redbridge',exact:true}).waitFor();
  assert.equal(await p.locator('.d32-stage [data-scene-hit],.d32-stage [data-scene-default]').count(),0);
  await p.waitForTimeout(440);
  if(width===390)await p.screenshot({path:'/tmp/wt32-rival.png',fullPage:true});
  await btn('‹ Back to region').click();
  assert.equal(await pin.evaluate(e=>document.activeElement===e),true);
  await btn('− Zoom out to UK map').click();await p.locator('#d27-map-mid').waitFor();
  assert.equal(await p.locator('#d27-map-mid').evaluate(e=>document.activeElement===e),true);
  await p.locator('#d27-map-mid').press('Enter');
  await btn('Open site ›').click();
  assert.deepEqual(await p.evaluate(()=>({site:selectedSite()?.id,state:JSON.stringify(state)})),initial);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  await p.evaluate(()=>{D32.news=[{owner:'Redbridge',text:'Redbridge opened 25,000 sq ft of extra space in Midlands.'}];d32News(document.querySelector('#metrics .advance'));});
  await p.getByRole('dialog',{name:/market news/}).waitFor();await btn('Close').click();
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height,reducedMotion);
  await p.close();
 }
}finally{await b.close();server.close();}
