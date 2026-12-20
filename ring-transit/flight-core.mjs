import {Vector3,Quaternion} from './vendor/three.module.min.js';
export const MAX_HULL=200, BLUE_GATE_GROW_SECONDS=5.2;
// Portal sizes use the bright rim, excluding diffuse halo and scattered sparks.
export const RED_RIFT_PLANE=390, RED_RIFT_RIM=.92, RED_RIFT_UV_SPAN=2.88;
export const RED_RIFT_DIAMETER=2*RED_RIFT_PLANE*RED_RIFT_RIM/RED_RIFT_UV_SPAN, BLUE_GATE_DIAMETER=1.5*RED_RIFT_DIAMETER;
export const MAX_SPEED=48, HULL_RADIUS=.62, ROCK_COUNT=6280, GATE_RADIUS=BLUE_GATE_DIAMETER/2, END=new Vector3(394,174,-3600);
export const START=new Vector3(0,0,130), LIMIT=new Vector3(5000,1810,4800), CENTER=new Vector3(0,0,-2700);
const Y=new Vector3(0,1,0), X=new Vector3(1,0,0), Z=new Vector3(0,0,1);
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
import {randomFrom} from './flight-math.mjs';
import {sweepField} from './rock-shape.mjs';
export {randomFrom};
const rock=(x,y,z,r,ice,seed)=>{const b=new Vector3(x,y,z);return {p:b.clone(),base:b,v:new Vector3(),drift:new Vector3(),r,ice,seed};};
export function makeFlight(seed=80188) {
 const rnd=randomFrom(seed), rocks=[];
 const gauss=()=>((rnd()+rnd()+rnd()+rnd())-2)*1.225;
 for(let i=0;i<ROCK_COUNT;i++){
  let z,x,y,ice,r;
  if(i<640){ // Wide outer ring: a broken slab with large rocks scattered above and below.
   const u=rnd();z=170-775*u;
   x=28+83*u+gauss()*(85+161*u);y=-z*.072+x*.12+gauss()*(26+36*u);
   ice=rnd()>.76;r=.73+12.4*rnd()**3.45;
  }else if(i<640+720){ // A colder, winding filament; empty space on both sides.
   const u=rnd();z=-540-820*u;const a=u*Math.PI*1.86;
   x=135+225*Math.sin(a)+gauss()*(53+60*u);y=33+75*Math.cos(a)+x*.12+gauss()*(21+22*u);
   ice=rnd()>.16;r=.54+10.2*rnd()**3.0;
  }else if(i<640+720+755){ // Two interrupted walls flanking the approach to the vortex.
   const u=rnd(), s=rnd()<.48?-1:1;z=-1480-770*u;
   x=165+233*u+s*(145+75*Math.sin(u*6.0))+gauss()*81;
   y=36+111*u+s*(71+34*Math.cos(u*9))+gauss()*56;
   ice=rnd()>.54;r=.68+14*rnd()**3.5;
  }else if(i>=5620){
   const u=rnd();z=-2180-u*605;
   const lane=(i%2?1:-1),cx=370+74*Math.sin(u*8.5);
   x=cx+lane*(62+62*Math.sin(u*4))+gauss()*118;y=158+lane*49+gauss()*61;
   ice=rnd()>.50;r=1.3+21*rnd()**3.2;
  }else if(i>4430){
   const band=i%6, sign=band%2===0?1:-1;
   z=-390-rnd()*(band<2?3000:4550);
   x=sign*(1000+(band>2?500:0)+rnd()*2350)+gauss()*190;
   y=(band%3-1)*230+gauss()*(200+Math.abs(x)*.046);
   ice=rnd()>.70;r=1.08+34*rnd()**3.7;
  }else{ // Widely scattered rocks are still fixed in space.
   z=600-rnd()*3230;const flank=rnd()<.56;
   x=flank?(rnd()<.5?-1:1)*(380+rnd()*1620):gauss()*680;
   y=flank?gauss()*250-x*.036:gauss()*480;
   ice=rnd()>.59;r=.6+9*rnd()**3.8;
  }
  const p=new Vector3(x,y,z);
  if(p.distanceTo(START)<30||p.distanceTo(END)<54||Math.abs(z-STATION.z)<107&&Math.abs(x-STATION.x)<48&&Math.abs(y-STATION.y)<37||inStation(p,5)||p.distanceTo(RIFT)<43)continue;
  const b=rock(x,y,z,r,ice,i);
  b.drift.set((rnd()-.5)*3.6,(rnd()-.5)*2.48,(rnd()-.5)*1.65);
  rocks.push(b);
 }
 [[-18,5,90,7],[13,-8,74,5],[-37,-13,28,12],[48,30,22,10],[32,14,-35,6.7],
  [-87,48,-390,15],[315,65,-793,13],[-155,-24,-1125,18],[445,-57,-1680,20],[300,251,-1778,15],
  [405,157,-2055,10],[324,121,-2166,19],[389,218,-2135,14],[225,126,-2883,29],[512,113,-2920,31],[537,241,-3054,29],[235,227,-3143,37],[197,72,-3310,32],[562,165,-3295,34],[386,289,-3017,32]].forEach((a,i)=>rocks.push(rock(...a,i%2===0,i+3881)));
 rocks.push(...makeMeteors(seed));addOrbitProps(rocks,seed);
 return {hits:0,hitOrigin:new Vector3(),skim:0,skimSide:0,enemies:makeFoes(),carrier:makeCarrier(),shots:[],effects:[],fxSerial:0,shotSerial:0,enemyShotSerial:0,killSerial:0,kills:0,gateDeniedAt:-100,gateDenySerial:0,rift:0,riftBoost:0,fireFlash:0,jCooldown:0,laserGuard:0,playerExploded:false,lastHit:'rock',p:START.clone(),q:new Quaternion().setFromAxisAngle(Y,.57).multiply(new Quaternion().setFromAxisAngle(X,-.10)),v:new Vector3(),speed:0,pitch:0,yaw:0,bank:0,hull:MAX_HULL,elapsed:0,outside:0,edge:0,hitSerial:0,hitStrength:0,cooldown:0,thrusterLock:0,result:null,rocks};
}
const sep=new Vector3(), move=new Vector3(), old=new Vector3(), n=new Vector3(), fwd=new Vector3(), rot=new Quaternion();
const before=new Vector3(), other=new Vector3(), rel=new Vector3(), incoming=new Vector3(), tangent=new Vector3();
const offsets=[[0,0,.49,.69],[-.73,0,0,.39],[.73,0,0,.39],[0,0,-.72,.43]].map(([x,y,z,r])=>({v:new Vector3(x,y,z),r}));
export function sweptSphere(a,delta,r){
 const c=a.lengthSq()-r*r;if(c<=0)return 0;const aa=delta.lengthSq(),b=a.dot(delta);if(aa<1e-12||b>=0)return Infinity;
 const d=b*b-aa*c;if(d<0)return Infinity;const t=(-b-Math.sqrt(d))/aa;return t<=1?t:Infinity;
}
const candidateNormal=new Vector3(),impactN=new Vector3();
function obstacleTime(b,start,delta,pad=0,normal){
 const t=sweptSphere(start,delta,b.r*(b.object?1:1.1)+pad);
 if(t===Infinity||b.object)return t;
 return sweepField(b,start,delta,pad,normal);
}
export function gateCrossing(a,b,scale=1){
 const z0=a.z-END.z,z1=b.z-END.z;if(z0*z1>0||Math.abs(z0-z1)<1e-9)return false;
 const t=z0/(z0-z1), x=a.x+(b.x-a.x)*t-END.x, y=a.y+(b.y-a.y)*t-END.y;
 return x*x+y*y<Math.max(0,GATE_RADIUS*scale-1.25)**2;
}
export function navReading(s){
 const dst=END.clone().sub(s.p),meters=dst.length();
 const v=dst.applyQuaternion(s.q.clone().invert());
 const yaw=Math.atan2(v.x,-v.z),pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));
 return {yaw,pitch,meters,behind:v.z>0};
}
export function stepFlight(s,dt,input){
 if(s.result)return;
 dt=clamp(dt,0,.045);s.elapsed+=dt;s.cooldown=Math.max(0,s.cooldown-dt);s.thrusterLock=Math.max(0,s.thrusterLock-dt);
 const blend=1-Math.exp(-dt*9);s.pitch+=(input.pitch-s.pitch)*blend;s.yaw+=(input.yaw-s.yaw)*blend;
 const bankGoal=-s.yaw*.12, bankNew=s.bank+(bankGoal-s.bank)*blend;
 s.q.multiply(rot.setFromAxisAngle(Z,-s.bank));
 s.q.multiply(rot.setFromAxisAngle(Y,-s.yaw*dt*1.40)).multiply(rot.setFromAxisAngle(X,s.pitch*dt*1.23));
 s.q.multiply(rot.setFromAxisAngle(Z,bankNew)).normalize();s.bank=bankNew;
 fwd.set(0,0,-1).applyQuaternion(s.q);
 const want=input.thrust && s.thrusterLock<=0;
 s.riftBoost=Math.max(0,s.riftBoost-dt*.27);
 if(want){s.v.lerp(incoming.copy(fwd).multiplyScalar(MAX_SPEED+s.riftBoost*12),1-Math.exp(-dt*1.34));}
 else{s.v.multiplyScalar(Math.exp(-dt*3.65));if(s.v.lengthSq()<.10)s.v.set(0,0,0);}
 applyRift(s,dt,want);
 old.copy(s.p);move.copy(s.v).multiplyScalar(dt);
 for(const b of s.rocks){
  b.fieldTime=s.elapsed;
  b.previous??=b.p.clone();b.previous.copy(b.p);b.p.addScaledVector(b.drift,dt).addScaledVector(b.v,dt);b.v.multiplyScalar(Math.exp(-dt*.12));b.spinAngle=(b.spinAngle||0)+(b.spin||0)*dt;b.spin=(b.spin||0)*Math.exp(-dt*.12);
  if(b.meteor&&Math.abs(b.p.x)>2500){b.p.x=-Math.sign(b.p.x)*2499;b.p.y=b.base.y+(s.elapsed*.17%50)-25;b.p.z=b.base.z;b.previous.copy(b.p);b.v.set(0,0,0);}
 }
 let contact=null,best=Infinity,bestProbe=null;
 s.skim=0;
 for(const b of s.rocks){
  const distance2=b.p.distanceToSquared(old),outer=1.1*b.r;
  if(distance2>(outer+17+move.length()+(b.meteor?13:0))**2)continue;
  if(s.speed>13&&distance2>(outer+1.1)**2){
   const amount=(1-(Math.sqrt(distance2)-outer)/17)*Math.min(s.speed/MAX_SPEED,1);
   if(amount>s.skim){
    s.skim=amount;
    s.skimSide=Math.sign(sep.copy(b.p).sub(old).dot(other.set(1,0,0).applyQuaternion(s.q)));
   }
  }
  if(distance2>(outer+5+move.length()+(b.meteor?13:0))**2)continue;
  for(const h of offsets){
   sep.copy(h.v).applyQuaternion(s.q).add(old).sub(b.previous);
   other.copy(b.p).sub(b.previous);rel.copy(move).sub(other);
   const time=obstacleTime(b,sep,rel,h.r,candidateNormal);
   if(time<best){best=time;contact=b;bestProbe=h;impactN.copy(candidateNormal);}
  }
 }
 if(contact){
  const h=bestProbe, b=contact;
  before.copy(h.v).applyQuaternion(s.q);
  s.p.addScaledVector(move,Math.max(0,best-.003));
  n.copy(s.p).add(before).sub(incoming.copy(b.previous).lerp(b.p,best));
  if(n.lengthSq()<1e-8)n.copy(fwd).negate();else n.normalize();
  // Convex contacts slide along their actual face; a round push-out here
  // would teleport the player through the empty space above a thin shard.
  if(!b.object)n.copy(impactN);
  const penetration=b.object?b.r+h.r+.035-s.p.clone().add(before).distanceTo(b.p):
   .035+Math.max(0,other.subVectors(b.p,b.previous).dot(n)*(1-best));
  if(penetration>0)s.p.addScaledVector(n,penetration);
  incoming.copy(s.v).sub(b.v).sub(b.drift); const approach=Math.max(0,-incoming.dot(n));
  if(approach>.18){
   const rockInv=1/(.65+b.r**2.3*.48),shipInv=1, restitution=b.ice?.21:.10;
   const impulse=(1+restitution)*approach/(shipInv+rockInv);
   s.v.addScaledVector(n,impulse);
   tangent.copy(s.v).addScaledVector(n,-s.v.dot(n));
   s.v.addScaledVector(tangent,-Math.min(.38,approach*.013));
   b.v.addScaledVector(n,-impulse*rockInv);b.spin=(b.spin||0)+impulse*rockInv*.19;
   if(s.cooldown<=0 && approach>2.0){
    s.hitOrigin.copy(b.p);s.hitSerial++;s.lastHit=b.meteor?'meteor':'rock';s.hitStrength=clamp(approach/MAX_SPEED,.16,1);
    s.hull=Math.max(0,s.hull-Math.min(b.meteor?49:44,Math.round(3+approach*(b.ice?.42:.55))));
    s.cooldown=.38;s.thrusterLock=.23+s.hitStrength*.35;
    if(b.meteor){
     const axis=before.crossVectors(fwd,n);
     if(axis.lengthSq()>.001)s.q.premultiply(rot.setFromAxisAngle(axis.normalize(),Math.min(.43,approach*.004))).normalize();
     s.v.multiplyScalar(.38).clampLength(0,26);s.thrusterLock=Math.max(.91,s.thrusterLock);s.riftBoost=0;
    }
   }
  }
 }else s.p.add(move);
 stationImpact(s,old,dt);
 advanceCarrier(s,dt);carrierBlockPlayer(s,old);s.speed=s.v.length();stepCombat(s,dt,input);
 const bx=(s.p.x-CENTER.x)/LIMIT.x,by=(s.p.y-CENTER.y)/LIMIT.y,bz=(s.p.z-CENTER.z)/LIMIT.z;
 s.edge=Math.hypot(bx,by,bz);
 if(s.edge>1)s.outside+=dt;else s.outside=0;
 if(s.hull<=0){markShipLost(s);s.result='crash';}else if(s.outside>=8){markShipLost(s);s.result='lost';}else if(blueGateScale(s)>0&&gateCrossing(old,s.p,blueGateScale(s))){
  if(gateOpen(s))s.result='win';
  else{
   const side=old.z>=END.z?1:-1;
   s.p.z=END.z+side*.16;
   s.v.z=side*Math.min(13,Math.max(3,Math.abs(s.v.z)*.34));
   s.speed=s.v.length();
   s.thrusterLock=Math.max(s.thrusterLock,.63);
   s.gateDeniedAt=s.elapsed;s.gateDenySerial++;
  }
 }
}
export function testRock(x,y,z,r=3,ice=true){return rock(x,y,z,r,ice,0);}

export function regionAt(z,p=null) {
 return (z>210||z<-4440?'Outer Space':z>-640?'Outer Ring · Debris Belt':z>-1270?'Meteor Zone · High-Speed Cross Traffic':z>-1450?'Ring Gap · Gravity Rift':z>-1680?'Mining Station · Abandoned Hangar':z>-2030?'Inner Ring · Five-Craft Blockade':z>-2200?'Inner Ring · Lane Front':z>-2710?'Debris Corridor':z>END.z+150?'Capital Ship Combat Zone':'Blue Vortex Approach');
}

// Fictional arcade flight and combat. All distances use the same scene units.
export const ENEMY_COUNT=5,RADAR_RANGE=680, METEOR_FIRST=-640,METEOR_LAST=-1350;
const SPAWNS=[[290,118,-1540],[549,215,-1655],[178,43,-1728],[468,297,-1840],[357,130,-2010]];
const ROLE=[{speed:46,range:146,turn:1.37,flank:0,wait:1.6},{speed:43,range:151,turn:1.49,flank:1,wait:1.85},{speed:45,range:139,turn:1.36,flank:-1,wait:1.82},{speed:40,range:168,turn:1.50,flank:1,wait:1.96},{speed:41,range:153,turn:1.44,flank:-1,wait:1.88}];
export const foesRemaining=s=>s.enemies.reduce((r,e)=>r+(e.alive?1:0),0);
const focusUp=new Vector3(0,1,0), worldSide=new Vector3(1,0,0);
const origin=new Vector3(), forward0=new Vector3(0,0,-1);
const tmpV=new Vector3(), tmpN=new Vector3(), tmpM=new Vector3(), scan=new Vector3(), clearDelta=new Vector3(), clearSep=new Vector3();
const nextOrientation=new Quaternion(), sidestep=new Vector3();
export function makeFoes(){return SPAWNS.map(([x,y,z],id)=>{
 const home=new Vector3(x,y,z);
 return {id,home,p:home.clone(),previous:home.clone(),v:new Vector3(),q:new Quaternion(),alive:true,nextShot:1.6+id*.58,windup:0,alert:false,steer:new Vector3(),checkAt:0,dodge:0,dodgeWait:0,evade:new Vector3()};
});}

export function makeMeteors(seed){
 const rng=randomFrom(seed^733503),b=[];
 for(let lane=0;lane<6;lane++){
  const sign=lane%2===0?1:-1,speed=151+lane*8.5;
  const z=-655-lane*103.3,midY=35+lane*15;
  for(let group=0;group<5;group++){
   const anchor=-2400+group*990+lane*163;
   for(let j=0;j<14;j++){
    const z0=z+(rng()-.5)*61, x0=anchor+(rng()-.5)*247+(j%4)*13;
    const x=((x0+2500)%5000+5000)%5000-2500;
    const stack=j<10?0:j<12?132:-132;
    const y=midY+stack+(rng()-.5)*(j<10?121:175);
    const a=rock(x,y,z0,1.6+7.5*rng()**2.2,true,7010+b.length);
    a.meteor=true;a.lane=lane;a.drift.set(sign*(speed+(rng()-.5)*1.5),(rng()-.5)*.75,(rng()-.5)*.48);
    b.push(a);
   }
  }
 }
 return b;
}
export function meteorWarning(s){return meteorForecast(s)!==null;}
export function clearShot(from,to,rocks){
 clearDelta.copy(to).sub(from);
 if(stationBlocks(from,clearDelta,.15)<1)return false;
 const len=clearDelta.length()+1;
 for(const b of rocks){
  if(b.p.distanceToSquared(from)>(len+b.r*1.1)**2)continue;
  if(obstacleTime(b,clearSep.copy(from).sub(b.p),clearDelta,.15)<1)return false;
 }
 return true;
}
function bullet(sim,p,dir,enemy,source=null){
 if(sim.shots.length>=96)return;
 const speed=source==='carrier'?232:enemy?234:455;
 sim.shots.push({p:p.clone(),d:dir.clone(),speed,life:source==='carrier'?2.80:enemy?1.52:1.44,enemy,source});
 if(!enemy)sim.shotSerial++;
}
function impactAt(sim,p,kind='spark',v=origin,scale=1){
 sim.effects.push({event:++sim.fxSerial,type:kind,t:0,p:p.clone(),v:v.clone(),scale});
 if(sim.effects.length>52)sim.effects.shift();
}
export function markShipLost(s){
 if(s.playerExploded)return;
 s.playerExploded=true;impactAt(s,s.p,'player',s.v);
}
export function radarCoordinates(s,target){
 const v=target.clone().sub(s.p),meters=v.length();v.applyQuaternion(s.q.clone().invert());
 return {yaw:Math.atan2(v.x,-v.z),pitch:Math.atan2(v.y,Math.hypot(v.x,v.z)),meters,behind:v.z>0};
}
function aimAt(out,from,target,targetVelocity,speed){
 out.copy(target).sub(from);
 const a=targetVelocity.lengthSq()-speed*speed,b2=out.dot(targetVelocity),c=out.lengthSq();
 const delta=b2*b2-a*c;
 const travel=delta>0&&a<-.001?clamp((-b2-Math.sqrt(delta))/a,0,1.32):0;
 return out.copy(target).addScaledVector(targetVelocity,travel);
}
export function stepCombat(s,dt,input){
 for(const e of s.effects)e.t+=dt;
 s.effects=s.effects.filter(e=>e.t<(e.type==='spark'?.52:10));
 s.jCooldown=Math.max(0,s.jCooldown-dt);
 s.fireFlash=Math.max(0,s.fireFlash-dt);
 if(input.fire&&s.jCooldown===0&&s.hull>0){
  tmpV.set(0,0,-1).applyQuaternion(s.q);
  tmpM.set(0,.47,-1.95).applyQuaternion(s.q).add(s.p);
  bullet(s,tmpM,tmpV,false);s.jCooldown=.165;s.fireFlash=.08;
 }
 const squad=allCraft(s).filter(Boolean);
 for(const e of squad){
  e.previous.copy(e.p);if(!e.alive)continue;
  const role=ROLE[e.id]??ROLE[0];
  e.dodge=Math.max(0,e.dodge-dt);e.dodgeWait=Math.max(0,e.dodgeWait-dt);
  const t=s.elapsed,z=s.p.z,d=e.p.distanceTo(s.p);
  const isWing=e.reinforcement||e.escape;
  e.alert=isWing?d<740:d<515&&z<-1380&&z>-2240;
  const leader=s.enemies.find(a=>a.alive&&a.p.distanceToSquared(s.p)<440**2);
  const wing=e!==leader?role.flank:0;
  const lead= Math.min(d/188,.82);
  if(t>=e.checkAt){
   e.checkAt=t+.11+e.id*.009;
   if(e.alert && d>75){
    e.steer.copy(s.p).addScaledVector(s.v,lead).sub(e.p);
    if(wing){
     sidestep.crossVectors(e.steer,focusUp);if(sidestep.lengthSq()<.001)sidestep.copy(worldSide);
     e.steer.addScaledVector(sidestep.normalize(),wing*clamp(d*.34,33,95));
    }
    e.steer.y+=Math.sin(t*1.22+e.id*1.15)*Math.min(26,d*.19)+(e.id===3?34:0);
   }else if(e.alert){
    e.steer.copy(e.p).sub(s.p).normalize().multiplyScalar(70);
    sidestep.crossVectors(e.steer,focusUp);if(sidestep.lengthSq()<.001)sidestep.copy(worldSide);
    e.steer.addScaledVector(sidestep.normalize(),(wing||1)*69);
    e.steer.y+=(e.id%2?-1:1)*35;
   }else{
    const phase=t*.23+2.2*e.id;
    e.steer.copy(e.home).add(tmpM.set(Math.cos(phase)*57,Math.sin(phase*1.4)*27,Math.sin(phase)*54)).sub(e.p);
   }
   const homeDist=e.p.distanceTo(e.home);
   if(homeDist>275)e.steer.addScaledVector(tmpM.copy(e.home).sub(e.p),(homeDist-275)/165);
   if(e.alert&&e.dodgeWait<=0){
    for(const shot of s.shots){
     if(shot.enemy)continue;
     scan.copy(e.p).sub(shot.p);const along=scan.dot(shot.d);
     if(along<62||along>255)continue;
     tmpM.copy(scan).addScaledVector(shot.d,-along);
     if(tmpM.lengthSq()>7.8**2)continue;
     e.evade.crossVectors(shot.d,focusUp);if(e.evade.lengthSq()<.005)e.evade.copy(worldSide);
     e.evade.normalize().multiplyScalar(tmpM.dot(e.evade)>=0?1:-1);e.evade.y+=(e.id%2?-.4:.4);
     e.dodge=.42+e.id*.028;e.dodgeWait=2.15+e.id*.17;break;
    }
   }
   if(e.dodge>0)e.steer.normalize().addScaledVector(e.evade,1.42);
   for(const ally of squad)if(ally!==e&&ally.alive){
    scan.copy(e.p).sub(ally.p);const separation=scan.length();
    if(separation>.01&&separation<32)e.steer.addScaledVector(scan.multiplyScalar(1/separation),(32-separation)*.048);
   }
   if(e.steer.lengthSq()<.01)e.steer.copy(forward0);
   e.steer.normalize();tmpV.copy(e.steer);
   if(stationBlocks(e.p,tmpM.copy(tmpV).multiplyScalar(55),4)<1){
    sidestep.crossVectors(tmpV,focusUp);if(sidestep.lengthSq()<.01)sidestep.copy(worldSide);
    sidestep.normalize();
    const left=stationBlocks(e.p,scan.copy(tmpV).addScaledVector(sidestep,1.1).normalize().multiplyScalar(55),4);
    const right=stationBlocks(e.p,scan.copy(tmpV).addScaledVector(sidestep,-1.1).normalize().multiplyScalar(55),4);
    e.steer.addScaledVector(sidestep,left>=right?1.6:-1.6);e.steer.y+=left<1&&right<1?.92:.14;
   }
   for(const b of s.rocks){
    if(b.p.distanceToSquared(e.p)>(b.r+38)**2)continue;
    scan.copy(b.p).sub(e.p);const ahead=scan.dot(tmpV);
    if(ahead< -b.r-2 || ahead>39)continue;
    const side=tmpM.copy(scan).addScaledVector(tmpV,-ahead), off=side.length(), clearance=b.r+7;
    if(off<clearance){
     if(off<.5){sidestep.set(0,1,0);if(Math.abs(tmpV.y)>.9)sidestep.set(1,0,0);side.crossVectors(tmpV,sidestep);}
     e.steer.addScaledVector(side.normalize(),-(1-off/clearance)*3.7*(1-Math.max(ahead,0)/47));
    }
   }
   e.steer.normalize();
  }
  nextOrientation.setFromUnitVectors(forward0,e.steer.lengthSq()>.01?e.steer:forward0);
  e.q.rotateTowards(nextOrientation,dt*role.turn);
  tmpV.copy(forward0).applyQuaternion(e.q);
  const velocity=e.alert?(isWing?d>114?43:30:d>role.range?role.speed:d<74?38:34):28;
  e.v.lerp(tmpM.copy(tmpV).multiplyScalar(velocity),1-Math.exp(-dt*2.5));
  e.p.addScaledVector(e.v,dt);
  const wall=stationBlocks(e.previous,tmpM.copy(e.p).sub(e.previous),2.4);
  if(wall<Infinity){e.p.lerpVectors(e.previous,e.p,Math.max(0,wall-.012));e.v.multiplyScalar(.20);e.checkAt=0;}
  for(const b of s.rocks){
   const clearance=b.r+2.2;
   if(b.p.distanceToSquared(e.p)>=clearance*clearance)continue;
   tmpN.copy(e.p).sub(b.p);const l=tmpN.length();if(l<.01)tmpN.set(1,0,0);else tmpN.multiplyScalar(1/l);
   e.p.addScaledVector(tmpN,clearance-l+.02);const dot=e.v.dot(tmpN);
   if(dot<0)e.v.addScaledVector(tmpN,-1.17*dot);
   e.steer.addScaledVector(tmpN,1.25).normalize();e.checkAt=t+.055;
  }
  e.nextShot-=dt;
  if(!e.alert||d>330||d<23){e.windup=0;continue;}
  aimAt(tmpN,e.p,s.p,s.v,234);
  tmpM.copy(tmpN).sub(e.p).normalize();
  const aim=tmpV.dot(tmpM);
  if(e.windup>0){
   e.windup-=dt;
   if(e.windup<=0){
    e.windup=0;e.nextShot=role.wait+Math.sin(t+e.id)*.18;
    if(aim>.920&&clearShot(e.p,tmpN,s.rocks)){
     tmpV.copy(tmpM).add(scan.set(Math.sin(t*5.0+e.id)*.014,Math.cos(t*3.7)*.011,0)).normalize();
     bullet(s,tmpM.copy(e.p).addScaledVector(tmpV,2.5),tmpV,true);
     s.enemyShotSerial++;
    }
   }
  }else if(e.nextShot<=0&&e.dodge<=0&&aim>.947&&
   squad.reduce((count,f)=>count+(f.alive&&f.windup>0&&!!(e.reinforcement||e.escape)===!!(f.reinforcement||f.escape)?1:0),0)<2&&clearShot(e.p,tmpN,s.rocks))e.windup=.36+(wing?.055:0);
 }
 // Earliest intersection wins: an asteroid in front blocks the pulse but takes no damage.
 for(let j=s.shots.length-1;j>=0;j--){
  const q=s.shots[j];q.life-=dt;if(q.life<=0){s.shots.splice(j,1);continue;}
  const delta=tmpV.copy(q.d).multiplyScalar(q.speed*dt);
  let time=Infinity,victim=null,blocked=false,boss=false;
  if(q.enemy && s.hull>0){time=sweptSphere(tmpN.copy(q.p).sub(s.p),delta,1.44);if(time!==Infinity)victim=s;}
  if(!q.enemy)for(const e of squad){
   if(!e.alive)continue;
   const t=sweptSphere(tmpN.copy(q.p).sub(e.previous),tmpM.copy(delta).sub(scan.copy(e.p).sub(e.previous)),2.5);
   if(t<time){time=t;victim=e;}
  }
  for(const b of s.rocks){
   if(b.p.distanceToSquared(q.p)>(1.1*b.r+delta.length()+(b.meteor?10:2))**2)continue;
   const t=b.previous&&!b.object?
    obstacleTime(b,tmpN.copy(q.p).sub(b.previous),tmpM.copy(delta).sub(scan.subVectors(b.p,b.previous))):
    obstacleTime(b,tmpN.copy(q.p).sub(b.p),delta);
   if(t<time){time=t;victim=null;blocked=true;}
  }
  if(!q.enemy){const c=carrierRay(q.p,delta,s.carrier,.30);if(c<time){time=c;victim=null;blocked=false;boss=true;}}
  const wall=stationBlocks(q.p,delta,.12);
  if(wall<time){time=wall;victim=null;blocked=true;boss=false;}
  if(!victim&&!blocked&&!boss){q.p.add(delta);continue;}
  q.p.addScaledVector(delta,time);s.shots.splice(j,1);
  if(!q.enemy&&(boss||victim))s.hits++;
  if(boss){damageCarrier(s,q.p);continue;}
  if(blocked){impactAt(s,q.p);continue;}
  if(victim===s){
   impactAt(s,q.p);if(s.laserGuard<=0){s.hull=Math.max(0,s.hull-(q.source==='carrier'?13:17));s.laserGuard=q.source==='carrier'?.41:.23;s.hitOrigin.copy(s.p).addScaledVector(q.d,-10);s.hitSerial++;s.hitStrength=.45;s.lastHit='laser';}
  } else {
   victim.alive=false;if(victim.escape)s.carrier.escapeDown++;else if(!victim.reinforcement)s.kills++;s.killSerial++;impactAt(s,victim.p,'enemy',victim.v);
  }
 }
 s.laserGuard=Math.max(0,s.laserGuard-dt);
}

export const RIFT=new Vector3(77,102,-1354);
export const STATION=new Vector3(312,136,-1570);
// Coordinates form the collision geometry as well as the visible structural hull.
export const MINE=[
 ['port wall',-34,0,0,12,53,192,'plate'],['starboard wall',34,0,2,12,53,177,'plate'],
 ['floor',0,-27,-3,69,8,204,'plate'],['roof A',0,28,55,70,8,76,'plate'],['roof B',0,28,-62,70,8,60,'plate'],
 ['entry lintel',0,25,94,67,9,13,'rib'],['exit lintel',0,25,-100,67,9,14,'rib'],
 ['broken deck',-21,-14,-51,24,4,69,'rib'],['hangar annex',-62,-11,28,43,30,76,'dark'],
 ['ore refinery',60,-10,-47,38,38,92,'dark'],['control loft',42,47,49,28,28,61,'dark'],
 ['service spine',-54,23,-28,17,16,132,'rib'],['port cargo boom',-80,-17,-52,37,11,11,'rib'],
 ['starboard cargo boom',86,0,29,44,9,12,'rib'],['ore chute',-25,-42,-66,32,26,32,'dark'],
 ['dock pier',-105,-12,12,13,28,56,'rib'],
 ['floor brace',0,-40,62,110,13,12,'rib'],['rear brace',0,-42,-84,123,12,14,'rib'],
].map(([label,x,y,z,w,h,d,mat])=>({label,x,y,z,w,h,d,mat,center:new Vector3(x,y,z).add(STATION),half:new Vector3(w/2,h/2,d/2)}));
const stationDelta=new Vector3(),stationNormal=new Vector3(),stationStart=new Vector3(),gravityDir=new Vector3(),gravityForward=new Vector3();
export function boxSweep(start,delta,box,pad=0,normal=null){
 let near=-Infinity,far=Infinity,hitA=null,sign=0;
 for(const a of ['x','y','z']){
  const q=start[a]-box.center[a], limit=box.half[a]+pad,v=delta[a];
  if(Math.abs(v)<1e-8){if(Math.abs(q)>limit)return Infinity;continue;}
  let u=(-limit-q)/v,w=(limit-q)/v;
  if(u>w){const k=u;u=w;w=k;}
  if(u>near){near=u;hitA=a;sign=-Math.sign(v);}
  far=Math.min(far,w);if(far<near)return Infinity;
 }
 if(near>1||far<0)return Infinity;
 // A craft that begins inside a padded face may retreat instead of sticking to it.
 if(near<-.000001)return Infinity;
 if(normal){normal.set(0,0,0);if(hitA)normal[hitA]=sign;}
 return Math.max(0,near);
}
export function inStation(p,pad=0){
 return MINE.some(a=>Math.abs(p.x-a.center.x)<a.half.x+pad&&Math.abs(p.y-a.center.y)<a.half.y+pad&&Math.abs(p.z-a.center.z)<a.half.z+pad);
}
export function stationBlocks(from,delta,pad=0){
 if(Math.abs(from.z-STATION.z)>130+Math.abs(delta.z)||Math.abs(from.x-STATION.x)>150+Math.abs(delta.x)||Math.abs(from.y-STATION.y)>90+Math.abs(delta.y))return Infinity;
 let t=Infinity;for(const b of MINE){const f=boxSweep(from,delta,b,pad);if(f<t)t=f;}
 return t;
}
function stationImpact(s,start,dt){
 stationDelta.copy(s.p).sub(start);const t=stationBlocks(start,stationDelta,1.32);
 if(t===Infinity)return;
 for(const b of MINE)if(boxSweep(start,stationDelta,b,1.32,stationNormal)===t)break;
 s.p.copy(start).addScaledVector(stationDelta,Math.max(0,t-.003)).addScaledVector(stationNormal,.045);
 const impulse=Math.max(0,-s.v.dot(stationNormal));
 if(impulse>.2){s.v.addScaledVector(stationNormal,impulse*1.37);s.v.multiplyScalar(.56);}
 if(impulse>3&&s.cooldown<=0){
  s.hull=Math.max(0,s.hull-Math.min(24,Math.round(3+impulse*.39)));s.hitOrigin.copy(s.p).addScaledVector(stationNormal,-2);s.hitSerial++;s.lastHit='station';
  s.hitStrength=Math.min(.92,impulse/34);s.cooldown=.38;s.thrusterLock=.34;
 }
}
function applyRift(s,dt,want){
 gravityDir.copy(RIFT).sub(s.p);const d=gravityDir.length();
 const strength=clamp(1-d/246,0,1);s.rift=strength;
 if(!strength||d<.01||(!want&&s.v.lengthSq()<36))return;
 gravityDir.multiplyScalar(1/d);
 gravityForward.copy(s.v).normalize();
 const tangent=1-Math.abs(gravityForward.dot(gravityDir));
 s.v.addScaledVector(gravityDir,dt*strength*(13.5+7.5*tangent));
 if(want&&tangent>.60&&d>45&&d<184){
  s.v.addScaledVector(gravityForward,dt*strength*tangent*27);
  s.riftBoost=Math.min(1,s.riftBoost+dt*.70);
 }
 s.v.clampLength(0,62);
}
export function meteorForecast(s){
 if(s.p.z>METEOR_FIRST+125 || s.p.z<METEOR_LAST-10)return null;
 let first=Infinity,lane=-1,side=0;
 for(const b of s.rocks){
  if(!b.meteor||Math.abs(b.p.z-s.p.z)>62+b.r||Math.abs(b.p.y-s.p.y)>38+b.r)continue;
  const x=b.p.x-s.p.x,relative=b.drift.x-s.v.x;
  const eta=-x/relative;
  if(eta>=-.26&&eta<3.35&&Math.abs(s.p.y+s.v.y*Math.max(0,eta)-b.p.y)<41+b.r&&eta<first){first=eta;side=relative>0?-1:1;lane=b.lane;}
 }
 return lane<0?null:{eta:Math.max(0,first),side,lane};
}

export const SHADOW=new Vector3(-286,106,-1035);
export const PATROL_COUNT=3;
export const LANDMARKS=[
 {key:'relay',name:'R-04 Abandoned Comms Relay',p:new Vector3(-646,198,-1040),r:18},
 {key:'wreck',name:'ARGO Broken Freighter',p:new Vector3(655,4,-1175),r:30},
 {key:'depot',name:'D-12 Ice Mining Depot',p:new Vector3(2260,230,-3050),r:22},
 {key:'array',name:'A-09 Outer Ring Sensor Array',p:new Vector3(-2620,-35,-3350),r:22},
 {key:'relay',name:'R-17 Deep Ring Relay',p:new Vector3(3150,-270,-4650),r:18},
 {key:'wreck',name:'MIR-2 Old Tug Wreck',p:new Vector3(-1700,222,-4800),r:30},
 {key:'depot',name:'D-15 Frontier Depot',p:new Vector3(460,575,-5060),r:22}
];
export function shadowAt(p){
 const x=(p.x-SHADOW.x)/803,y=(p.y-SHADOW.y)/610,z=(p.z-SHADOW.z)/515;
 const r=Math.hypot(x,y,z),a=clamp((1.08-r)/.47,0,1);
 return a*a*(3-2*a);
}
function addOrbitProps(rocks,seed){
 const r=randomFrom(seed^157311);
 LANDMARKS.forEach((land,i)=>{
  const p=land.p,b=rock(p.x,p.y,p.z,land.r,false,11000+i);
  b.object=land.key;b.name=land.name;b.landmark=true;rocks.push(b);
  for(let j=0;j<10;j++){
   const q=rock(p.x+(r()-.5)*240,p.y+(r()-.5)*145,p.z+(r()-.5)*200,1.2+r()*3.7,false,11040+i*11+j);
   if(q.p.distanceToSquared(p)<(b.r+8)**2)continue;
   q.object=j%3===0?'panel':j%3===1?'crate':'shard';
   q.drift.set((r()-.5)*2.2,(r()-.5)*1.8,(r()-.5)*1.9);
   q.spin=r()*.24-.12;rocks.push(q);
  }
 });
}

export const BOSS_HP=6336,BOSS_DAMAGE=24,REINFORCEMENT_SECONDS=15;
export const PORTAL=new Vector3(376,167,-3280),BELT_EXIT=new Vector3(376,167,-2660),BELT_ENTRY=new Vector3(360,172,-2210);
export const TURRETS=[[-51,23,67],[51,23,66],[-30,33,-18],[30,33,-18],[-70,13,15],[70,13,15]];
export const CARRIER_HULL=[[0,1,48,47,14,56],[0,-4,-35,66,17,52],[-64,0,-12,24,12,61],[64,0,-12,24,12,61],[0,22,-38,30,16,32],[-30,0,-90,26,12,29],[30,0,-90,26,12,29]];
const bossRay=new Vector3(),bossHitTmp=new Vector3(),bossCollN=new Vector3(),bossPlace=new Vector3();
const bossSections=CARRIER_HULL.map(([x,y,z,a,b,c])=>({local:new Vector3(x,y,z),center:new Vector3(),half:new Vector3(a,b,c)}));
export function makeCarrier(){
 return {phase:'dormant',age:0,hp:BOSS_HP,hitSerial:0,turrets:TURRETS.map((_,i)=>({next:.95+i*.27,flash:0})),p:PORTAL.clone().add(new Vector3(0,0,-125)),nextSpawn:15,wings:Array(3).fill(null),escape:Array(3).fill(null),launched:0,escapeDown:0,blastSerial:0,spawnSerial:0,nextBlast:0,birth:0,blueBornAt:null};
}
export function blueGateScale(s){
 const b=s.carrier;
 if(!b||!['breaking','pursuit','open'].includes(b.phase))return 0;
 const k=b.blueBornAt===null?(b.phase==='open'?1:0):clamp((s.elapsed-b.blueBornAt)/BLUE_GATE_GROW_SECONDS,0,1);
 return .065+.935*k*k*(3-2*k);
}
export function gateOpen(s){return foesRemaining(s)===0&&s.carrier?.phase==='open';}
export function objectivePoint(s){
 const b=s.carrier;
 if(b?.phase==='dormant'){
  const alive=s.enemies.filter(e=>e.alive);
  return alive.reduce((closest,e)=>!closest||s.p.distanceToSquared(e.p)<s.p.distanceToSquared(closest)?e.p:closest,null)??BELT_ENTRY;
 }
 if(!b||b.phase==='open')return END;
 if(b.phase==='belt')return s.p.z>-2190?BELT_ENTRY:BELT_EXIT;
 if(b.phase==='emerging')return PORTAL;
 if(b.phase==='combat'||b.phase==='breaking')return b.p;
 return b.escape.find(e=>e?.alive)?.p??END;
}
function carrierFighter(b,slot,escape){
 const spread=escape?(slot-1)*44:(b.launched%3-1)*5;
 const p=b.p.clone().add(new Vector3(spread,escape?23:5,escape?71:126));
 const id=ENEMY_COUNT+(escape?3:0)+slot;
 const q=new Quaternion().setFromAxisAngle(focusUp,Math.PI+(slot-1)*.21);
 return {id,reinforcement:!escape,escape,home:p.clone(),p,previous:p.clone(),v:new Vector3(0,escape?8:0,escape?40:51),q,alive:true,nextShot:2+slot*.27,windup:0,alert:false,steer:new Vector3(0,0,1),checkAt:0,dodge:0,dodgeWait:0,evade:new Vector3()};
}
export const carrierCraft=s=>s.carrier.wings.concat(s.carrier.escape);
export const allCraft=s=>s.enemies.concat(carrierCraft(s));
function carrierRay(start,delta,b,pad=0,normal=null){
 if(b.phase!=='combat')return Infinity;
 if(Math.abs(start.z-b.p.z)>125+Math.abs(delta.z)||Math.abs(start.x-b.p.x)>103+Math.abs(delta.x)||Math.abs(start.y-b.p.y)>48+Math.abs(delta.y))return Infinity;
 let hit=Infinity,which=null;
 for(const box of bossSections){box.center.copy(b.p).add(box.local);const u=boxSweep(start,delta,box,pad);if(u<hit){hit=u;which=box;}}
 if(which&&normal)boxSweep(start,delta,which,pad,normal);
 return hit;
}
function carrierBlockPlayer(s,old){
 bossRay.copy(s.p).sub(old);
 const t=carrierRay(old,bossRay,s.carrier,1.3,bossCollN);if(t===Infinity)return;
 s.p.copy(old).addScaledVector(bossRay,Math.max(0,t-.004)).addScaledVector(bossCollN,.08);
 const v=-s.v.dot(bossCollN);
 if(v>.05)s.v.addScaledVector(bossCollN,v*1.5).multiplyScalar(.56);
 if(v>3&&s.cooldown<=0){s.hull=Math.max(0,s.hull-Math.min(32,Math.round(6+v*.49)));s.hitOrigin.copy(s.p).addScaledVector(bossCollN,-2);s.hitSerial++;s.hitStrength=.68;s.lastHit='carrier';s.cooldown=.44;s.thrusterLock=.48;}
}
function damageCarrier(s,at){
 const b=s.carrier;if(b.phase!=='combat')return;
 b.hp=Math.max(0,b.hp-BOSS_DAMAGE);b.hitSerial++;b.impactAt=s.elapsed;impactAt(s,at,'spark');
 if(!b.hp){b.phase='breaking';b.blueBornAt=s.elapsed;b.age=0;b.nextBlast=0;b.blastSerial++;impactAt(s,bossPlace.copy(b.p).add(new Vector3(0,7,108)),'capitalBurst',new Vector3(0,.3,6),2.05);}
}
export function advanceCarrier(s,dt){
 const b=s.carrier;
 if(b.phase==='dormant'&&foesRemaining(s)===0){b.phase='belt';b.age=0;}
 if(b.phase==='belt'&&s.p.z<-2640&&s.p.z>-3210&&Math.abs(s.p.x-BELT_EXIT.x)<885&&Math.abs(s.p.y-BELT_EXIT.y)<515){b.phase='emerging';b.age=0;b.birth=s.elapsed;}
 b.age+=dt;
 if(b.phase==='emerging'){
  const t=clamp((b.age-1.12)/6.85,0,1),f=t*t*(3-2*t);
  b.p.copy(PORTAL).add(new Vector3(0,0,-125+266*f));
  if(b.age>=8.7){b.phase='combat';b.age=0;}
 }else if(b.phase==='combat'){
  const sec=b.age;b.p.set(PORTAL.x+74*Math.sin(sec*.064),PORTAL.y+11*Math.sin(sec*.107),PORTAL.z+141+Math.min(sec*2.65,116));
  for(const [i,t] of b.turrets.entries()){
   t.next-=dt;t.flash=Math.max(0,t.flash-dt);const gun=TURRETS[i],muzzle=bossPlace.set(gun[0],gun[1],gun[2]+7).add(b.p);
   if(t.next>0||muzzle.distanceToSquared(s.p)>630**2)continue;
   aimAt(bossHitTmp,muzzle,s.p,s.v,232);
   if(clearShot(muzzle,bossHitTmp,s.rocks)){bossRay.copy(bossHitTmp).sub(muzzle).normalize().add(bossHitTmp.set(Math.sin(sec*4.2+i*4.7)*.023,Math.cos(sec*3.1+i*2.63)*.019,0)).normalize();bullet(s,muzzle,bossRay,true,'carrier');s.enemyShotSerial++;t.flash=.19;}
   t.next=1.64+i*.14+.24*Math.sin(sec*.9+i);
  }
  if(sec>=b.nextSpawn){const slot=b.wings.findIndex(e=>!e||!e.alive);if(slot>=0){
   b.wings[slot]=carrierFighter(b,slot,false);b.launched++;b.spawnSerial++;b.nextSpawn=sec+REINFORCEMENT_SECONDS;
   impactAt(s,b.wings[slot].p,'launch',new Vector3(0,0,10),.70);
  }}
 }else if(b.phase==='breaking'){
  if(b.age>.32+b.nextBlast*.28&&b.nextBlast<8){
   const i=b.nextBlast++;b.blastSerial++;
   bossPlace.set(Math.sin(i*5.3)*65,Math.cos(i*2.8)*18,(i<4?112:14)+Math.sin(i*2.97)*34).add(b.p);
   impactAt(s,bossPlace,'capitalBurst',new Vector3(Math.sin(i)*2,1,2),.56+i*.074);
  }
  if(b.age>=2.56){b.escape=b.escape.map((_,i)=>carrierFighter(b,i,true));b.phase='pursuit';b.age=0;b.spawnSerial++;
   for(const x of b.escape)impactAt(s,x.p,'launch',new Vector3(0,4,8),.92);
  }
 }else if(b.phase==='pursuit'&&b.escape.every(e=>e&&!e.alive)){b.phase='open';b.age=0;}
}
