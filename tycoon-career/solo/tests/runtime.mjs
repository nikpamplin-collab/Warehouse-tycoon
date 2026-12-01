import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
export function compile(folder){
 const html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
 const blocks=[...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)].map(([,file,inline])=>file?fs.readFileSync(path.join(folder,file.split('?')[0]),'utf8'):inline);
 return new vm.Script('var window=this;\n'+blocks.join('\n'),{filename:path.join(folder,'index.html')});
}
export function boot(script,seed=731,storage=new Map()){
 const elements=new Map(), events=new Map();
 function el(id){
  if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){}},focus(){}});
  return elements.get(id);
 }
 let next=seed>>>0;
 const math=Object.create(Math);math.random=()=>((next=(Math.imul(next,1664525)+1013904223)>>>0)/4294967296);
 const document={getElementById:el,querySelector:el,addEventListener:(t,fn)=>events.set(t,fn)};
 const context=vm.createContext({document,console,navigator:{},Math:math,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},alert:x=>{throw Error(x)}});
 const run=code=>vm.runInContext(code,context);
 script.runInContext(context);
 return {run,el,events,store:storage,u:()=>el('view').innerHTML,click:dataset=>events.get('click')({target:{closest:()=>({dataset})}})};
}
export function setup(g,name='Amber Pallet Co',site='Mercia DC'){
 g.el('newBusiness').value=name;g.el('newSite').value=site;g.run('startConfiguredGame()');
 assert.equal(g.run('state.player.name'),name);
}

// Test strategy uses the real preview to price the cheapest staffed roster and equipment
// that covers a gross forecast, including the volume from any bids still to be awarded.
export const planHandling = `
function planHandling(s,moves,cushion=1.17){
 const m=state.month+1,c=state.player,p=d21Projection(s),lanes=dot19Lanes(p,m);
 const demand=Math.ceil(moves*cushion);
 let best;
 for(let total=0;total<=24;total++){
  if(best&&total*dot19DayPay(s)>best.cost)break;
  const eff=managementPenalty(c,{...p,staff:total});
  for(let late=0;late<=Math.floor(total/2);late++){
   const day=total-late, roster=[day,late,0];
   for(let trucks=0;trucks<=day;trucks++){
    const cost=dot19Payroll({...p,staff:total,shiftStaff:roster})+trucks*DOT19_OPS.lease;
    if(best&&cost>=best.cost)break;
    if(dot19Capacity(p,m,eff,roster,trucks,lanes)<demand)continue;
    best={total,roster,trucks,cost};
   }
  }
 }
 return best;
}
function saveHandling(s,plan){
 if(!plan)throw Error('Test strategy did not find a viable roster');
 const m=state.month+1;
 s.staffPlan={count:plan.total,shifts:plan.roster,effective:m};
 s.mhePlan={count:plan.trucks,effective:m};
}
`;
