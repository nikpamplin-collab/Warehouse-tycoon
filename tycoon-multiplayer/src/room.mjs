import {createEngine} from '../generated/engine.mjs';
export const TTL=14*86400000;
export const VERSION='warehouse-duel-v1';
export class Problem extends Error {
 constructor(status,message){super(message);this.status=status;}
}
const verify=(condition,status,message)=>{if(!condition)throw new Problem(status,message);};
const engineFor=game=>createEngine(game.rng);
export function roomCreate({host,invite,seed,now}){
 verify(typeof host==='string'&&typeof invite==='string',400,'Invalid room.');
 return {version:VERSION,host,invite,guest:null,expires:now+TTL,game:createEngine(seed).newGame(['Host Logistics','Guest Logistics']),plans:[null,null],revision:0};
}
export function roomSeat(room,key){
 if(key&&key===room.host)return 0;
 if(key&&key===room.guest)return 1;
 throw new Problem(403,'This link does not grant access to that seat.');
}
export function roomRead(room,seat){
 const engine=engineFor(room.game), data=engine.view(room.game,seat);
 return {...data,seat,joined:!!room.guest,ready:!!room.plans[seat],rivalReady:!!room.plans[1-seat],myPlan:room.plans[seat],revision:room.revision,expires:room.expires};
}
export function roomJoin(room,invite,newGuest){
 if(room.guest&&newGuest===room.guest)return roomRead(room,1);
 verify(invite&&invite===room.invite,403,'That invite is not valid.');
 verify(!room.guest,409,'This room already has two players.');
 room.guest=newGuest;room.invite=null;room.revision++;
 return roomRead(room,1);
}
export function roomLock(room,seat,month,input){
 verify(room.guest,409,'Wait for the other player to join.');
 verify(Number.isSafeInteger(month),400,'Invalid month.');
 if(month<room.game.month)return roomRead(room,seat); // Network retry after settlement.
 verify(month===room.game.month,409,'Refresh for the current month.');
 const engine=engineFor(room.game);
 verify(!engine.view(room.game,seat).done,409,'This match has finished.');
 if(room.plans[seat])return roomRead(room,seat);
 let plan;
 try{plan=engine.cleanPlan(room.game,seat,input);}
 catch(e){throw new Problem(400,e.message);}
 room.plans[seat]=plan;room.revision++;
 if(room.plans.every(Boolean)){
  room.game=engine.close(room.game,room.plans);room.plans=[null,null];room.revision++;
 }
 return roomRead(room,seat);
}
