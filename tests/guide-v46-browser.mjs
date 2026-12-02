import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const url=process.env.TEST_URL||'http://127.0.0.1:8846';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,HOME:'/tmp/tycoon46-browser'}});
try {
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:720},isMobile:true,hasTouch:true});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(url);
  await page.getByRole('button',{name:'Start with tutorial'}).click();
  const guide=page.locator('#d46-guide');
  assert.equal(await guide.getByRole('heading').textContent(),'Run one month at a time');
  const forward=guide.locator('#d46-guide-next');
  await forward.click();
  assert.equal(await page.locator('.d46-guide-focus').getAttribute('id'),'d17-nav-warehouse');
  await page.locator('#d17-nav-warehouse').click();
  assert.equal(await guide.getByRole('heading').textContent(),'Check capacity');
  assert.equal(await page.locator('.d46-guide-focus').innerText().then(x=>x.includes('Capacity next month')),true);
  await forward.click();assert.match(await guide.textContent(),/adding people today won’t fix a shortfall this month/);
  await forward.click();await forward.click(); // Use the guide's accessible nav shortcut.
  assert.equal(await page.locator('#d27-fin-trading').getAttribute('aria-pressed'),'true');
  assert.match(await guide.textContent(),/wages.*forklift leases.*£25,000 a month before staffing/);
  await forward.click();assert.match(await guide.textContent(),/ends a month below −£25,000/);
  await guide.getByRole('button',{name:'Back',exact:true}).click();assert.match(await guide.textContent(),/trading costs/);
  await forward.click();await forward.click();await forward.click();
  assert.match(await guide.textContent(),/Enter your price per pallet space per month/);
  await forward.click();await forward.click();assert.match(await guide.textContent(),/Complete month opens a checklist/);
  assert.equal(await page.evaluate(()=>state.month),1);
  await forward.click();await guide.waitFor({state:'hidden'});
  assert.equal(await page.locator('.d46-guide-focus').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Tutorial',exact:true}).click();
  await guide.getByRole('button',{name:'Skip tutorial'}).click();
  await guide.waitFor({state:'hidden'});
  await page.locator('#d46-reset').click();
  await page.getByRole('heading',{name:'Start again?'}).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>state.setupDone),true);
  await page.locator('#d46-reset').click();
  await page.locator('#dialog').getByRole('button',{name:'Reset',exact:true}).click();
  await page.getByRole('button',{name:'Start with tutorial'}).waitFor();
  assert.equal(await page.evaluate(()=>state.setupDone??false),false);
  assert.deepEqual(errors,[]);
  await context.close();
 }
 console.log('Tutorial and reset passed at 320px and 390px, including no month advancement during onboarding.');
} finally {await browser.close();}
