import test from 'node:test';
import assert from 'node:assert/strict';
import {MINE} from '../ring-transit/flight-core.mjs';
import {ARENA_RADIUS,DUEL_COLLIDERS,DUEL_STATION,STATION_HULL,ROCKS,newRound,advance,obstacleRay} from '../ring-transit/duel-core.mjs';
import {Vector3} from '../ring-transit/vendor/three.module.min.js';
const field=ROCKS.filter(b=>b.kind==='rock'||b.kind==='ice'),mid=field.filter(b=>Math.abs(b.p.z)<330);
const clearance=(h,p,d)=>{if(!h.half)return h.p.distanceTo(p)>h.r+d;return Math.max(0,Math.abs(p.x-h.p.x)-h.half.x,Math.abs(p.y-h.p.y)-h.half.y,Math.abs(p.z-h.p.z)-h.half.z)>d};
test('2.8 km arena has extra cover in all eight octants and clear bypasses',()=>{
 assert.equal(ARENA_RADIUS*2,2800);assert.ok(mid.length>=110);assert.equal(ROCKS.length,708);
 const oct=Array(8).fill(0);
 for(const b of field)if(Math.abs(b.p.y)>350&&b.p.length()>750)oct[(b.p.x>0?1:0)|(b.p.y>0?2:0)|(b.p.z>0?4:0)]++;
 assert.ok(oct.every(n=>n>=3),oct.join(','));
 assert.ok(field.some(b=>b.p.y>900)&&field.some(b=>b.p.y< -900));
 for(const x of [-465,465])for(let z=-610;z<=610;z+=10)assert.ok(DUEL_COLLIDERS.every(h=>clearance(h,new Vector3(x,0,z),25)));
 for(const s of newRound().ships)assert.ok(DUEL_COLLIDERS.every(h=>clearance(h,s.p,100)));
 assert.equal(ROCKS.filter(b=>b.kind==='station').length,1);
 assert.equal(STATION_HULL.length,MINE.length);
 for(let i=0;i<MINE.length;i++){const p=MINE[i],q=STATION_HULL[i];assert.deepEqual(q.center.clone().sub(DUEL_STATION.p).toArray(),[p.x,p.y,p.z]);assert.deepEqual(q.half.toArray(),p.half.toArray());}
});
test('original station walls block shots; the original middle tunnel is open',()=>{
 function setup(){
  const r=newRound(100);r.status='active';const [a,b]=r.ships;
  a.p.copy(DUEL_STATION.p).add(new Vector3(34,0,300));b.p.copy(DUEL_STATION.p).add(new Vector3(34,0,-300));
  a.input={yaw:0,pitch:0,thrust:false,fire:true};a.lastInput=100;
  return r;
 }
 const hit=setup(),blocked=setup();advance(hit,.025,[]);advance(blocked,.025,STATION_HULL);
 assert.equal(hit.ships[1].hp,80);assert.equal(blocked.ships[1].hp,100);assert.equal(blocked.shots[0].hit,false);
 const [a]=blocked.ships;a.p.copy(DUEL_STATION.p).add(new Vector3(34,0,145));a.v.set(0,0,-106);a.input={yaw:0,pitch:0,thrust:true,fire:false};
 for(let n=0;n<70&&a.hp===100;n++){blocked.clock+=33;a.lastInput=blocked.clock;advance(blocked,.033,STATION_HULL);}
 assert.ok(a.hp<100);assert.equal(a.reason,'obstacle');
 const entry=DUEL_STATION.p.clone().add(new Vector3(0,0,160)),dir=new Vector3(0,0,-1);
 assert.ok(STATION_HULL.every(h=>obstacleRay(entry,dir,h,330)===Infinity));
});
console.log('Arena visuals:',ROCKS.length,'midfield rocks/ice:',mid.length);
