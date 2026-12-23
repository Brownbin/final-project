import {Vector3 as V,Quaternion as Q} from './vendor/three.module.min.js';
import {makeFlight,MINE,boxSweep} from './flight-core.mjs';
import {randomFrom} from './flight-math.mjs';

export const ARENA_RADIUS=1400, SHIP_HP=100, HIT_DAMAGE=20, ROUND_SECONDS=180, SPEED=106;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const UP=new V(0,1,0), SIDE=new V(1,0,0), FWD=new V(0,0,-1);
const start=[new V(0,0,930),new V(0,0,-930)];
const zero=Object.freeze({yaw:0,pitch:0,thrust:false,fire:false});
const fieldSeed=529247;
export const DUEL_STATION=Object.freeze({
 p:new V(0,-36,0),r:158,kind:'station',axis:UP,angle:0,spin:0
});
// The station is the actual single-player mine. Translate the same structural
// pieces, preserving the open tunnel instead of enclosing it in a sphere.
export const STATION_HULL=Object.freeze(MINE.map(part=>{
 const center=DUEL_STATION.p.clone().add(new V(part.x,part.y,part.z));
 return Object.freeze({center,p:center,half:part.half.clone(),label:part.label,kind:'station'});
}));
function stationDistanceSq(p,h){
 const x=Math.max(0,Math.abs(p.x-h.center.x)-h.half.x),y=Math.max(0,Math.abs(p.y-h.center.y)-h.half.y),z=Math.max(0,Math.abs(p.z-h.center.z)-h.half.z);
 return x*x+y*y+z*z;
}
function terrain(){
 const out=[], rnd=randomFrom(fieldSeed);
 const add=(x,y,z,r,kind,avoidOverlap=false)=>{
  const p=new V(x,y,z);
  if(p.length()+r>ARENA_RADIUS-12 || start.some(s=>s.distanceTo(p)<r+120))return false;
  // Two clear fly-through routes on either side of the denser centre.
  if(Math.abs(Math.abs(x)-465)<r+52&&Math.abs(y)<r+56&&Math.abs(z)<760)return false;
  if(STATION_HULL.some(h=>stationDistanceSq(p,h)<(r+26)**2))return false;
  if(avoidOverlap&&out.some(h=>p.distanceToSquared(h.p)<(r+h.r+7)**2))return false;
  out.push({p,r,kind,angle:rnd()*6.283,spin:.025+rnd()*.045,axis:new V(rnd(),rnd(),rnd()).normalize()});return true;
 };
 // Sample the original outer/ice ring around z=-540; use a mirrored layout to
 // give both flight lanes an equivalent mix of terrain.
 const sampled=makeFlight(fieldSeed).rocks.filter((b,i)=>i%7===0&&Math.abs(b.base.z+540)<780&&Math.abs(b.base.y)<205&&Math.abs(b.base.x)<700&&!b.meteor).slice(0,62);
 for(const b of sampled){
  const x=b.base.x*1.05,y=(b.base.y-36)*.92,z=b.base.z+540;
  const r=Math.max(3,Math.min(20,b.r*2.2));
  add(x,y,z,r,b.ice?'ice':'rock');add(-x,y,-z,r,b.ice?'ice':'rock');
 }
 for(const [x,y,z,r,kind] of [[-120,32,130,53,'rock'],[88,-58,244,40,'ice'],[232,125,40,65,'rock'],[-268,-120,254,51,'ice'],[188,52,397,32,'debris'],[-155,-125,385,26,'debris'],[325,-66,232,23,'debris'],[62,40,490,37,'ice']]){
  add(x,y,z,r,kind);add(-x,y,-z,r,kind);
 }
 // Dense cover in the middle, with a mixture of small chips and legible large rocks.
 const extra=randomFrom(641882);let filled=0;
 for(let i=0;i<180&&filled<46;i++){
  const x=(extra()-.5)*800,y=(extra()-.5)*360,z=(extra()-.5)*640;
  const r=6+extra()**1.38*31;
  if(add(x,y,z,r,i%4===0?'ice':'rock',true))filled++;
 }
 // Sparse outer orbits give the larger map some depth without another wall of rock.
 for(let i=0;i<40;i++){
  const a=extra()*Math.PI*2,d=810+extra()*385,y=(extra()-.5)*420;
  add(Math.cos(a)*d,y,Math.sin(a)*d,10+extra()*27,i%5===0?'ice':'rock',true);
 }
 for(const [x,y,z,r] of [[-260,103,-145,54],[286,-96,202,63],[-700,135,530,59],[667,-140,-482,52]])add(x,y,z,r,'ice',true);
 // Fill the full three-dimensional arena, not a slab along the duel axis.
 // Cube-root radius sampling puts points uniformly in volume.
 const volume=randomFrom(697381);let scattered=0;
 for(let i=0;i<550&&scattered<135;i++){
  const az=volume()*Math.PI*2,cos=volume()*2-1,sin=Math.sqrt(1-cos*cos);
  const d=ARENA_RADIUS*.96*Math.cbrt(volume()), y=d*cos;
  const rr=8+volume()**1.65*39;
  if(add(d*sin*Math.cos(az),y,d*sin*Math.sin(az),rr,i%5===0?'ice':'rock',true))scattered++;
 }
 // Preserve the original arena and exactly double the whole prop count,
 // including the single mine. New rocks come from an independent seed.
 const doubled=2*(out.length+1)-1, scatter=randomFrom(3942718);
 for(let i=0;i<5000&&out.length<doubled;i++){
  const az=scatter()*Math.PI*2,cos=scatter()*2-1,sin=Math.sqrt(1-cos*cos);
  const core=i%4===0;
  const d=ARENA_RADIUS*(core?.64:.975)*Math.cbrt(scatter());
  const r=6+scatter()**1.55*(core?24:38);
  add(d*sin*Math.cos(az),d*cos,d*sin*Math.sin(az),r,i%4===2?'ice':'rock',true);
 }
 if(out.length!==doubled)throw new Error('Duel field could not reach the target density');
 return [...out,DUEL_STATION];
}
export const ROCKS=Object.freeze(terrain());
export const DUEL_COLLIDERS=Object.freeze([...ROCKS.filter(b=>b.kind!=='station'),...STATION_HULL]);
// The arena is static. Keep original collision order for matching contact times.
const CELL=128,movementGrid=new Map(),cell=(v)=>Math.floor(v/CELL);
for(const [i,b] of DUEL_COLLIDERS.entries()){
 const p=b.p,x=(b.half?.x??b.r)+6,y=(b.half?.y??b.r)+6,z=(b.half?.z??b.r)+6;
 for(let a=cell(p.x-x);a<=cell(p.x+x);a++)for(let c=cell(p.y-y);c<=cell(p.y+y);c++)for(let d=cell(p.z-z);d<=cell(p.z+z);d++){
  const key=a+','+c+','+d;
  if(!movementGrid.has(key))movementGrid.set(key,[]);
  movementGrid.get(key).push(i);
 }
}
const EMPTY=Object.freeze([]);
function movementCandidates(p,unit,distance){
 const x=p.x+unit.x*distance,y=p.y+unit.y*distance,z=p.z+unit.z*distance;
 const u=cell(Math.min(x,p.x)),v=cell(Math.min(y,p.y)),w=cell(Math.min(z,p.z));
 const U=cell(Math.max(x,p.x)),V=cell(Math.max(y,p.y)),W=cell(Math.max(z,p.z));
 if(![u,v,w,U,V,W].every(Number.isFinite)||(U-u+1)*(V-v+1)*(W-w+1)>64)return DUEL_COLLIDERS;
 if(u===U&&v===V&&w===W)return movementGrid.get(u+','+v+','+w)?.map(i=>DUEL_COLLIDERS[i])??EMPTY;
 const found=new Set();
 for(let a=u;a<=U;a++)for(let b=v;b<=V;b++)for(let c=w;c<=W;c++)for(const i of movementGrid.get(a+','+b+','+c)??EMPTY)found.add(i);
 return [...found].sort((a,b)=>a-b).map(i=>DUEL_COLLIDERS[i]);
}
export function inputState(x){
 const n=v=>Number.isFinite(v)?clamp(v,-1,1):0;
 return {yaw:n(x?.yaw),pitch:n(x?.pitch),thrust:x?.thrust===true,fire:x?.fire===true};
}
// Legacy clients still send controls without an input sequence. Once a seat
// has negotiated numbered input, ignore older or duplicate packets on either transport.
export function acceptDuelInput(ship,input,now,seq){
 if(seq==null){if(ship.inputSeq>0)return false;}
 else{
  if(!Number.isSafeInteger(seq)||seq<=0||seq<=(ship.inputSeq||0))return false;
  ship.inputSeq=seq;
 }
 ship.input=inputState(input);ship.lastInput=now;
 return true;
}
function ship(i){
 return {p:start[i].clone(),q:new Q().setFromAxisAngle(UP,i===0?0:Math.PI), v:new V(),hp:SHIP_HP,cd:0,impactCd:0,hit:0,reason:'',input:zero,lastInput:0,inputSeq:0,appliedInput:0,inputAge:0};
}
export function newRound(now=0){
 return {ships:[ship(0),ship(1)],elapsed:0,status:'countdown',countdown:3,winner:null,reason:'',shots:[],serial:0,clock:now};
}
export function raySphere(origin,unit,center,r){
 const x=center.x-origin.x,y=center.y-origin.y,z=center.z-origin.z;
 const along=x*unit.x+y*unit.y+z*unit.z,h=r*r-(x*x+y*y+z*z-along*along);
 if(h<0)return Infinity;
 const far=along+Math.sqrt(h);if(far<0)return Infinity;
 return Math.max(0,along-Math.sqrt(h));
}
export function obstacleRay(origin,unit,obstacle,maxDistance=850){
 if(maxDistance<=0)return 0;
 if(!obstacle.half)return raySphere(origin,unit,obstacle.p,obstacle.r);
 if(stationDistanceSq(origin,obstacle)>maxDistance**2)return Infinity;
 if(stationDistanceSq(origin,obstacle)===0)return 0;
 return maxDistance*boxSweep(origin,unit.clone().multiplyScalar(maxDistance),obstacle);
}
function damage(s,n,reason){s.hp=Math.max(0,s.hp-n);s.hit++;s.reason=reason;}
export function endRound(s,winner,reason){
 if(s.status==='ended')return;
 s.status='ended';s.winner=winner;s.reason=reason;
}
export function predictFlight(a,dt,inpt,rocks=DUEL_COLLIDERS){
 a.cd=Math.max(0,a.cd-dt);a.impactCd=Math.max(0,a.impactCd-dt);
 a.q.multiply(new Q().setFromAxisAngle(UP,-inpt.yaw*1.40*dt)).multiply(new Q().setFromAxisAngle(SIDE,inpt.pitch*1.23*dt)).normalize();
 const ahead=FWD.clone().applyQuaternion(a.q);
 if(inpt.thrust)a.v.lerp(ahead.clone().multiplyScalar(SPEED),1-Math.exp(-dt*1.7));
 else a.v.multiplyScalar(Math.exp(-dt*3.65));
 const old=a.p.clone(),delta=a.v.clone().multiplyScalar(dt),distance=delta.length();
 if(distance<.0001)return ahead;
 const unit=delta.multiplyScalar(1/distance);
 let obstacle=null,travel=distance,boxNormal=null;
 for(const b of rocks===DUEL_COLLIDERS?movementCandidates(old,unit,distance):rocks){
  if(b.half){
   if(stationDistanceSq(old,b)>(distance+3)**2)continue;
   const normal=new V(),t=boxSweep(old,unit.clone().multiplyScalar(distance),b,3,normal)*distance;
   if(t<=travel){obstacle=b;travel=t;boxNormal=normal;}
  }else{
   if(old.distanceToSquared(b.p)>(b.r+6+distance)**2)continue;
   const t=raySphere(old,unit,b.p,b.r+3);
   if(t<=travel){obstacle=b;travel=t;boxNormal=null;}
  }
 }
 a.p.addScaledVector(unit,obstacle?Math.max(0,travel-.15):distance);
 if(obstacle){
  const n=boxNormal||a.p.clone().sub(obstacle.p).normalize(), speed=a.v.length();
  if(!n.lengthSq())n.copy(unit).negate();
  if(!boxNormal&&a.p.distanceToSquared(obstacle.p)<(obstacle.r+3.15)**2)a.p.copy(obstacle.p).addScaledVector(n,obstacle.r+3.15);
  if(a.impactCd===0 && speed>9){damage(a,clamp(Math.round(speed*.18),7,20),'obstacle');a.impactCd=.7;}
  a.v.reflect(n).multiplyScalar(.34);
 }
 if(a.p.length()>ARENA_RADIUS-6){
  const n=a.p.clone().normalize();a.p.copy(n).multiplyScalar(ARENA_RADIUS-6);
  a.v.reflect(n).multiplyScalar(.36);
  if(a.impactCd===0){damage(a,10,'boundary');a.impactCd=.8;}
 }
 return ahead;
}
function fire(s,i,d,rocks){
 const a=s.ships[i],b=s.ships[1-i],origin=a.p.clone().addScaledVector(d,8);
 let distance=850;
 const t=raySphere(origin,d,b.p,7.5);
 let hit=t<distance;
 if(hit)distance=t;
 for(const obstacle of rocks){
  const impact=obstacleRay(origin,d,obstacle,distance);
  if(impact<distance){distance=impact;hit=false;}
 }
 if(hit)damage(b,HIT_DAMAGE,'laser');
 a.cd=.48;
 s.shots.push({id:++s.serial,i,from:origin.toArray(),to:origin.addScaledVector(d,distance).toArray(),hit,expiry:s.elapsed+1.2});
}
export function advance(s,dt,rocks=DUEL_COLLIDERS){
 if(s.status==='countdown'){s.countdown=Math.max(0,s.countdown-dt);if(s.countdown<=0)s.status='active';return;}
 if(s.status!=='active')return;
 s.elapsed+=dt;
 const fresh=s.ships.map(a=>s.clock-a.lastInput<=500);
 const inputs=s.ships.map((a,i)=>fresh[i]?a.input:zero);
 const dirs=s.ships.map((a,i)=>predictFlight(a,dt,inputs[i],rocks));
 for(let i=0;i<s.ships.length;i++){
  const a=s.ships[i];
  // A receipt is not an acknowledgement: only mark a sequence after integrating it.
  if(fresh[i]&&a.inputSeq>a.appliedInput){a.appliedInput=a.inputSeq;a.inputAge=0;}
  if(a.appliedInput>0)a.inputAge=Math.min(2000,a.inputAge+dt*1000);
 }
 const canFire=s.ships.map((a,i)=>a.hp>0&&a.cd<=0&&inputs[i].fire);
 for(let i=0;i<2;i++)if(canFire[i])fire(s,i,dirs[i],rocks);
 s.shots=s.shots.filter(x=>x.expiry>=s.elapsed);
 const [a,b]=s.ships;
 if(a.hp===0||b.hp===0||s.elapsed>=ROUND_SECONDS)endRound(s,a.hp===b.hp?-1:a.hp>b.hp?0:1,a.hp===0||b.hp===0?'hull':'time');
}
export function roundSnapshot(s){
 if(!s)return null;
 return {phase:s.status,simMs:s.elapsed*1000,countdown:s.countdown,seconds:Math.max(0,ROUND_SECONDS-s.elapsed),winner:s.winner,reason:s.reason,shots:s.shots,
  ships:s.ships.map(x=>({p:x.p.toArray(),q:x.q.toArray(),hp:x.hp,hit:x.hit,reason:x.reason,speed:x.v.length(),v:x.v.toArray(),inputAck:x.appliedInput||0,inputAge:x.inputAge||0}))};
}
