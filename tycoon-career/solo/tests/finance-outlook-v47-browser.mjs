import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('..',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const f=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^[\w.-]+$/.test(f)||!mime[path.extname(f)]||!fs.existsSync(path.join(root,f)))return res.writeHead(404).end();
 res.setHeader('content-type',mime[path.extname(f)]);
 fs.createReadStream(path.join(root,f)).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.WT_CHROMIUM||undefined,args:['--no-sandbox']});
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const btn=n=>page.getByRole('button',{name:n,exact:true});
  const nav=n=>page.locator('#tabs').getByRole('button',{name:n,exact:true});
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.locator('#newBusiness').fill('Test Haulage');await page.locator('#newSite').fill('Mercia DC');await btn('Start playing').click();
  const forecast=await page.evaluate(()=>{
   const c=state.player,s=c.sites[0], other={...s,id:'test-second',name:'Other DC',contracts:[],projects:[]};
   c.sites.push(other);state.month=10;
   s.contracts=[
    {name:'Won storage',start:10,end:11,spaces:350,moves:300,storage:2,handling:3},
    {name:'Future storage',start:14,end:18,spaces:550,moves:200,storage:4,handling:5}];
   s.projects=[{type:'Racking',remaining:1},{type:'Expansion',remaining:3}];
   c.history=Array.from({length:9},(_,i)=>({month:i+1,storage:1000,handling:2000,profit:-500,cash:12000,corporationTax:100,rent:3500,...(i>3?{debt:3000}:{})}));
   c.last=c.history.at(-1);
   const before=JSON.stringify(s);const series=d27StorageSeries(s,10,6,10);
   return {before,after:JSON.stringify(s),series,firstMonth:monthName(10),lastMonth:monthName(9)};
  });
  assert.equal(forecast.before,forecast.after,'Forecast must not change saved objects');
  assert.deepEqual(forecast.series.map(p=>[p.booked,p.capacity]),[[350,250],[350,500],[0,500],[0,750],[550,750],[550,750]]);
  await nav('Finances').click();
  let table=page.getByRole('table',{name:'Month-by-month company finances'});
  assert.equal(await table.locator('tbody tr').count(),6);
  assert.match(await table.locator('tbody tr').first().innerText(),/£3,000.*£3,500.*£500.*£12,000.*£3,000/s);
  await btn('View '+forecast.lastMonth+' trading details').click();
  await page.getByRole('dialog',{name:forecast.lastMonth+' trading details'}).waitFor();await page.keyboard.press('Escape');
  await btn('Older months').click();
  assert.equal(await table.locator('tbody tr').count(),3);
  assert.match(await table.locator('tbody').innerText(),/—/);
  await btn('Contracts').click();
  await page.getByText('Over capacity in '+forecast.firstMonth+': 100 spaces short.').waitFor();
  await page.getByRole('heading',{name:'Won storage',exact:true}).waitFor();
  assert.equal(await page.locator('.d27-storage-point').count(),6);
  await btn('Later months').click();
  await page.getByRole('heading',{name:'Future storage',exact:true}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Won storage',exact:true}).count(),0);
  await page.getByLabel('Warehouse',{exact:true}).selectOption('test-second');
  await page.getByText('No customer contracts.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Finance outlook browser: monthly trading, old-save debt, storage timeline, site picker and mobile layouts passed');
}finally{await browser.close();await new Promise(r=>server.close(r));}
