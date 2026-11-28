/* View-only network. No changes to rival economics or the player's saved site. */
const D32={site:null,selected:null,news:[],detailPan:0};
const d32Colours=['#fa9c89','#d9b4fb','#ffd17b','#9ce9b3','#87bbf3','#efafd6'];
const d32Area=s=>Math.max(1,s.sections||1)*25000;
const d32Cell=i=>[Math.floor(i/4)*2+i%2,i%4>=2?1:0];
const d32Works=s=>(s.projects||[]).find(p=>p.type==='Expansion'&&p.remaining>0);
function d32Sites(region){
 return [state.player,...state.rivals].flatMap((c,i)=>c.bankrupt?[]:c.sites.filter(s=>!region||s.region===region).map(s=>({s,c,own:!i,colour:i?d32Colours[(i-1)%d32Colours.length]:'#8ddbd5',key:s.id})));
}
function d32RegionSites(id){
 const list=d32Sites(id),build=d40Pending(id);
 if(build)list.push({s:{name:regionOf(id).name+' DC',sections:0},c:state.player,own:true,colour:'#ffcf80',key:'build-'+id,build});
 return list;
}
function d32Reset(){D27.map=false;D27.region=null;D32.site=null;D32.selected=null;}
function d32Snapshot(){return d32Sites().filter(e=>!e.own).map(({s,c})=>({id:s.id,owner:c.name,region:s.region,area:d32Area(s),works:!!d32Works(s)}));}
function d32Changes(before,after){
 const old=new Map(before.map(s=>[s.id,s])), now=new Set(after.map(s=>s.id)), news=[];
 for(const s of after){
  const p=old.get(s.id), place=regionOf(s.region).name;
  if(!p)news.push({...s,text:s.owner+' opened a depot in '+place+'.'});
  else if(s.area>p.area)news.push({...s,text:s.owner+' opened '+num(s.area-p.area)+' sq ft of extra space in '+place+'.'});
  else if(s.works&&!p.works)news.push({...s,text:s.owner+' started extending its '+place+' depot.'});
 }
 for(const s of before)if(!now.has(s.id))news.push({...s,text:s.owner+' closed a depot in '+regionOf(s.region).name+'.'});
 return news;
}
function d32News(source){
 if(!D32.news.length||state.finished)return;
 d27Modal(monthName(state.month)+' market news','<ul class="d32-news">'+D32.news.map(n=>'<li>'+esc(n.text)+'</li>').join('')+'</ul>',source);
}
function d32Shape(x,y,w,d,z=0){
 return [[x,y-z],[x+w,y-z],[x+w+d*.46,y-d*.66-z],[x+d*.46,y-d*.66-z]];
}
function d32Polygon(points,fill,stroke='none'){
 return '<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-linejoin="round"/>';
}
function d32Path(d,color,w,dash=''){
 return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
}
function d32Shed(e,x,y,i,tile=35){
 const {s,colour,own,c,build}=e, sections=build?0:d32Area(s)/25000, project=build||d32Works(s), col=d32Cell(sections+(project?0:-1))[0]+1, rows=sections>2?2:1, depth=tile, h=15;
 const roof=(a,b,color,stroke)=>d32Polygon(d32Shape(a,b,tile,depth,h),color,stroke);
 const cell=j=>{const [column,row]=d32Cell(j);return [x+column*tile+row*depth*.46,y-row*depth*.66];};
 const frontage=(Math.max(0,...Array.from({length:sections},(_,i)=>d32Cell(i)[0]))+1)*tile;
 let art=d32Polygon(d32Shape(x-10,y+37,frontage+22,59),'#8d9b92','#abb7a5');
 art+=d32Polygon(d32Shape(x-14,y+39,frontage+25,55),'#566663');
 for(let j=sections-1;j>=0;j--){
  const [a,b]=cell(j),[p,q,r,t]=d32Shape(a,b,tile,depth);
  art+=d32Polygon([q,r,[r[0],r[1]-h],[q[0],q[1]-h]],'#344750','#43595d');
  art+=d32Polygon([p,q,[q[0],q[1]-h],[p[0],p[1]-h]],'#58666a','#4d5f62');
  art+=roof(a,b,'url(#d32-roof)','#53656a');
  for(let k=4;k<tile;k+=4)art+=d32Path('M'+(a+k)+' '+(b-h)+'l'+(depth*.46)+' '+(-depth*.66),'#b1c0be',.28);
  art+=d32Path('M'+a+' '+(b-h)+'h'+tile,colour,2.4);
  art+=d32Polygon(d32Shape(a+8,b-7,13,7,h+.2),'#9eabb1','#5f737c');
 }
 if(project){
  const [a,b]=cell(sections), outline=d32Shape(a,b,tile,depth);
  art+=d32Polygon(outline,'#b89c6d','#715738');
  art+=d32Path('M'+outline.map(p=>p.join(' ')).join('L')+'Z','#ffce78',2,'4 3');
  if(project.remaining<=4)for(const [cx,cy] of outline)art+=d32Path('M'+cx+' '+cy+'v-15','#626664',1.7);
  if(project.remaining<=3)art+=d32Path('M'+d32Shape(a,b,tile,depth,15).map(p=>p.join(' ')).join('L')+'Z','#626664',2);
  art+='<g transform="translate('+(a+tile*.78)+' '+(b-4)+')"><ellipse cx="0" cy="3" rx="7" ry="3" fill="#786341"/><path d="M-3 0v-47h6v47m-6-9 6-9-6-9 6-9-6-9m-26-1h49m-49 0 26-8 23 8m-39 0v14h4" fill="none" stroke="#ffcd64" stroke-width="2" stroke-linejoin="round"/><circle cy="-48" r="2.5" fill="#fff5ce"/></g>';
 }
 const doors=build?0:DOT17Facilities.doorCount(s);
 for(let j=0;j<doors;j++){
  const a=x+5+(j+.4)*(frontage-9)/doors, w=Math.min(9,(frontage-9)/doors*.69);
  art+='<rect x="'+a+'" y="'+(y-11)+'" width="'+w+'" height="11" rx="1" fill="#19252b" stroke="#a2b2a6" stroke-width=".6"/>';
  art+=d32Path('M'+a+' '+(y+3)+'l-9 14','#eeca79',.8);
  if(j===0&&(own?dot19TruckCount(s,state.month)>0:contracts(s).length>0)){
   art+=d32Polygon(d32Shape(a-10,y+21,8,21,3),'#e6e8db','#485b5e');
   art+=d32Polygon(d32Shape(a-12,y+24,8,6,2),colour,'#455961');
  }
 }
 const label=build?'Your worksite':own?'Your depot':c.name, short=label.length>16?label.slice(0,14)+'…':label;
 const cy=y-(rows-1)*depth*.66-h-41, tx=x+Math.max(26,frontage/2);
 const lw=Math.max(58,Math.min(115,short.length*6.4+14));
 return '<g data-d32-pin="'+i+'" data-footprint="'+d32Area(s)+'" data-construction="'+(build?'new-site':project?'expansion':'none')+'" role="button" tabindex="0" aria-label="'+esc(label+': '+s.name+', '+num(d32Area(s))+' square feet'+(build?', under construction, '+build.remaining+' months remaining':project?', expansion underway':''))+'" aria-pressed="'+(D32.selected===e.key)+'" onclick="d32Select('+i+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();d32Select('+i+')}">'+
 '<rect x="'+(x-12)+'" y="'+(cy-2)+'" width="'+(col*tile+42)+'" height="'+(y+37-cy)+'" fill="transparent"/>'+
 art+d32Path('M'+tx+' '+(cy+21)+'v13',colour,1.7)+'<rect x="'+(tx-lw/2)+'" y="'+cy+'" width="'+lw+'" height="22" rx="5" fill="#182431" stroke="'+colour+'"/><text x="'+tx+'" y="'+(cy+15)+'" text-anchor="middle" fill="'+colour+'" font-size="11" font-weight="750">'+esc(short)+'</text></g>';
}
// Seeded decorative geography lives apart from site size and simulation.
function d32Art(list,region){
 const max=Math.max(1,...list.map(e=>Math.max(...Array.from({length:d32Area(e.s)/25000+!!d32Works(e.s)},(_,i)=>d32Cell(i)[0]))+1));
 const pitch=144+Math.min(3,max)*13, width=Math.max(386,198+max*84), rows=Math.max(2,Math.ceil(list.length/2)), height=rows*pitch+22;
 const arterial=width*.50, xRight=width*.57;
 let n=region==='mid'?731:region==='north'?314:942;
 const rnd=()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296;
 const poly=(x,y,w,h)=>[[x,y+14],[x+w-8,y],[x+w,y+h-12],[x+9,y+h]];
 const fields=Array.from({length:rows*6},(_,i)=>{
  const col=i%3, row=Math.floor(i/3), x=col*width/3-7+rnd()*9,y=row*height/(rows*2)-5, w=width/3-8,h=height/(rows*2)-8;
  const area=poly(x,y,w,h);
  return d32Polygon(area,['#8b9d6f','#a3a673','#99a879','#74926c'][i%4],'#5e7e58')+d32Polygon(area,'url(#d32-lines)');
 }).join('');
 const axis=y=>Math.round(arterial+25*Math.sin(y/58));
 const road='M'+Array.from({length:Math.ceil(height/7)+2},(_,i)=>axis(i*7)+' '+i*7).join('L');
 const placements=list.map((e,i)=>({e,i,x:i%2?xRight:30,y:Math.max(113,76+Math.min(3,max)*17)+Math.floor(i/2)*pitch+(i%2?22:0)}));
 const branches=placements.map(({x,y,i})=>{const j=Math.round((y+(i%2?-2:31))/7)*7;
  const a=x+19,b=y+33;
  return 'M'+a+' '+b+'Q'+(i%2?a-54:a+63)+' '+(b+14)+' '+axis(j)+' '+j;
 });
 const rd=[road,...branches];
 const roads=rd.map((d,i)=>d32Path(d,'#60735b',i?13:22)+d32Path(d,'#c5ccbd',i?10:18)+d32Path(d,'#46575b',i?8:15)+d32Path(d,'#d4d8c2',.65,'5 5')).join('');
 return '<svg class="d32-map" viewBox="0 0 '+width+' '+height+'" aria-label="Schematic regional road network"><defs><linearGradient id="d32-grass" x2=".9" y2="1"><stop stop-color="#a5b78c"/><stop offset="1" stop-color="#738f70"/></linearGradient><linearGradient id="d32-roof" x2=".2" y2="1"><stop stop-color="#8b9ca4"/><stop offset="1" stop-color="#657b86"/></linearGradient><pattern id="d32-lines" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(31)"><path d="M0 0v6" stroke="#d6c996" stroke-opacity=".28" stroke-width="2"/></pattern></defs><rect width="'+width+'" height="'+height+'" fill="url(#d32-grass)"/>'+fields+'<image href="dotv32-fields.webp?release=DOTv32" width="'+width+'" height="'+height+'" preserveAspectRatio="xMidYMid slice" opacity=".87" aria-hidden="true"/>'+roads+placements.map(p=>d32Shed(p.e,p.x,p.y,p.i)).join('')+'</svg>';
}
function d32Transition(next,out,focus,anchor='50% 50%'){
 const old=document.querySelector('.d32-stage,.d27-home .d21-yard-svg,.d27-map-svg');
 const permitted=visualSceneMotion&&old?.cloneNode&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof old.animate==='function';
 const ghost=permitted?old.cloneNode(true):null;
 if(ghost){
  const identifiers=new Map([...ghost.querySelectorAll('[id]')].map(el=>[el.id,'d32-ghost-'+el.id]));
  for(const el of ghost.querySelectorAll('*')){if(identifiers.has(el.id))el.id=identifiers.get(el.id);for(const a of [...el.attributes])if(a.value.includes('url(#'))el.setAttribute(a.name,a.value.replace(/url\(#([^)]*)\)/g,(all,id)=>identifiers.has(id)?'url(#'+identifiers.get(id)+')':all));}
 }
 next();render();
 const target=document.querySelector('.d32-stage,.d27-home .d21-yard-svg,.d27-map-svg');
 if(ghost&&target?.parentElement){
  const host=target.parentElement, layer=document.createElement('div');
  layer.className='d32-ghost';layer.inert=true;layer.setAttribute('aria-hidden','true');ghost.removeAttribute('id');layer.append(ghost);host.append(layer);
  target.style.transformOrigin=anchor;layer.style.transformOrigin=anchor;
  const ease='cubic-bezier(.22,.73,.21,1)', ms=360;
  target.animate([{opacity:0,transform:'scale('+(out?1.36:.75)+')'},{opacity:1,transform:'scale(1)'}],{duration:ms,easing:ease});
  const a=layer.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale('+(out?.65:1.55)+')'}],{duration:ms,easing:ease});
  a.onfinish=()=>layer.remove();a.oncancel=()=>layer.remove();
 }
 if(focus)document.querySelector(focus)?.focus({preventScroll:true});
}
function d32Region(id){
 if(!regions.some(r=>r.id===id))return;
 d32Transition(()=>{D27.map=true;D27.region=id;D32.site=null;D32.selected=null;},false,'#d27-home-title',id==='north'?'40% 30%':id==='south'?'52% 72%':'48% 56%');
}
function d32Zoom(){
 const s=selectedSite()||state.player.sites[0];
 if(D32.site){const idx=d32Sites(D27.region).findIndex(e=>e.key===D32.selected);
  d32Transition(()=>{D32.site=null;},true,idx>=0?'[data-d32-pin="'+idx+'"]':'#d27-home-title');return;}
 if(D27.region){const r=D27.region;
  d32Transition(()=>{D27.region=null;D32.selected=null;},true,'#d27-map-'+r);return;}
 if(D27.map&&s){d32Transition(()=>d32Reset(),false,'#d27-home-title');return;}
 if(!D27.map&&s){
  d32Transition(()=>{D27.map=true;D27.region=s.region;D32.selected=d32Sites(s.region).find(e=>e.s===s)?.key||null;},true,'#d27-home-title');return;
 }
 d32Transition(()=>{D27.map=true;},true,'#d27-home-title');
}
function d32Select(i){
 const e=d32RegionSites(D27.region)[i];if(!e)return;
 D32.selected=e.key;render();
 const pin=document.querySelector('[data-d32-pin="'+i+'"]');pin?.focus({preventScroll:true});
}
function d32Inspect(){
 const e=d32RegionSites(D27.region).find(e=>e.key===D32.selected);if(!e)return;
 if(e.build){d32Reset();pickRegion(e.build.region);goFromNav('investment');return;}
 if(e.own){d32Transition(()=>{selectedSiteId=e.s.id;selected=e.s.region;d32Reset();},false,'#d27-home-title');return;}
 const idx=d32Sites(D27.region).findIndex(entry=>entry.key===e.key);
 d32Transition(()=>{D32.site=e.key;D32.detailPan=0;},false,'#d27-home-title',idx%2?'73% 50%':'24% 50%');
}
function d32RegionView(){
 const list=d32RegionSites(D27.region), entry=list.find(e=>e.key===D32.selected)||list[0], region=regionOf(D27.region);
 if(entry)D32.selected=entry.key;
 const projects=list.filter(e=>d32Works(e.s)).length,open=list.filter(e=>!e.build).length;
 const item=entry?.build?'<div class="d32-selection"><div><b>Warehouse under construction</b><span>25,000 sq ft · '+num(entry.build.remaining)+' mo left</span></div>'+d27Button('View in Invest','d32Inspect()',false,'quiet')+'</div>':entry?'<div class="d32-selection"><div><b>'+esc((entry.own?'Your depot':entry.c.name)+' · '+entry.s.name)+'</b><span>'+num(d32Area(entry.s))+' sq ft open</span>'+
 (d32Works(entry.s)?'<strong>+25,000 sq ft · '+num(d32Works(entry.s).remaining)+' mo left</strong>':'')+'</div>'+d27Button(entry.own?'Open site ›':'Inspect site ›','d32Inspect()')+'</div>':'<div class="d32-selection">No warehouses in this territory.</div>';
 const invest=!list.some(e=>e.own)?'<div class="d32-selection"><span>You have no depot here.</span>'+d27Button('Open in Invest',"d32Reset();pickRegion('"+region.id+"');goFromNav('investment')",false,'quiet')+'</div>':'';
 return '<section class="d27-home d32-home"><h2 id="d27-home-title" tabindex="-1">'+esc(region.name)+'</h2><p class="d32-sub">'+num(open)+' '+(open===1?'site':'sites')+' open · '+num(projects)+' being extended'+(d40Pending(region.id)?' · 1 new build':'')+'</p><div class="d32-art"><div class="d32-stage">'+d32Art(list,region.id)+'</div></div>'+item+invest+'</section>';
}
function d32RivalModel(s){
 const live=contracts(s), spaces=siteSpace(s), occupied=live.reduce((sum,k)=>sum+k.spaces,0);
 const auto=Array.from({length:s.sections},(_,i)=>i).filter(i=>(assetFor(s,i)?.expires>state.month)||s.projects.some(p=>p.type==='Replacement'&&p.section===i));
 const trucks=dot19TruckCount(s,state.month);
 return {mode:'floor',motion:visualSceneMotion,sections:s.sections,racks:s.racks,occupied,spaces,staff:s.staff,opsManagers:s.managers,safetyManager:s.hs,stockManager:s.stockController,moves:live.reduce((sum,k)=>sum+Math.min(k.moves,k.spaces*5),0),automatedSections:auto,automated:auto.length,projects:s.projects,dockDoors:DOT17Facilities.doorCount(s),fireProtection:DOT20Fire.view(s),trucks,assignedTrucks:Math.min(trucks,s.staff)};
}
function d32RivalView(e){
 const {s,c}=e, v=d32RivalModel(s), m=DOT21Yard.model(v), works=d32Works(s), band=s.staff===0?'None':s.staff<=6?'Light':s.staff<=15?'Medium':'Large';
 const estate=DOT21Yard.estate(v), last=Math.max(0,estate.columns-2), pan=clamp(D32.detailPan,0,last);
 const scene=DOT21Yard.render({...v,estateStep:pan}).match(/<svg class="d21-yard-svg"[\s\S]*?<\/svg>/)?.[0].replace(/\s(?:data-scene-(?:hit|default|site)|tabindex|role|aria-label)="[^"]*"/g,'')||'';
 const screen=scene.replace('<svg ','<svg role="img" aria-label="Read-only warehouse cutaway" ');
 const pager=last?'<div class="d32-selection d32-pager">'+d27Button('‹ Previous','d32Pan(-1)',pan===0,'quiet')+'<span>'+num(pan+1)+' of '+num(last+1)+'</span>'+d27Button('Next ›','d32Pan(1)',pan===last,'quiet')+'</div>':'';
 const facts=[['Racking fitted',Math.round(m.fit*100)+'%'],['Pallet spaces booked',Math.round(m.fill*100)+'%'],['Sections with automation',v.automated+' of '+v.sections],['Staffing estimate',band]];
 return '<section class="d27-home d32-home"><h2 id="d27-home-title" tabindex="-1">'+esc(c.name)+'</h2><p class="d32-sub">'+esc(s.name)+' · '+num(d32Area(s))+' sq ft open · Read only</p><div class="d32-art"><div class="d32-stage '+(visualSceneMotion?'':'d21-paused')+'">'+screen+'</div></div>'+pager+'<dl class="d32-facts">'+facts.map(([l,x])=>'<div><dt>'+l+'</dt><dd>'+x+'</dd></div>').join('')+'</dl>'+
 (works?'<p class="d32-selection"><strong>Extension · +25,000 sq ft · '+num(works.remaining)+' mo left</strong></p>':'')+'</section>';
}
function d32Pan(step){
 const e=d32Sites(D27.region).find(e=>e.key===D32.site&&!e.own);if(!e)return;
 D32.detailPan=clamp(D32.detailPan+step,0,Math.max(0,DOT21Yard.estate(d32RivalModel(e.s)).columns-2));
 render();document.querySelector('.d32-pager button:not(:disabled)')?.focus({preventScroll:true});
}
function d32PublicRivals(){
 const rows=state.rivals.filter(c=>!c.bankrupt).map(c=>{
  const months=D32.news.filter(x=>x.owner===c.name), places=[...new Set(c.sites.map(s=>regionOf(s.region).name))];
  return '<tr><th scope="row">'+esc(c.name)+'</th><td>'+esc(places.join(', '))+'</td><td>'+esc(months.at(-1)?.text.replace(c.name+' ','')||(c.sites.some(d32Works)?'Extending a depot':d23Type(c).label))+'</td></tr>';
 }).join('');
 return '<section class="d27-panel"><h3 class="d32-rivals-title">Rivals at a glance</h3><table class="d27-table d32-rivals"><thead><tr><th>Operator</th><th>Footprint</th><th>Market signal</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
}
