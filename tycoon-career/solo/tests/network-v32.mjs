import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
test('region shows every live depot with a scaled, separately tracked construction extension',()=>{
 const g=boot(app);setup(g);
 g.run('var rival=state.rivals[0]; var s=rival.sites[0];s.region="mid"; s.sections=2; s.projects=[{type:"Expansion",remaining:1}];');
 g.run('d27Zoom()');
 assert.equal(g.run('d32Sites("mid").length'),(g.u().match(/data-d32-pin=/g)||[]).length);
 assert.match(g.u(),/data-footprint="50000" data-construction="expansion"/);
 const save=g.run('JSON.stringify(state)');
 g.run('d32Select(d32Sites("mid").findIndex(e=>e.s===s));d32Inspect()');
 assert.match(g.u(),/50,000 sq ft open · Read only/);
 assert.match(g.u(),/Staffing estimate/);
 assert.match(g.u(),/d21-extension-works/);
 assert.doesNotMatch(g.u(),/data-scene-(?:default|site|hit)|tabindex="0"/);
 g.run('d32Zoom()');assert.equal(g.run('d32Sites("mid").find(e=>e.key===D32.selected).s===s'),true);
 assert.equal(g.run('JSON.stringify(state)'),save);
 g.run('var before=d32Snapshot();progress(rival);D32.news=d32Changes(before,d32Snapshot());render()');
 assert.match(g.u(),/data-footprint="75000" data-construction="none"/);
 assert.match(g.run('D32.news[0].text'),/opened 25,000 sq ft/);
 g.run('d32News()');assert.match(g.el('dialog').innerHTML,/market news/);
});
test('racking-only work never produces a crane and rivals news is not in Ops/Bids/Invest/Finance',()=>{
 const g=boot(app);setup(g);
 g.run('var s=state.rivals[0].sites[0];s.region="mid";s.projects=[{type:"Racking",remaining:1}]; d27Zoom();');
 assert.doesNotMatch(g.u(),/data-construction="expansion"/);
 g.run('D32.news=[{owner:state.rivals[0].name,text:"distinct rival bulletin"}]');
 for(const t of ['warehouse','market','investment','history','people']){
  g.run('go('+JSON.stringify(t)+')');assert.doesNotMatch(g.u(),/distinct rival bulletin/);
 }
 g.run('go("rivals")');assert.match(g.u(),/distinct rival bulletin/);
});
