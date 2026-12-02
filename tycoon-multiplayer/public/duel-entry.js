// Keep old invitation and recovery links working at the original address.
if(location.pathname==='/'){
 const hash=new URLSearchParams(location.hash.slice(1));
 const legacy=/^[a-f0-9]{48}$/.test(hash.get('room')||'')&&(hash.has('invite')||hash.has('seat'));
 location.replace(legacy?'/classic/'+location.hash:'/career/');
}else import('/duel.js?v=full-duel-1');
