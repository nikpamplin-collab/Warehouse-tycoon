import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
test('Bids shows the current economy across all four phases',()=>{
 const g=boot(app,31);setup(g);
 for(const [phase,label] of [['steady','Steady'],['boom','Boom'],['bust','Recession'],['recovery','Recovery']]){
  g.run(`tab='market';state.economy.phase='${phase}';render()`);
  assert.match(g.u(),new RegExp('UK economy: '+label));
  assert.equal((g.u().match(/class="d38-economy"/g)||[]).length,1);
 }
});
test('economy copy follows a real transition and distinguishes booked forecast from actual fees',()=>{
 const g=boot(app,31);setup(g);
 g.run("tab='market';state.economy.phase='boom';state.economy.months=ECON.boom.max-1;advanceEconomy(state);render()");
 assert.match(g.u(),/UK economy: Recession/);
 g.run('d38EconomyInfo({})');
 assert.match(g.el('dialog').innerHTML,/fewer pallet moves than your booked forecast/);
 assert.match(g.el('dialog').innerHTML,/actually requested but not completed/);
});
test('National Bids uses the same economy badge',()=>{
 const g=boot(app,31);setup(g);
 assert.match(g.run('d34Board()'),/UK economy: Steady/);
 g.run("state.economy.phase='recovery'");
 assert.match(g.run('d34Board()'),/UK economy: Recovery/);
});
