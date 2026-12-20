import {objectivePoint,radarCoordinates,ENEMY_COUNT,BOSS_HP,MAX_HULL} from './flight-core.mjs';

export function route(s){
 const stage=s.carrier.phase;
 const target=objectivePoint(s),pos=radarCoordinates(s,target);
 const title=({dormant:'First Squadron',belt:'Debris Beacon',emerging:'Red Warp Gate',combat:'Styx-Class Capital Ship',
  breaking:'Capital Ship Wreckage',pursuit:'Escaping Craft',open:'Blue Vortex'})[stage];
 return {...pos,title,stage,target};
}
export function damageStage(hp){
 return hp<=0?4:hp<=BOSS_HP*.25?3:hp<=BOSS_HP*.5?2:hp<=BOSS_HP*.75?1:0;
}
export function report(s){
 const win=s.result==='win',kills=s.killSerial,shots=s.shotSerial;
 const accuracy=shots?Math.min(100,Math.round(100*s.hits/shots)):0;
 // The time bonus is deliberately small. Flying through the station costs no life.
 const score=win?Math.round(40+(s.hull/MAX_HULL)*29+accuracy*.21+10*Math.min(1,200/Math.max(1,s.elapsed))):0;
 const grade=win?(score>=88?'S':score>=76?'A':score>=62?'B':'C'):'—';
 const extra=Math.max(0,kills-s.kills-s.carrier.escapeDown);
 return {kills,shots,accuracy,grade,extra,
  detail:'First wave '+s.kills+' / '+ENEMY_COUNT+'  Reinforcements '+extra+'  Escaping '+s.carrier.escapeDown+' / 3',
  capital:s.carrier.hp===0?'Capital ship destroyed':s.carrier.phase==='combat'?'Capital ship at '+Math.ceil(s.carrier.hp/BOSS_HP*100)+'%':'Capital ship intact'};
}

export function makeInstruments(document){
 const $=id=>document.getElementById(id);
 const marker=$('guide'),arc=$('arc'),ticks=$('confirm');
 let previous=null,shotsHit=0,received=0;
 function update(s,nav,reduced){
  if(previous!==s){previous=s;shotsHit=received=0;arc.hidden=ticks.hidden=true;}
  const {yaw,pitch,meters,stage,behind}=nav;
  const contact=stage==='dormant'||stage==='pursuit';
  const locked=stage==='combat'||stage==='emerging'||stage==='breaking';
  const straight=!behind&&Math.abs(yaw)<.075&&Math.abs(pitch)<.065;
  marker.hidden=locked||straight||(contact&&meters<415&&!behind&&Math.abs(yaw)<.57&&Math.abs(pitch)<.4);
  if(!marker.hidden){
   const x=yaw/.75,y=-pitch/.52,n=Math.max(1,Math.hypot(x,y));
   marker.style.left=(50+31*x/n)+'%';marker.style.top=(50+22*y/n)+'%';
   marker.style.setProperty('--angle',Math.atan2(y,x)+'rad');
   marker.dataset.stage=stage;
   marker.querySelector('small').textContent=behind?'Rear':stage==='dormant'&&meters>680?'Squadron':nav.title;
  }
  if(s.hits!==shotsHit){
   shotsHit=s.hits;ticks.hidden=false;
   ticks.dataset.mode=s.carrier.phase==='combat'?'armor':'fighter';
   ticks.getAnimations().forEach(a=>a.cancel());
   ticks.animate([{opacity:1,transform:'scale('+(reduced?1:1.38)+')'},{opacity:1,transform:'scale(.88)',offset:.38},{opacity:0,transform:'scale(.94)'}],{duration:180,fill:'forwards'});
  }
  if(s.hitSerial!==received){
   received=s.hitSerial;
   const a=s.hitOrigin.clone().sub(s.p).applyQuaternion(s.q.clone().invert());
   // In the rear hemisphere, place the arc toward the lower edge.
   arc.style.setProperty('--dir',Math.atan2(a.x,a.y-a.z*.68)+'rad');
   arc.hidden=false;arc.getAnimations().forEach(a=>a.cancel());
   arc.animate([{opacity:1},{opacity:.8,offset:.34},{opacity:0}],{duration:690,fill:'forwards'});
  }
 }
 return {update};
}
