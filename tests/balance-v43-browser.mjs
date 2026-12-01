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
 for(const width of [320,390]){
  const p=await b.newPage({viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  const nav=name=>p.locator('#tabs').getByRole('button',{name,exact:true});
  await p.goto('http://127.0.0.1:'+server.address().port+'/game/');
  await p.locator('#newBusiness').fill('Tax and morale check');await btn('Start playing').click();
  await p.evaluate(()=>{
   const s=selectedSite();
   state.tenders=[];Object.assign(s,{racks:8,staff:4,shiftStaff:[4,0,0],mheTrucks:4,managers:1,
    peopleHires:[{id:'ops',role:'ops',people:1,safety:6,stock:6,experience:1,salary:3000}]});
   s.contracts=[{id:'stable',name:'Contract',start:1,end:6,spaces:1000,moves:4000,storage:40,handling:8,spot:true}];
   Math.random=()=>.99;
   nextMonth();
  });
  const result=p.getByRole('dialog',{name:/January 2026 results/});
  await result.getByText('Profit',{exact:true}).waitFor();
  assert.equal(await result.getByText(/Corporation tax:/).count(),0);
  await btn('Continue').click();
  await nav('Ops Office').click();
  await p.getByLabel('Workforce mood: Low, Worsening').waitFor();
  await btn('About Workforce mood').click();
  await p.getByRole('dialog',{name:'Workforce mood'}).getByText(/next month’s capacity/).waitFor();
  await p.keyboard.press('Escape');
  await nav('Invest').click();await btn('Borrowing').click();
  await p.getByText('Need 9 months of trading, at least 6 profitable').waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
  await p.close();console.log('PASS untaxed trading, workforce mood and lending at '+width+'px');
 }
} finally {await b.close();server.close();}
