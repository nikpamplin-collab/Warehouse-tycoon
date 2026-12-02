import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
const game=resolve(process.env.WT_BUILD_DIR||new URL('../solo/',import.meta.url).pathname);
const html=readFileSync(join(game,'index.html'),'utf8');
const code=[...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)].map(([,file,inline])=>{
 if(file)return /^dotv46-(guide|standings)\.js(?:\?|$)/.test(file)?'':readFileSync(join(game,file.split('?')[0]),'utf8');
 const end=inline.indexOf('try{const previous=localStorage.getItem(key);');
 if(end>=0)return inline.slice(0,end);
 return inline;
}).join('\n');
let adapted=code;
for(const [before,after] of [
 ["k.id!=='scenario-north'","!k.id.startsWith('scenario-north')"],
 ['function resolveTenders(){','function resolveTenders(second,secondBids={}){'],
 ['for(let c of state.rivals){let offer=aiOffer(c,t);','const b2=second&&secondBids[t.id],s2=b2&&availableSite(second,t);if(s2)offers.push({c:second,s:s2,...b2});for(let c of state.rivals){let offer=aiOffer(c,t);'],
 ['const item=d34Result(t);if(item)notes.push(item);continue;', 'const item=careerNational(t,second,secondBids);if(item)notes.push(item);continue;'],
 ['(o.c===state.player?0:rivalEdge','((o.c===state.player||o.c===second)?0:rivalEdge'],
]){if(!adapted.includes(before))throw Error('Expected game rule not found: '+before);adapted=adapted.replace(before,after);}
const out=new URL('../generated/',import.meta.url);mkdirSync(out,{recursive:true});
writeFileSync(new URL('engine.mjs',out), 'export function createEngine(seed){\nlet rng=seed>>>0; const Math=Object.create(globalThis.Math);Math.random=()=>((rng=(globalThis.Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);\nconst window={}; const elements=new Map();const document={addEventListener(){},getElementById(id){if(!elements.has(id))elements.set(id,{value:"",classList:{add(){},remove(){}},focus(){}});return elements.get(id);}}; const navigator={};\n'+adapted+'\nconst {WTVisual,WTVisualV16,DOT17Facilities,DOT20Fire}=window;\n'+readFileSync(new URL('../src/career-adapter.js',import.meta.url),'utf8')+'\n}\n');
