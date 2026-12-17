import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from '../ring-transit/vendor/three.module.min.js';
import {advance,newRound,roundSnapshot,predictFlight,HIT_DAMAGE} from '../ring-transit/duel-core.mjs';

function tick(r,steps){
 for(let n=0;n<steps;n++){
  r.clock+=25;
  for(const ship of r.ships)ship.lastInput=r.clock;
  advance(r,.025,[]);
 }
}
test('laser records survive slow updates and five hits decide the duel',()=>{
 const room=newRound(1000);
 room.status='active';
 room.ships[0].p.set(0,0,150);
 room.ships[1].p.set(0,0,-150);
 room.ships[0].input={yaw:0,pitch:0,thrust:false,fire:true};
 tick(room,1);
 assert.equal(room.ships[1].hp,100-HIT_DAMAGE);
 tick(room,26);
 assert.equal(roundSnapshot(room).shots[0].id,1);
 tick(room,58);
 assert.equal(room.ships[1].hp,0);
 assert.equal(room.winner,0);
 assert.equal(room.status,'ended');
});
test('prediction moves a separate local pose without altering server state',()=>{
 const room=newRound();
 const original=roundSnapshot(room).ships[0];
 const pose={p:new Vector3().fromArray(original.p),v:new Vector3().fromArray(original.v),q:new Quaternion().fromArray(original.q),hp:100,hit:0,cd:0,impactCd:0};
 predictFlight(pose,.05,{yaw:.8,pitch:.5,thrust:true},[]);
 assert.notDeepEqual(pose.p.toArray(),original.p);
 assert.notDeepEqual(pose.q.toArray(),original.q);
 assert.deepEqual(roundSnapshot(room).ships[0],original);
});
