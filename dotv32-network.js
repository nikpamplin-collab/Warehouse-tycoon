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
function d32Polygon(points,fill,stroke='none'){
 return '<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-linejoin="round"/>';
}
function d32Path(d,color,w,dash=''){
 return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
}
// Regional diorama. Shared projection, tile dimensions, and lighting for every depot.
const d32Pt=(x,y,u,v,z=0)=>[+(x+u+v*.62).toFixed(2),+(y+u*.10-v*.62-z).toFixed(2)];
const d32Line=(pts,c,w,dash='')=>d32Path('M'+pts.map(p=>p.join(' ')).join('L'),c,w,dash);
function d32Block(p,u,v,w,d,z,h,roof,front,side,edge='none'){
 const quad=(h)=>[p(u,v,h),p(u+w,v,h),p(u+w,v+d,h),p(u,v+d,h)];
 const [a,b,c]=quad(z),[A,B,C,D]=quad(z+h);
 return d32Polygon([a,b,B,A],front,edge)+d32Polygon([b,c,C,B],side,edge)+d32Polygon([A,B,C,D],roof,edge);
}
function d32Truck(){
 return '<g><ellipse cx="-1" cy="2" rx="15" ry="5" fill="#1a211c" opacity=".45"/>'+
 '<rect x="-15" y="-4" width="29" height="9" rx="2" fill="#262b29"/>'+
 '<path d="M-15-6h20v8h-20z" fill="#a09e8a"/><path d="M-15-6h20v5h-20z" fill="#eeece1"/>'+
 '<path d="M6-5h5l4 3v4H6z" fill="currentColor"/><path d="M10-4h2l2 2h-4z" fill="#526167"/>'+
 '<path d="M-11 4h3m2 0h3m14 0h3" stroke="#191c1b" stroke-width="2"/></g>';
}
function d32Crane(p,u,v){
 const [x,y]=p(u,v);
 return '<g data-regional-crane="" transform="translate('+x+' '+y+')"><ellipse cx="-3" cy="1" rx="9" ry="4" fill="#443b2b" opacity=".6"/>'+
 '<path d="M-5 1h11v-4H-5z" fill="#72716a"/><path d="M-2-3v-59h5v59M-2-9l5-6-5-6 5-6-5-6 5-6-5-6 5-6-5-6m-42 3 62-13m-62 13 62-8m-62 8L0-70l17 3M0-70v8" fill="none" stroke="#ffc457" stroke-width="1.5"/>'+
 '<path d="M-26-55v19h4m39-28v6h5v-7" fill="none" stroke="#8b661e" stroke-width="1.5"/><circle cy="-70" r="1.4" fill="#ffefba"/></g>';
}
function d32Estate(e){
 const sections=e.build?0:d32Area(e.s)/25000, project=e.build||d32Works(e.s);
 const count=sections+(project?1:0);
 const cells=Array.from({length:count},(_,j)=>d32Cell(j));
 return {sections,project,cells,wide:(1+Math.max(0,...cells.map(p=>p[0])))*59,
  deep:(1+Math.max(0,...cells.map(p=>p[1])))*52};
}
// Local scenery has no bearing on site stats. Its muted tones keep operator colours legible.
function d32Tree(x,y,scale=1){
 return '<g transform="translate('+x+' '+y+') scale('+scale+')"><ellipse cx="-2" cy="1" rx="7" ry="3.8" fill="#29341f" opacity=".55"/><path d="M0 1v-7" stroke="#695b40" stroke-width="1.2"/><path d="M-6-6q-2-5 2-7 1-4 5-3 4 0 4 4 4 0 3 5-1 4-6 4-5 1-8-3z" fill="#506433"/><path d="M-4-10q0-4 5-5 3 0 4 2l-3 2-2 3z" fill="#8a9250"/><path d="M-5-7l3-2 4 2-2 3z" fill="#687a3b"/></g>';
}
function d32Hamlet(x,y){
 const p=(u,v,z)=>d32Pt(x,y,u,v,z);
 let art=d32Polygon([p(-7,-8),p(31,-8),p(31,23),p(-7,23)],'#8a8554','#6e7043');
 art+=d32Block(p,2,1,24,15,0,8,'#737264','#b9a783','#8f886d','#585b49');
 art+=d32Polygon([p(2,1,8),p(26,1,8),p(26,9,14),p(2,9,14)],'#65635d','#474a41');
 art+=d32Polygon([p(26,1,8),p(26,16,8),p(26,9,14)],'#8f8269','#595b48');
 art+=d32Block(p,21,9,3,3,12,6,'#beb48c','#9b866a','#81745a');
 for(const u of [5,11,20])art+=d32Polygon([p(u,1,3),p(u+2.8,1,3),p(u+2.8,1,6),p(u,1,6)],'#5e614e');
 return '<g aria-hidden="true">'+art+d32Tree(x-8,y+2,.92)+d32Tree(x+32,y-13,.69)+'</g>';
}
function d32Shed(e,x,y,i,ext){
 const {s,colour,own,c,build}=e, {sections,project,cells,wide,deep}=ext;
 const p=(u,v,z)=>d32Pt(x,y,u,v,z);
 const quad=(u,v,w,d,z=0)=>[p(u,v,z),p(u+w,v,z),p(u+w,v+d,z),p(u,v+d,z)];
 const line=(coords,stroke,w,dash)=>d32Line(coords.map(a=>p(...a)),stroke,w,dash);
 const h=20;
 let art='<g aria-hidden="true">'+d32Polygon(quad(-11,-47,wide+22,deep+53),'#485734','#3c482e');
 art+=d32Polygon(quad(-9,-44,wide+18,deep+48),'url(#regional-yard)','#b7ad88');
 art+=d32Polygon(quad(-9,-44,wide+18,deep+48),'url(#regional-grit)');
 for(let j=0;j<wide/10;j++){
  const a=j*10;
  art+=line([[a,-39],[a,-29]],'#ccc5a9',.54);
 }
 art+=line([[0,-39],[wide-3,-39]],'#ccc5a9',.53);
 // Verge opposite the entrance: a visual boundary without blocking the drive.
 for(const [u,v,scale] of [[-11,-32,.73],[-11,-22,.61],[wide+10,-19,.78],[wide+10,-8,.67]]){
  const [a,b]=p(u,v);art+=d32Tree(a,b,scale);
 }
 // Paint back-to-front, so the front face of a rear tile never shows through the near tile.
 const order=cells.map(([u,v],j)=>({u:u*59,v:v*52,j})).sort((a,b)=>b.v-a.v||a.u-b.u);
 let crane='';
 for(const {u,v,j} of order){
  art+=d32Polygon(quad(u-7,v+4,62,54),'#2b302b');
  if(j===sections&&project){
   const stage=project.remaining<=2?'fitting':project.remaining<=4?'steel':'groundworks';
   art+='<g data-regional-work-stage="'+stage+'">'+d32Polygon(quad(u,v,59,52),'url(#regional-dirt)','#a68d58');
   for(let k=5;k<54;k+=9) art+=line([[u+k,v+2],[u+k,v+49]],'#d1b483',.75);
   art+=line([[u,v],[u+59,v],[u+59,v+52],[u,v+52],[u,v]],'#ed944b',1.5,'3 1');
   if(stage!=='groundworks'){
    for(let k=1;k<=58;k+=19)for(const depth of [2,50])art+=line([[u+k,v+depth],[u+k,v+depth,h]],'#6f7471',2);
    for(let k=1;k<=58;k+=19)art+=line([[u+k,v+2,h],[u+k,v+50,h]],'#a7a6a0',1.7);
    art+=line([[u+1,v+2,h],[u+58,v+2,h],[u+58,v+50,h],[u+1,v+50,h]],'#a7a6a0',1.7);
    if(stage==='fitting')art+=d32Polygon(quad(u+2,v+17,37,33,h),'url(#regional-roof)','#a9ada3');
   }
   for(const a of [5,27,45])art+=d32Block(p,u+a,v+5,8,5,0,2,'#b6aa91','#897a62','#605849');
   crane=d32Crane(p,u+46,v+28);
   art+='</g>';continue;
  }
  art+='<g data-regional-floor-tile="">'+d32Block(p,u,v,59,52,0,h,'url(#regional-roof)','url(#regional-front)','#3d494b','#414b4a');
  art+=d32Polygon(quad(u,v,59,52,h+.1),'url(#regional-grit)');
  for(let k=2;k<59;k+=3)art+=line([[u+k,v,h],[u+k,v+52,h]],'#bfc6c3',.32);
  for(let k=2;k<59;k+=2.7)art+=line([[u+k,v,1],[u+k,v,h]],'#a7aea3',.21);
  for(let k=3;k<52;k+=3)art+=line([[u+59,v+k,1],[u+59,v+k,h]],'#858f89',.25);
  for(const k of [9,35])for(const l of [10,32]){
   art+=d32Block(p,u+k,v+l,11,7,h+.1,.65,'#a2aea9','#737a76','#666e6b','#727d79');
   art+=line([[u+k+2,v+l+3,h+1],[u+k+9,v+l+3,h+1]],'#bdc3b8',.47);
  }
  art+=line([[u,v+52,h],[u+59,v+52,h],[u+59,v,h],[u,v,h]],colour,1.9);
  if(!cells.some(([q,r],idx)=>idx<sections&&q*59===u+59&&r*52===v)){
   for(const k of [7,16,25,34,43])art+=d32Polygon([p(u+59,v+k,4),p(u+59,v+k+5,4),p(u+59,v+k+5,10),p(u+59,v+k,10)],'#c8ad71','#71674e');
  }
  art+='</g>';
 }
 const frontWidth=sections?(1+Math.max(...cells.slice(0,sections).map(p=>p[0])))*59:0;
 const doors=build?0:DOT17Facilities.doorCount(s);
 const active=!build&&(own?dot19TruckCount(s,state.month)>0:contracts(s).length>0);
 for(let j=0;j<doors;j++){
  const spacing=(frontWidth-14)/doors, a=7+(j+.5)*spacing, w=Math.min(12,spacing*.72);
  const frame=(l,r,top)=>[p(a-l,0,0),p(a+r,0,0),p(a+r,0,top),p(a-l,0,top)];
  art+=d32Polygon(frame(w*.5+1,w*.5+1,12),'#202723','#a48347')+d32Polygon(frame(w*.5,w*.5,10),'url(#regional-shutter)');
  for(const z of [2,4,6,8])art+=line([[a-w/2,0,z],[a+w/2,0,z]],'#a7a69c',.29);
  art+=line([[a-w/2-1.8,-1],[a-w/2-1.8,-24]],'#e0b959',.57)+line([[a+w/2+1.8,-1],[a+w/2+1.8,-24]],'#e0b959',.57);
  const [lx,ly]=p(a,-.5,14);
  art+='<circle cx="'+lx+'" cy="'+ly+'" r="4" fill="url(#regional-lamp)"/><circle cx="'+lx+'" cy="'+ly+'" r="1.1" fill="#ffe6a6"/>';
  if(active&&j===0){const pt=p(a,-13);art+='<g transform="translate('+pt.join(' ')+') rotate(123) scale(.73)" color="'+colour+'">'+d32Truck()+'</g>';}
 }
 const [tx,ty]=p((frontWidth||wide)/2,deep,h+25);
 const name=build?'Your worksite':own?'Your depot':c.name;
 const short=name.length>18?name.slice(0,16)+'…':name, lw=Math.max(84,short.length*7.65+14);

 return '<g data-d32-pin="'+i+'" data-footprint="'+d32Area(s)+'" data-construction="'+(build?'new-site':project?'expansion':'none')+'" role="button" tabindex="0" aria-label="'+esc(name+': '+s.name+', '+num(d32Area(s))+' square feet'+(project?', '+(build?'under construction':'extension underway')+', '+project.remaining+' months remaining':''))+'" aria-pressed="'+(D32.selected===e.key)+'" onclick="d32Select('+i+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();d32Select('+i+')}">'+
 '<rect x="'+(tx-lw/2-4)+'" y="'+(ty-20)+'" width="'+(lw+8)+'" height="50" fill="transparent"/>'+art+crane+d32Path('M'+tx+' '+(ty+5)+'v10',colour,1.25)+
 '<rect class="d32-pin-plate" x="'+(tx-lw/2)+'" y="'+(ty-15)+'" width="'+lw+'" height="24" rx="6" fill="#182431" stroke="'+colour+'"/><text x="'+tx+'" y="'+ty+'" text-anchor="middle" fill="#fff8e7" font-size="14" font-weight="730">'+esc(short)+'</text></g></g>';
}
function d32Layout(list){
 const estates=list.map(d32Estate);
 const lefts=[3,1,0,2], threes=[3,1,0], twos=[1,0];
 const order=list.length>=4?[...lefts,...list.slice(4).map((_,i)=>i+4)]:list.length===3?threes:list.length===2?twos:[1];
 const span=e=>e.wide+e.deep*.62;
 const left=Math.max(102,...estates.filter((_,i)=>order[i]%2===1).map(span));
 const right=Math.max(103,...estates.filter((_,i)=>order[i]%2===0).map(span));
 const middle=left+88, width=Math.ceil(left+right+184);
 const rows=Math.max(2,Math.ceil(list.length/2)), height=rows*231+77;
 const places=list.map((e,i)=>{
  const j=order[i], right=j%2===0, rank=Math.floor(j/2), ext=estates[i];
  const y=155+rank*219+(right?0:99)+Math.max(0,ext.deep-104)*.62;
  return {e,i,right,x:right?middle+48:middle-38-span(ext),y,ext};
 });

 return {width,height,middle,places};
}
function d32Art(list,region){
 const {width,height,middle,places}=d32Layout(list);
 const phase=region==='north'?.6:region==='south'?2.5:1.4;
 const axis=y=>+(middle+34*Math.sin(y/74+phase)+19*Math.sin(y/109+.4)).toFixed(1);
 const road='M'+Array.from({length:Math.ceil(height/6)+1},(_,i)=>axis(i*6)+' '+i*6).join('L');
 const crossY=height-43, cross='M-10 '+(height-22)+'C'+(middle-105)+' '+(height-7)+' '+(middle-75)+' '+(height-54)+' '+axis(crossY)+' '+crossY+'S'+(width-63)+' '+(height-23)+' '+(width+15)+' '+(height-104);
 const branches=places.map(({i,x,y,right,ext})=>{
  const pt=d32Pt(x,y,right?9:ext.wide-6,-40), join=Math.round(pt[1]+(right?32:12)), end=[axis(join),join], dir=right?-1:1;
  return [i,'M'+pt.join(' ')+'C'+(pt[0]+dir*5)+' '+(pt[1]+23)+' '+(end[0]-dir*28)+' '+(join+3)+' '+end.join(' ')];
 });
 // Paint all road beds before line markings, so branches visually merge into the same asphalt.
 const lanes=[[null,road,21],[null,cross,16],...branches.map(([i,d])=>[i,d,11])];
 const roads=lanes.map(([i,d,w])=>'<g'+(i==null?'':' data-regional-drive="'+i+'"')+'>'+d32Path(d,'#41452f',w+4)+d32Path(d,'#bdb69a',w+1.8)+'</g>').join('')+
  lanes.map(([,d,w])=>d32Path(d,'url(#regional-road)',w)).join('')+
  d32Path(road,'#e4dac2',.71,'5 4')+d32Path(cross,'#e4dac2',.55,'4 4');
 const traffic=places.length?'<g color="#df9b7e" transform="translate('+axis(height*.42)+' '+height*.42+') rotate(93)">'+d32Truck()+'</g><g color="#d2dcdf" transform="translate('+axis(height*.78)+' '+height*.78+') rotate(-68) scale(.85)">'+d32Truck()+'</g>':'';
 const panels=Math.max(1,Math.round(height/540));
 const backdrop=Array.from({length:panels},(_,i)=>'<image href="dotv32-fields.webp?release=DOTv32" x="0" y="'+i*height/panels+'" width="'+width+'" height="'+(height/panels+1)+'" preserveAspectRatio="xMidYMid slice" aria-hidden="true"/>').join('');
 return '<svg class="d32-map" viewBox="0 0 '+width+' '+height+'" aria-label="Schematic regional road network"><defs>'+
  '<linearGradient id="regional-roof" x1="0" y1="0" x2="70%" y2="100%"><stop stop-color="#65747a"/><stop offset="1" stop-color="#47545b"/></linearGradient>'+
  '<linearGradient id="regional-front" x2="0" y2="100%"><stop stop-color="#566163"/><stop offset="1" stop-color="#434a47"/></linearGradient>'+
  '<linearGradient id="regional-shutter" x2="0" y2="100%"><stop stop-color="#393b33"/><stop offset="1" stop-color="#67675a"/></linearGradient>'+
  '<linearGradient id="regional-yard" x2="55%" y2="100%"><stop stop-color="#978e79"/><stop offset="1" stop-color="#747161"/></linearGradient>'+
  '<linearGradient id="regional-dirt" x2="55%" y2="100%"><stop stop-color="#bba576"/><stop offset="1" stop-color="#93774f"/></linearGradient>'+
  '<linearGradient id="regional-road"><stop stop-color="#5d605c"/><stop offset=".46" stop-color="#575954"/><stop offset="1" stop-color="#676962"/></linearGradient>'+
  '<radialGradient id="regional-lamp"><stop stop-color="#ffe4a1" stop-opacity=".9"/><stop offset="1" stop-color="#ffc567" stop-opacity="0"/></radialGradient>'+
  '<pattern id="regional-grit" width="10" height="8" patternUnits="userSpaceOnUse"><path d="M1 1h.4m4 2h.5m3 3h.3m-6 1h.7" stroke="#ebe0c2" stroke-width=".45" opacity=".35"/><path d="M5 0h.3M2 4h.6m5 3h.5" stroke="#34362c" stroke-width=".45" opacity=".4"/></pattern>'+
  '</defs><rect width="'+width+'" height="'+height+'" fill="#87905c"/>'+backdrop+roads+traffic+
  (places.length?d32Hamlet(24,70)+d32Hamlet(width-75,height-79):'')+
  [...places].sort((a,b)=>a.y-b.y||a.x-b.x).map(({e,x,y,i,ext})=>d32Shed(e,x,y,i,ext)).join('')+'</svg>';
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
 const {width,height,places}=d32Layout(d32RegionSites(D27.region));
 const p=places.find(p=>p.e.key===e.key);
 const anchor=p?Math.round((p.x+p.ext.wide*.5)/width*100)+'% '+Math.round(p.y/height*100)+'%':'50% 50%';
 d32Transition(()=>{D32.site=e.key;D32.detailPan=0;},false,'#d27-home-title',anchor);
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
