import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile,boot,setup} from './runtime.mjs';
const app=compile(new URL('../',import.meta.url).pathname);
test('regional diorama shows every depot and each working 25,000 sq ft as one matching tile',()=>{
 const g=boot(app);setup(g);
 g.run(`state.rivals.slice(0,5).forEach((r,i)=>{const s=r.sites[0];s.region='mid';s.sections=i+1;s.projects=[];});
 const depot=state.rivals[1].sites[0];depot.projects=[{type:'Expansion',remaining:4}];
 var entries=d32RegionSites('mid'); var art=d32Art(entries,'mid');`);
 assert.equal(g.run('art.match(/data-d32-pin=/g).length'),g.run('entries.length'));
 assert.equal(g.run('art.match(/data-regional-drive=/g).length'),g.run('entries.length'));
 assert.equal(g.run('art.match(/data-regional-floor-tile=/g).length'),g.run('entries.reduce((n,e)=>n+e.s.sections,0)'));
 assert.equal(g.run('art.match(/data-regional-crane=/g).length'),1);
 assert.equal(g.run('d32Estate(entries.find(e=>e.s===depot)).sections'),2);
 assert.match(g.run('art'),/data-regional-work-stage="steel"/);
 assert.doesNotMatch(g.run('art'),/NaN|undefined/);
});
test('pending new depot shows groundworks, never an open floor tile, and has a connected yard',()=>{
 const g=boot(app);setup(g);
 g.run(`var pending={s:{name:'New DC',sections:0},c:state.player,own:true,colour:'#ffcf80',key:'build-north',build:{region:'north',remaining:6}}; var art=d32Art([pending],'north');`);
 assert.match(g.run('art'),/data-construction="new-site"/);
 assert.match(g.run('art'),/data-regional-work-stage="groundworks"/);
 assert.match(g.run('art'),/data-regional-drive="0"/);
 assert.doesNotMatch(g.run('art'),/data-regional-floor-tile=/);
 assert.equal(g.run('key'),'warehouse_tycoon_dotv42');
});
