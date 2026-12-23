import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from '../ring-transit/vendor/three.module.min.js';
import {advance,newRound,roundSnapshot,predictFlight,HIT_DAMAGE,DUEL_COLLIDERS,ARENA_RADIUS} from '../ring-transit/duel-core.mjs';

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


test('indexed arena collisions match the full scan around rocks, the mine and the boundary',()=>{
 const controls={yaw:.23,pitch:-.19,thrust:true,fire:false};
 let seed=34493;
 const uniform=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;
 const sym=()=>uniform()*2-1;
 const all=DUEL_COLLIDERS.slice();let hits=0;
 for(let i=0;i<4000;i++){
  const o=all[i%all.length], axis=new Vector3(sym(),sym(),sym()).normalize();
  const p=i%4===0?axis.clone().multiplyScalar(ARENA_RADIUS-6+sym()*25):o.p.clone().addScaledVector(axis,(o.r??o.half.length())+6+sym()*12);
  const v=axis.clone().multiplyScalar(i%4===0?106:-106);
  const state=()=>({p:p.clone(),v:v.clone(),q:new Quaternion(),hp:100,hit:0,cd:0,impactCd:0});
  const a=state(),b=state(),dt=i%6===0?.16:1/60;
  predictFlight(a,dt,controls);predictFlight(b,dt,controls,all);
  assert.deepEqual(a,b,'collision sample '+i);hits+=a.hit;
 }
 assert.ok(hits>100);
});
