import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('..',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://local').pathname.replace(/^\/game\//,'')||'index.html',src=path.join(root,f);if(!/^[\w.-]+$/.test(f)||!mime[path.extname(src)]||!fs.existsSync(src))return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(src)]);res.end(fs.readFileSync(src));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch(process.env.WT_CHROMIUM?{executablePath:process.env.WT_CHROMIUM,args:['--no-sandbox']}:undefined);
try {
 for(const [width,height] of [[320,568],[390,844]]){
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  const nav=name=>p.locator('#tabs').getByRole('button',{name,exact:true});
  const url='http://127.0.0.1:'+server.address().port+'/game/';
  await p.goto(url);await p.locator('#newBusiness').fill('Migration test');await btn('Start playing').click();
  const old=await p.evaluate(()=>{
   const s=selectedSite();state.month=7;state.player.cash=500000;
   Object.assign(s,{racks:9,managers:1,staff:3,shiftStaff:[3,0,0],mheTrucks:3,ci:1});
   s.contracts=[{id:'anchor',name:'Anchor',start:7,end:12,spaces:2200,moves:8500,storage:16,handling:5.5,spot:true}];
   state.tenders=[];state.bids={};const old=JSON.stringify(state);localStorage.clear();localStorage.setItem('warehouse_tycoon_dotv40',old);return old;
  });
  await p.reload();await nav('Ops Office').click();
  await p.getByText(/This month uses the old rates/).waitFor();
  const row=p.getByRole('row').filter({has:btn('About Pallet handling')});
  assert.match(await row.innerText(),/8,500\s+5,445\s+Breach/);
  await btn('Increase Day shift').tap();await btn('Increase Day shift').tap();
  await btn('Increase MHE trucks').tap();await btn('Increase MHE trucks').tap();
  assert.match(await row.innerText(),/8,500\s+9,075\s+Close/);
  await btn('Save for next month').tap();
  await p.locator('#metrics').getByRole('button',{name:'Complete month',exact:true}).tap();
  const dlg=p.getByRole('dialog');await dlg.getByText(/This month uses the old rates/).waitFor();
  assert.equal(await dlg.getByRole('button',{name:/Skip up to/}).count(),0);
  await p.evaluate(()=>Math.random=()=>.99);
  await dlg.getByRole('button',{name:'Complete month',exact:true}).tap();
  assert.deepEqual(await p.evaluate(()=>[state.month,state.player.last.capacity,siteCapacity(selectedSite()),dot19TruckCount(selectedSite(),state.month)]),[8,9900,9075,5]);
  assert.equal(await p.evaluate(()=>localStorage.getItem('warehouse_tycoon_dotv40')),old);
  await p.reload();await nav('Ops Office').tap();
  assert.equal(await p.getByText(/This month uses the old rates/).count(),0);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errors,[]);
  console.log('PASS one-month transition, phone roster, reload, and rollback save',width,height);
  await p.close();
 }
}finally{await b.close();server.close();}
