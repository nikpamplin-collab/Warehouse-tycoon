import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('..',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://local').pathname.replace(/^\/game\//,'')||'index.html',src=path.join(root,f);if(!/^[\w.-]+$/.test(f)||!mime[path.extname(src)]||!fs.existsSync(src))return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(src)]);res.end(fs.readFileSync(src));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await (process.env.WT_WEBKIT?webkit:chromium).launch(!process.env.WT_WEBKIT&&process.env.WT_CHROMIUM?{executablePath:process.env.WT_CHROMIUM,args:['--no-sandbox']}:undefined);
try{
 for(const [width,height] of [[320,568],[390,844],[844,390],[1280,900]]){
  const p=await b.newPage({viewport:{width,height},isMobile:width<=844,hasTouch:width<=844});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  const nav=name=>p.locator('#tabs').getByRole('button',{name,exact:true});
  const url='http://127.0.0.1:'+server.address().port+'/game/';
  await p.goto(url);
  await p.locator('#newBusiness').fill('Test portrait');await btn('Start playing').click();
  const rep=btn('Customer reputation: Good');
  assert.equal((await rep.innerText()).trim(),'🙂');
  await rep.click();
  const help=p.getByRole('dialog',{name:'Customer reputation'});
  await help.getByText('🙂 Good',{exact:true}).waitFor();
  assert.doesNotMatch(await help.innerText(),/out of 10|\d+ *\/ *10/);
  await btn('Close').click();
  assert.equal(await rep.evaluate(el=>document.activeElement===el),true);
  await p.evaluate(()=>{state.player.rep=3;render()});
  assert.equal((await btn('Customer reputation: Poor').innerText()).trim(),'😠');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  const [z,r,m]=await Promise.all([btn('− Zoom out to region').boundingBox(),btn('Customer reputation: Poor').boundingBox(),btn('Complete month').boundingBox()]);
  assert.ok(z.x+z.width<=r.x&&r.x+r.width<=m.x&&m.x+m.width<=width&&r.height>=44,'header actions fit without overlap');
  await p.evaluate(()=>{state.player.rep=7;render()});

  await p.evaluate(()=>{const s=selectedSite();s.racks=9;s.staff=6;s.shiftStaff=[5,1,0];state.player.cash=500000;save();});
  await nav('Ops Office').click();
  const roster=btn('Increase MHE trucks');
  await roster.evaluate(e=>e.scrollIntoView({block:'center'}));
  await p.waitForTimeout(90);
  const capacity=p.locator('.d35-capacity',{has:p.getByRole('heading',{name:'Capacity next month',exact:true})});
  assert.equal(await capacity.evaluate(e=>getComputedStyle(e).position),'static');
  if(width===390){
   await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   const initial=await capacity.boundingBox();
   await p.evaluate(()=>window.scrollBy({top:300,behavior:'instant'}));
   const offset=await p.evaluate(()=>window.scrollY);
   const after=await capacity.boundingBox();
   assert.ok(offset>150&&Math.abs(initial.y-after.y-offset)<2,'capacity moves with the document without pinning');
  }
  const metric=p.locator('.d35-capacity tr').filter({hasText:'Pallet handling'});
  const previous=await metric.innerText();await roster.click();
  assert.notEqual(await metric.innerText(),previous);
  await btn('Save for next month').click();
  if(width===390)await p.screenshot({path:'/tmp/wt35-ops.png'});
  await nav('Bids').click();assert.equal((await rep.innerText()).trim(),'🙂');assert.equal(await p.locator('#view .d27-tender').count(),3);
  const first=p.locator('.d35-pin').first();
  const firstId=await first.getAttribute('id');await first.click();
  await btn('Next ›').click();await p.locator('.d35-pin').first().click();
  await btn('Compare (2)').click();
  assert.equal(await p.locator('.d35-compare thead th').count(),3);
  await p.locator('.d35-compare').getByRole('button',{name:'View',exact:true}).first().click();
  assert.ok(await p.locator('.d45-bid-space').count()||await p.locator('.d27-warning').count());
  await btn('Close').click();
  assert.equal(await p.locator('#'+firstId).count(),1);
  await nav('Invest').click();
  await btn('Racking & docks').click();
  const buy=p.locator('.d35-buy-foot').filter({has:btn('Buy racking')});
  assert.match(await buy.innerText(),/Pallet spaces/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  if(width===390){
   const card=p.locator('.d35-buy-foot').last();await card.evaluate(e=>e.scrollIntoView({block:'end'}));
   const before=await p.evaluate(()=>window.scrollY);
   await nav('Ops Office').click();await nav('Invest').click();
   assert.ok(Math.abs(await p.evaluate(()=>window.scrollY)-before)<=3);
  }
  await nav('Ops Office').click();
  await p.waitForTimeout(90);
  if(width===390){
   await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('DOTv44'));
   await p.context().setOffline(true);
   await p.reload();
   assert.match(await p.title(),/DOTv44/);
   await nav('Bids').click();assert.equal(await p.locator('.d27-tender').count(),3);
   await p.context().setOffline(false);
  }else await p.reload();
  assert.equal(await p.evaluate(()=>selectedSite().mhePlan.count),1);
  assert.deepEqual(errors,[]);console.log('PASS portrait controls, shortlist, side-by-side buy, save and resume',width,height);
  await p.close();
 }
}finally{await b.close();server.close();}
