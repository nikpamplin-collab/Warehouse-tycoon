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
 for(const [width,height] of [[320,568],[390,844]]){
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  const nav=name=>p.locator('#tabs').getByRole('button',{name,exact:true});
  await p.goto('http://127.0.0.1:'+server.address().port+'/game/');
  await p.locator('#newBusiness').fill('Northern expansion');await btn('Start playing').click();
  await p.evaluate(()=>{state.player.cash=1500000;state.player.history=Array.from({length:6},()=>({profit:24000}));save();});
  await nav('Invest').click();
  await p.getByRole('combobox',{name:'Choose a warehouse or territory'}).selectOption('region:north');
  assert.equal(await btn('Open warehouse').isEnabled(),true);
  await p.getByText('£1,250,000',{exact:true}).waitFor();await p.getByText('£312,500',{exact:true}).waitFor();
  await btn('Use site mortgage').click();
  const d=p.getByRole('dialog',{name:'Build in Northern England?'});
  await d.getByText(/starting when you complete this month/).waitFor();
  await btn('Confirm site mortgage').click();
  await p.getByRole('heading',{name:'Warehouse under construction'}).waitFor();
  await btn('Borrowing').click();await p.getByRole('heading',{name:'Northern England site mortgage'}).waitFor();
  await btn('Racking & docks').click();await btn('View construction on Home').click();
  const work=p.locator('[data-construction="new-site"]');
  await work.waitFor();assert.equal(await work.getAttribute('aria-pressed'),'true');
  await btn('View in Invest').click();
  await p.getByRole('heading',{name:'Warehouse under construction'}).waitFor();
  await nav('Bids').click();assert.equal(await btn('National tenders').isDisabled(),true);
  await p.reload();assert.equal(await p.evaluate(()=>d40Pending('north').remaining),6);
  await p.evaluate(()=>{for(let i=0;i<6;i++)nextMonth(true);render()});
  await nav('Bids').click();assert.equal(await btn('National tenders').isEnabled(),true);
  await btn('National tenders').click();await btn('View national tender').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errors,[]);
  console.log('PASS North mortgage, map worksite, reload and commissioning unlock',width,height);
  await p.close();
 }
}finally{await b.close();server.close();}
