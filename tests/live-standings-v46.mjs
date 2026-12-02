import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../dotv46-standings.js',import.meta.url),'utf8');

function fixture(){
 const records=new Map(), calls=[], elements={
  'd46-live-status':{textContent:'',isConnected:true},
  'd46-live-alias':{value:'Night Shift'}
 };
 let blocked=false, joinDeferred=null;
 const ctx=vm.createContext({
  D45Hall:{endpoint:'https://game.example/api/hall-of-fame'},
  d45HallOpen(){}, d43Debt:()=>({balance:123.45}),
  key:'save', state:{month:2,player:{cash:400,bankrupt:false}},
  localStorage:{
   getItem:k=>{if(blocked)throw Error('Storage denied');return records.get(k)||null;},
   setItem:(k,v)=>{if(blocked)throw Error('Storage denied');records.set(k,v);}
  },
  save:()=>{if(!blocked)records.set('save',JSON.stringify(ctx.state));},
  document:{getElementById:id=>elements[id]||null},
  window:{addEventListener(){}},
  URL,AbortSignal,crypto:globalThis.crypto,location:{origin:'https://game.example'},
  button:{disabled:false},
  async fetch(url,options){
   const request=JSON.parse(options.body);
   calls.push({...request,url:url.toString()});
   if(request.action==='join'&&joinDeferred)await joinDeferred;
   return {ok:true,async json(){return {entry:null,rows:[]};}};
  }
 });
 vm.runInContext(source,ctx);
 return {ctx,calls,records,elements,eval:code=>vm.runInContext(code,ctx),block:()=>{blocked=true;},delay:(p)=>{joinDeferred=p;}};
}
const next=()=>new Promise(resolve=>setTimeout(resolve,0));

test('no unauthorised publication; preserves closed-turn net cash, not open-turn purchases',async()=>{
 const f=fixture();
 f.eval('d46StandingsTurn(state,1)');
 assert.equal(f.calls.length,0);
 assert.equal(f.ctx.state.standingsLiveSnapshot.cash,40000);
 assert.equal(f.ctx.state.standingsLiveSnapshot.debt,12345);
 f.ctx.state.player.cash=1000; // Open turn change must not affect the snapshot just published.
 await f.eval("d46StandingsChange(button,'join')");
 assert.deepEqual(f.calls.map(x=>[x.action,x.month,x.cash,x.debt]),[['join',1,40000,12345]]);
 assert.equal(JSON.parse(f.records.get('save')).standingsLive.optedIn,true);
 f.eval('d46StandingsTurn(state,2)');
 assert.deepEqual(f.calls.map(x=>[x.action,x.month,x.cash,x.debt]),[['join',1,40000,12345],['tick',2,100000,12345]]);
 await f.eval("d46StandingsChange(button,'leave')");
 f.eval('d46StandingsTurn(state,3)');
 assert.deepEqual(f.calls.map(x=>x.action),['join','tick','leave']);
});
test('blocked browser save prevents publishing an entry which could not be removed later',async()=>{
 const f=fixture();f.block();
 await f.eval("d46StandingsChange(button,'join')");
 assert.equal(f.calls.length,0);
 assert.match(f.elements['d46-live-status'].textContent,/Enable browser storage/);
});
test('reset races with a pending join but removes the old save entry after acknowledgement',async()=>{
 const f=fixture();let finishJoin;
 f.delay(new Promise(resolve=>{finishJoin=resolve;}));
 const p=f.eval("d46StandingsChange(button,'join')");
 const secret=f.ctx.state.standingsLive.secret;
 assert.equal(JSON.parse(f.records.get('save')).standingsLive.joinPending,true);
 f.eval('d46StandingsReset(state);state={month:1,player:{cash:250000}}');
 assert.deepEqual(f.calls.map(x=>x.action),['join']);
 assert.deepEqual(JSON.parse(f.records.get('warehouse-tycoon-live-removals')),[secret]);
 finishJoin();await p;await next();
 assert.deepEqual(f.calls.map(x=>x.action),['join','leave']);
 assert.deepEqual(JSON.parse(f.records.get('warehouse-tycoon-live-removals')),[]);
 assert.equal(f.ctx.state.standingsLive,undefined);
});
