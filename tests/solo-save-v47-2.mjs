import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {boot,compile,setup} from './runtime.mjs';
const folder=new URL('../',import.meta.url);
const app=compile(folder.pathname);
const key='warehouse_tycoon_dotv44';
function campaign(){
 const g=boot(app);setup(g,'Later Logistics');return g;
}
test('reopening with unreadable Safari storage never writes a new game over existing copies',()=>{
 const g=campaign();g.run('state.month=125;save()');
 class ReadBlocked extends Map{get(k){if(this.blocked)throw Error('storage unavailable');return super.get(k);}}
 const store=new ReadBlocked(g.store), original=store.get(key);
 store.blocked=true;const result=boot(app,91,store);store.blocked=false;
 assert.equal(result.run('D35.saveError'),true);
 result.el('newBusiness').value='New';result.el('newSite').value='Test';result.run('startConfiguredGame()');
 assert.equal(store.get(key),original);assert.equal(result.run('D35.saveError'),true);
});
test('a stale tab cannot replace a newer saved copy or its backup',()=>{
 const g=campaign();g.run('state.month=20;save()');
 const other=boot(app,91,g.store);other.run('state.month=123;save()');
 g.run('state.month=21;save()');
 assert.equal(JSON.parse(g.store.get(key)).month,123);
 assert.equal(JSON.parse(g.store.get(key+'_backup')).month,20);
 assert.equal(g.run('D35.saveError'),true);
});
test('when a matching backup is newer, read it without rewriting either copy',()=>{
 const g=campaign();const saved=JSON.parse(g.store.get(key));const old=JSON.stringify({...saved,month:16}),later=JSON.stringify({...saved,month:125});
 const store=new Map([[key,old],[key+'_backup',later]]);
 const reopened=boot(app,91,store);assert.equal(reopened.run('state.month'),125);
 assert.equal(store.get(key),old);assert.equal(store.get(key+'_backup'),later);
 reopened.run('state.month=126;save()');
 assert.equal(JSON.parse(store.get(key)).month,126);assert.equal(store.get(key+'_backup'),later);
 const other=new Map([[key,old],[key+'_backup',JSON.stringify({...saved,month:125,seed:0.21})]]);
 assert.equal(boot(app,91,other).run('state.month'),16);
});
test('quota fallback preserves long careers and every monthly player result for 31 years',()=>{
 class Limited extends Map{
  set(k,v){
   const size=[...this].filter(([name])=>name!==k).reduce((a,[name,value])=>a+name.length+value.length,0)+k.length+v.length;
   if(size>2200000){this.fail=(this.fail||0)+1;throw Object.assign(Error('quota'),{name:'QuotaExceededError'});}
   return super.set(k,v);
  }
 }
 const store=new Limited([['warehouse_tycoon_dotv43','x'.repeat(460000)]]);
 const g=boot(app,42,store);setup(g,'Long Career');
 g.run('D35.booting=true');
 for(let i=0;i<372;i++){
  g.run('state.player.cash=1e8;nextMonth(true)');
  if((i+1)%60===0||i===371)g.run('D35.booting=false;save();D35.booting=true');
 }
 g.run('D35.booting=false');
 assert.ok(store.fail>0);
 assert.equal(g.run('D35.saveError'),false);
 const saved=JSON.parse(g.run('wtSaveDecode(localStorage.getItem(key))')), inPlay=JSON.parse(g.run('JSON.stringify(state)'));
 assert.equal(saved.month,373);assert.deepEqual(saved,inPlay);
 assert.deepEqual(saved.rivals.map(c=>c.history.slice(-12)),inPlay.rivals.map(c=>c.history.slice(-12)));
 assert.equal(boot(app,98,store).run('state.month'),373);
});
test('failed writes stay visible and recover on a later action, without reloading',()=>{
 class Denied extends Map{set(k,v){if(this.blocked&&k===key)throw Error('blocked');return super.set(k,v);}}
 const g=campaign();const store=new Denied(g.store), playable=boot(app,78,store);
 store.blocked=true;playable.run('state.month=124;save()');
 assert.equal(playable.el('d35-save-error').hidden,false);
 store.blocked=false;playable.run('save()');
 assert.equal(playable.el('d35-save-error').hidden,true);assert.equal(JSON.parse(store.get(key)).month,124);
});
test('recovery lists and deduplicates later snapshots without calling any storage write',()=>{
 const source=fs.readFileSync(new URL('save-recovery.html',folder),'utf8').match(/<script>([\s\S]+)<\/script>/)[1];
 const ctx=vm.createContext({document:{getElementById:()=>({addEventListener(){}})}});
 vm.runInContext(fs.readFileSync(new URL('lz-string-1.5.0.min.js',folder),'utf8')+'\n'+fs.readFileSync(new URL('save-encoding.js',folder),'utf8')+'\n'+source,ctx);
 const g=campaign(), raw=g.store.get(key), later=JSON.stringify({...JSON.parse(raw),month:125});
 const records=new Map([[key,raw],[key+'_backup',later],['warehouse_tycoon_dotv43',later]]);
 records.set(key+'_backup',vm.runInContext('wtSaveEncode('+JSON.stringify(later)+')',ctx));
 ctx.storage={getItem:k=>records.get(k),setItem(){throw Error('must not write');}};
 assert.equal(vm.runInContext('JSON.stringify(readSoloCopies(storage).copies.map(s=>s.month))',ctx),'[125,1]');
});

test('confirmed June 2031 restore keeps April 2027 and leaves the recovery copy unchanged',()=>{
 const source=fs.readFileSync(new URL('save-recovery.html',folder),'utf8').match(/<script>([\s\S]+)<\/script>/)[1];
 const ctx=vm.createContext({document:{getElementById:()=>({addEventListener(){}})}});
 vm.runInContext(fs.readFileSync(new URL('lz-string-1.5.0.min.js',folder),'utf8')+'\n'+fs.readFileSync(new URL('save-encoding.js',folder),'utf8')+'\n'+source,ctx);
 const g=campaign(), career=JSON.parse(g.store.get(key));
 const current=JSON.stringify({...career,month:16}), later=JSON.stringify({...career,month:66});
 const store=new Map([[key,current],[key+'_backup',later]]);
 ctx.storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 vm.runInContext('var later=readSoloCopies(storage).copies[0]; var expected=storage.getItem(primaryKey);',ctx);
 assert.equal(store.get(key),current);
 ctx.storage.setItem=(k,v)=>{if(k===key)throw Error('storage blocked');store.set(k,v);};
 assert.throws(()=>vm.runInContext('restoreSoloCopy(storage,later,expected)',ctx),/storage blocked/);
 assert.equal(store.get(key),current);
 assert.equal(store.get(key+'_backup'),later);
 ctx.storage.setItem=(k,v)=>store.set(k,v);
 vm.runInContext('restoreSoloCopy(storage,later,expected)',ctx);
 assert.equal(vm.runInContext('wtSaveDecode(storage.getItem(primaryKey))',ctx),later);
 assert.equal(vm.runInContext('wtSaveDecode(storage.getItem(restoreKeys[0]))',ctx),current);
 assert.equal(store.get(key+'_backup'),later);
 assert.equal(boot(app,91,store).run('state.month'),66);
 assert.throws(()=>vm.runInContext('restoreSoloCopy(storage,later,expected)',ctx),/changed/);
});

test('restore also works when the old primary is damaged and leaves plain JSON for older game tabs',()=>{
 const source=fs.readFileSync(new URL('save-recovery.html',folder),'utf8').match(/<script>([\s\S]+)<\/script>/)[1];
 const ctx=vm.createContext({document:{getElementById:()=>({addEventListener(){}})}});
 vm.runInContext(fs.readFileSync(new URL('lz-string-1.5.0.min.js',folder),'utf8')+'\n'+fs.readFileSync(new URL('save-encoding.js',folder),'utf8')+'\n'+source,ctx);
 const g=campaign(), latest=JSON.stringify({...JSON.parse(g.store.get(key)),month:66}), broken='WT-LZ1:!';
 const store=new Map([[key,broken],['warehouse_tycoon_dotv43',latest]]);
 ctx.storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 vm.runInContext('var copy=readSoloCopies(storage).copies[0]; restoreSoloCopy(storage,copy,storage.getItem(primaryKey));',ctx);
 assert.equal(store.get(key),latest);
 assert.equal(store.get('warehouse_tycoon_pre_restore'),broken);
 assert.equal(store.get('warehouse_tycoon_dotv43'),latest);
 assert.equal(boot(app,91,store).run('state.month'),66);
});

test('using a downloaded June 2031 file works with no recovery copy in this browser',()=>{
 const source=fs.readFileSync(new URL('save-recovery.html',folder),'utf8').match(/<script>([\s\S]+)<\/script>/)[1];
 const ctx=vm.createContext({document:{getElementById:()=>({addEventListener(){}})}});
 vm.runInContext(fs.readFileSync(new URL('lz-string-1.5.0.min.js',folder),'utf8')+'\n'+fs.readFileSync(new URL('save-encoding.js',folder),'utf8')+'\n'+source,ctx);
 const g=campaign(), career=JSON.parse(g.store.get(key));
 const before=JSON.stringify({...career,month:16,seed:0.7});
 const store=new Map([[key,before]]);
 g.run('state.month=65;state.player.cash=1e8;nextMonth(true);');
 ctx.download=g.run('JSON.stringify(state)');
 ctx.storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 assert.equal(vm.runInContext('var file=fileCopy(download); file.month',ctx),66);
 assert.equal(store.get(key),before);
 assert.equal(vm.runInContext('file.name',ctx),'Later Logistics');
 assert.throws(()=>vm.runInContext('fileCopy(download.replace("Later Logistics","<img>"))',ctx),/unsupported/);
 assert.throws(()=>vm.runInContext('fileCopy(download.replace("Later Logistics","javascript:hi"))',ctx),/unsupported/);
 assert.throws(()=>vm.runInContext('fileCopy("{}")',ctx),/not a readable Solo save/);
 vm.runInContext('restoreSoloCopy(storage,file,storage.getItem(primaryKey))',ctx);
 const reopened=boot(app,91,store);
 assert.equal(reopened.run('state.month'),66);
 assert.equal(reopened.run('state.player.name'),'Later Logistics');
 assert.equal(reopened.run('state.player.history.length'),g.run('state.player.history.length'));
 assert.equal(vm.runInContext('wtSaveDecode(storage.getItem(restoreKeys[0]))',ctx),before);
});
