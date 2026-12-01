/* Home's single warning is derived from current usable capacity, not animation. */
function d33HomeWarning(s){
 const active=contracts(s), moves=active.reduce((a,k)=>a+Math.min(k.moves,k.spaces*5),0);
 const efficiency=managementPenalty(state.player,s), cap=siteCapacity(s,efficiency);
 if(moves>cap){
  const shifts=dot19ShiftPlan(s,state.month).filter(x=>x.staff>0);
  if(!shifts.length)return {type:'alert-office',route:'handling',label:'Not enough staff to cover forecast moves',tone:'warn'};
  const shortCrew=shifts.some(x=>x.workforce*efficiency<x.dock);
  const shortDocks=shifts.some(x=>x.dock<x.workforce*efficiency);
  if(!shortCrew)return {type:'alert-dock',route:'docks',label:'Dock doors are limiting pallet moves',tone:'warn'};
  return {type:'alert-office',route:'handling',label:shortDocks?'Staffing across shifts limits pallet moves':'Shift crews cannot cover forecast moves',tone:'warn'};
 }
 if(active.reduce((a,k)=>a+k.spaces,0)>siteSpace(s))
  return {type:'alert-storage',route:'storage',label:'Pallet storage falls short of bookings',tone:'warn'};
 return null;
}
function d33Popup(i,source){
 const site=state.player.sites[i],warning=site&&d33HomeWarning(site);if(!warning)return;
 const dest=warning.route==='handling'?'Ops Office':'Invest';
 d27Modal(warning.label,d27Button('Open '+dest,"d27SceneGo("+i+",'"+warning.route+"')",false,'wide'),source);
}
