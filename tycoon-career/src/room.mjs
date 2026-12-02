import {createEngine} from '../generated/engine.mjs';
export const TTL=180*86400000;
export class Problem extends Error{constructor(status,message){super(message);this.status=status;}}
const verify=(b,status,msg)=>{if(!b)throw new Problem(status,msg);};
const engine=r=>createEngine(r.game.rng);
export function roomCreate({host,invite,seed,now,options}){
 return {host,invite,guest:null,expires:now+TTL,game:createEngine(seed).startCareer(options),ready:[false,false],rev:[0,0]};
}
export function roomSeat(r,k){if(k&&k===r.host)return 0;if(k&&k===r.guest)return 1;throw new Problem(403,'That seat link is not valid.');}
export function roomRead(r,seat){return {...engine(r).display(r.game,seat),seat,ready:r.ready[seat],rivalReady:r.ready[1-seat],joined:!!r.guest,revision:r.rev[seat],expires:r.expires};}
export function roomJoin(r,invite,guest){
 if(r.guest===guest)return roomRead(r,1);
 verify(invite&&invite===r.invite&&!r.guest,403,'That invite is not valid or has already been used.');
 r.invite=null;r.guest=guest;return roomRead(r,1);
}
export function roomAction(r,seat,input){
 verify(Number.isSafeInteger(input?.month)&&input.month===r.game.month,409,'The month changed. Refresh before acting.');
 verify(Number.isSafeInteger(input?.revision)&&input.revision===r.rev[seat],409,'The match changed. Refresh and retry.');
 verify(!r.ready[seat],409,'Your turn is already locked.');
 try{r.game=engine(r).command(r.game,seat,input.action);}
 catch(e){throw new Problem(400,e.message);}
 r.rev[seat]++;return roomRead(r,seat);
}
export function roomLock(r,seat,month){
 verify(r.guest,409,'Wait for the second player.');
 verify(Number.isSafeInteger(month)&&month<=r.game.month,409,'Refresh for the current month.');
 if(month<r.game.month||r.ready[seat])return roomRead(r,seat);
 verify(!r.game.companies[seat].bankrupt,409,'This company has closed.');
 r.ready[seat]=true;r.rev[seat]++;
 if(r.ready.every((x,i)=>x||r.game.companies[i].bankrupt)){
  r.game=engine(r).advance(r.game);
  for(const meta of r.game.meta)if(meta.careerResult&&!meta.careerResult.id)meta.careerResult.id=crypto.randomUUID();
  r.ready=[false,false];r.rev=r.rev.map(n=>n+1);
 }
 return roomRead(r,seat);
}
