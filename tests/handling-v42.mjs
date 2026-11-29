import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile,boot,setup} from './runtime.mjs';
const code=compile(new URL('..',import.meta.url).pathname);
function game(){const g=boot(code,123);setup(g);g.run('var s=selectedSite();s.ci=1;s.staff=1;s.shiftStaff=[1,0,0];s.mheTrucks=0;s.racks=9;');return g;}
test('billable hourly rates halve player handling only; docks and pay stay unchanged',()=>{
 const g=game();
 assert.equal(g.run('siteCapacity(s)'),990);
 assert.equal(g.run('dot19Payroll(s)'),2500);
 g.run('s.mheTrucks=1');
 assert.equal(g.run('siteCapacity(s)'),1815);
 assert.equal(g.run('dot19ShiftPlan(s,1)[0].dock'),9900);
 assert.equal(g.run('dot17SiteOpsCosts(s).mheCost'),650);
 g.run('s.automationAssets=[{section:0,expires:25}]');
 assert.equal(g.run('siteCapacity(s)'),2475);
});
test('same 8,500 moves need five forklift operators rather than three; profit reflects labour and kit',()=>{
 const g=game();
 g.run(`var c=state.player; s.contracts=[{id:'steady',start:1,end:6,spaces:2200,moves:8500,storage:16,handling:5.5,spot:true}];
 Math.random=()=>.99;s.staff=3;s.shiftStaff=[3,0,0];s.mheTrucks=3;
 var low=companyMonth(c,1);
 s.staff=5;s.shiftStaff=[5,0,0];s.mheTrucks=5;var covered=companyMonth(c,1);`);
 assert.equal(g.run('low.handled'),5445);
 assert.equal(g.run('low.missedMoveCharge'),15275);
 assert.equal(g.run('covered.handled'),8500);
 assert.equal(g.run('covered.missedMoveCharge'),0);
 assert.equal(g.run('covered.labour+covered.mheCost-low.labour-low.mheCost'),6300);
 assert.equal(g.run('covered.profit-low.profit'),25777.5);
});
