import {route,damageStage,makeInstruments,report} from './mission.mjs?v=en2';
import {createMissionAudio} from './mission-audio.mjs';
import {createVictorySequence} from './mission-victory.mjs?v=en2';
import {makeFlight,stepFlight,navReading,MAX_SPEED,regionAt,radarCoordinates,RADAR_RANGE,meteorForecast,ENEMY_COUNT,foesRemaining,STATION,LANDMARKS,END,allCraft,gateOpen,objectivePoint,BOSS_HP,MAX_HULL,blueGateScale} from './flight-core.mjs?v=en2';
import {createVisual,surfaceType} from './flight-visual.mjs';
import {createFlightRanking} from './flight-ranking.mjs?v=en2';
const flightRanking=createFlightRanking();
const $=id=>document.getElementById(id), root=$('flight'), keys=new Set();
const indicators=makeInstruments(document);
const victory=createVictorySequence({root,skipButton:$('skip')});
const controls={pitch:0,yaw:0,thrust:false,fire:false}, stick=$('steer'), tip=$('stick'), accel=$('accelerate'), fire=$('fire');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let nextSight=0;
let sim=makeFlight(), state='ready', visual, then=performance.now(), ambient=0, accumulator=0, prevHit=0, msgUntil=0, fx=true;
let firePointer,deathAge=0,prevKill=0,prevShot=0,prevGateDeny=0,prevBossHit=0,lastBossHit=-100,prevPhase='dormant';
let steerPointer, acceleratePointer, touchPitch=0,touchYaw=0;
const signed=(a,left,right)=>a<-.085?left:a>.085?right:'';
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
const mmss=secs=>[Math.floor(secs/60),Math.floor(secs)%60].map(n=>String(n).padStart(2,'0')).join(':');
// All voices are synthesized locally. One dynamics bus keeps rapid-fire transients
// below the level of the main rupture. The master also silences live tails.
let ac,master,bus,noise,drives,air,airGain,airTone,soundRun,missionAudio;
const passes=new WeakSet(), offsetPass=new WeakMap();
function setupAudio(){
 if(ac){ac.resume().catch(()=>{});return;}
 if(!window.AudioContext)return;
 ac=new AudioContext();
 master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
 const lim=ac.createDynamicsCompressor();
 lim.threshold.value=-15;lim.knee.value=10;lim.ratio.value=9;lim.attack.value=.002;lim.release.value=.21;
 bus=ac.createGain();bus.connect(lim).connect(master);
 noise=ac.createBuffer(1,Math.round(ac.sampleRate*3),ac.sampleRate);
 const pcm=noise.getChannelData(0);
 let n=91871;
 for(let i=0;i<pcm.length;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;pcm[i]=n/2147483648-1;}
 drives=['sine','triangle','sine'].map(type=>{
  const src=ac.createOscillator(),gain=ac.createGain();src.type=type;gain.gain.value=0;
  src.connect(gain).connect(bus);src.start();return {src,gain};
 });
 air=ac.createBufferSource();air.buffer=noise;air.loop=true;
 airTone=ac.createBiquadFilter();airTone.type='bandpass';airTone.Q.value=.7;
 airGain=ac.createGain();airGain.gain.value=0;
 air.connect(airTone).connect(airGain).connect(bus);air.start();
 missionAudio=createMissionAudio(ac,bus);
}
function audioFrame(){
 if(!ac)return;
 const t=ac.currentTime,k=sim.speed/MAX_SPEED,active=state==='flight';
 const endTail=(state==='result'||state==='victory')&&sim.result==='win';
 master.gain.setTargetAtTime(fx&&(active||endTail)?.82:0,t,.012);
 missionAudio?.update({flight:sim,active,enabled:fx,victory:endTail});
 const rev=controls.thrust&&active?.012:0;
 drives.forEach(({src,gain},i)=>{
  const pitch=[37+k*28,79+k*46,142+k*140][i];
  src.frequency.setTargetAtTime(pitch,t,.14);
  gain.gain.setTargetAtTime(active?[.023+.063*k,.009+rev+.018*k,.003+.009*k][i]:0,t,.095);
 });
 airGain.gain.setTargetAtTime(active?.023+k*.11+rev:0,t,.13);
 airTone.frequency.setTargetAtTime(135+k*680,t,.12);
}
// A pitched oscillator or a filtered slice of the same noise bed.
let sampleCursor=0;
function voice(type,from,to,duration,level,pan=0,delay=0,attack=.004){
 if(!ac||!fx||level<.0002)return;
 const t=ac.currentTime+delay,g=ac.createGain(),panner=ac.createStereoPanner();
 panner.pan.value=clamp(pan,-1,1);
 const filtered=type.endsWith('pass'),src=filtered?ac.createBufferSource():ac.createOscillator();
 const out=filtered?ac.createBiquadFilter():src;
 out.type=type;
 if(filtered){src.buffer=noise;src.loop=true;src.connect(out);out.Q.value=type==='bandpass'?1.5:.71;}
 out.frequency.setValueAtTime(from,t);out.frequency.exponentialRampToValueAtTime(to,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+attack);
 g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 out.connect(g).connect(panner).connect(bus);
 if(filtered)src.start(t,(sampleCursor++*.337)%2.8);else src.start(t);
 src.stop(t+duration+.008);
}
function pulseAudio(){
 voice('sine',1040,128,.143,.071);
 voice('triangle',376,81,.105,.045);
 voice('bandpass',4900,980,.068,.077,0,0,.001);
}
function collisionAudio(power){
 voice('lowpass',1290,92,.52,.26*power);
 voice('triangle',160,40,.39,.14*power);
 voice('bandpass',3300,410,.21,.11*power,-.35,.03);
}
function warpAudio(outbound=false){
 const a=outbound?1.8:1;
 voice('sine',32*a,122*a,1.63,.16,0,0,.76);
 voice('bandpass',126*a,1620*a,1.9,.33,-.25,0,.83);
 voice('triangle',69*a,197*a,1.27,.056,.38,0,.63);
 voice('lowpass',1270,90,1.7,.36,.2,.74,.062);
 voice('sine',100,31,1.5,.19,0,.81,.024);
}
function detonation(index,power){
 const main=index===0,level=power*[1,.51,.39,.3][index],pan=[0,-.49,.56,-.24][index];
 voice('sine',main?107:76,29,main?2.18:1.38,.49*level,pan,0,.012);
 voice('triangle',147,39,1.06,.22*level,pan);
 voice('lowpass',main?3240:638,89,main?2.62:1.34,.97*level,pan);
 voice('bandpass',main?2690:740,169,.91,.32*level,pan,.065);
 for(let j=0;j<5;j++){
  const side=Math.sin(j*17+index),hz=1660+side*870;
  voice('bandpass',hz*2,hz,.16,.19*level,side,.12+j*.103);
  voice('sine',hz,hz*.93,.21,.036*level,side,.13+j*.103);
 }
}
function soundEvents(){
 const b=sim.carrier,strength=clamp(1-b.p.distanceTo(sim.p)/1150,.19,1);
 if(soundRun?.flight!==sim)soundRun={flight:sim,last:0,blast:0,pass:-1,impact:-1};
 const run=soundRun;
 if(b.phase!==prevPhase){
  prevPhase=b.phase;
  if(b.phase==='emerging')warpAudio();
  if(b.phase==='open')warpAudio(true);
  if(b.phase==='breaking'){
   voice('bandpass',2870,267,.51,.39*strength,-.35);
   voice('triangle',330,57,.38,.12*strength,.4);
   voice('lowpass',96,896,.40,.46*strength,0,0,.31);
  }
 }
 if(b.phase==='breaking'&&b.age>=[.36,.87,1.43,2.11][run.blast]){
  const i=run.blast++;
  detonation(i,strength);visual.hit((i===0?1.26:.32)*strength);
 }
 for(const e of sim.effects){
  if(e.event<=run.last)continue;
  run.last=e.event;
  if(e.type==='launch'){
   voice('bandpass',1800,162,.65,.21*strength,clamp((e.p.x-b.p.x)/50,-.9,.9),0,.052);
   voice('triangle',314,65,.63,.069*strength);
  }
  if(e.type!=='spark'||sim.elapsed-run.impact<.067)continue;
  const kind=surfaceType(e,sim);
  if(kind==='player')continue;
  run.impact=sim.elapsed;
  const v=clamp(1-e.p.distanceTo(sim.p)/670,.1,1);
  const pan=clamp(e.p.clone().sub(sim.p).applyQuaternion(sim.q.clone().invert()).x/110,-.85,.85);
  missionAudio?.hit({kind,strength:v,pan});
  if(kind==='armor'){
   voice('bandpass',3560,590,.16,.22*v);
   voice('sine',1099,789,.23,.026*v,pan);
   voice('triangle',258,68,.23,.115*v);
  }else{
   voice('lowpass',1700,135,.27,.21*v);
   voice('bandpass',5650,2660,.17,.094*v,-.26,.029);
  }
 }
 // Follow the closest point of each passing bolt, even between display frames.
 for(const q of sim.shots){
  if(!q.enemy||passes.has(q))continue;
  const rel=q.p.clone().sub(sim.p),along=rel.dot(q.d),previous=offsetPass.get(q);
  offsetPass.set(q,along);
  if(along<0||previous>0||along>q.speed*.13)continue;
  passes.add(q);
  const miss=rel.addScaledVector(q.d,-along);
  if(miss.lengthSq()>95||sim.elapsed-run.pass<.14)continue;
  run.pass=sim.elapsed;
  const side=miss.applyQuaternion(sim.q.clone().invert()).x<0?-.78:.78;
  voice('bandpass',4150,365,.34,.16,side,0,.026);
  voice('sine',730,110,.21,.034,side);
 }
}
function clearInput(){
 keys.clear();touchPitch=0;touchYaw=0;steerPointer=undefined;acceleratePointer=undefined;firePointer=undefined;
 tip.style.transform='';accel.dataset.active='false';fire.dataset.active='false';
}
function setState(name){
 const prevState=state;state=name;root.dataset.state=name;
 if(name==='paused'&&prevState==='flight')flightRanking.pause();else if(name==='flight'&&prevState==='paused')flightRanking.resume();
 $('brief').hidden=name!=='ready';$('paused').hidden=name!=='paused';$('result').hidden=name!=='result';
 $('hud').hidden=name==='ready'||name==='result'||name==='victory';$('pause').hidden=name!=='flight';
 if(name!=='flight')clearInput();
 audioFrame();
}
function begin(){
 flightRanking.start();victory.cancel();if(fx)setupAudio();missionAudio?.reset();clearInput();sim=makeFlight();prevBossHit=0;lastBossHit=-100;prevPhase='dormant';prevHit=0;prevKill=0;prevShot=0;prevGateDeny=0;deathAge=0;msgUntil=0;accumulator=0;setState('flight');updateHUD();
}
function togglePause(){
 if(state==='flight'){setState('paused');$('resume').focus({preventScroll:true});}
 else if(state==='paused'){clearInput();setState('flight');$('resume').blur();}
}
function getSigned(plus,minus){return (plus.some(k=>keys.has(k))?1:0)-(minus.some(k=>keys.has(k))?1:0);}
const gameKeys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyJ','Escape','KeyP']);
window.addEventListener('keydown',e=>{
 if(!gameKeys.has(e.code)||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat){e.preventDefault();togglePause();}return;}
 if(state!=='flight')return;
 e.preventDefault();keys.add(e.code);
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(state==='flight'&&gameKeys.has(e.code))e.preventDefault();});
window.addEventListener('blur',()=>{clearInput();if(state==='flight')setState('paused');});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='flight')setState('paused');});
function axisFromPointer(e){
 const r=stick.getBoundingClientRect(), x=(e.clientX-r.left-r.width/2)/31,y=(e.clientY-r.top-r.height/2)/31, k=Math.max(1,Math.hypot(x,y));
 touchYaw=x/k;touchPitch=-y/k;tip.style.transform='translate('+touchYaw*26+'px,'+-touchPitch*26+'px)';
}
stick.addEventListener('pointerdown',e=>{if(state!=='flight'||steerPointer!==undefined)return;e.preventDefault();steerPointer=e.pointerId;stick.setPointerCapture(e.pointerId);axisFromPointer(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===steerPointer)axisFromPointer(e);});
for(const ev of ['pointerup','pointercancel','lostpointercapture']){
 stick.addEventListener(ev,e=>{if(e.pointerId!==steerPointer)return;steerPointer=undefined;touchYaw=touchPitch=0;tip.style.transform='';});
 accel.addEventListener(ev,e=>{if(e.pointerId!==acceleratePointer)return;acceleratePointer=undefined;accel.dataset.active='false';});
}
accel.addEventListener('pointerdown',e=>{if(state!=='flight'||acceleratePointer!==undefined)return;e.preventDefault();acceleratePointer=e.pointerId;accel.setPointerCapture(e.pointerId);accel.dataset.active='true';});
fire.addEventListener('pointerdown',e=>{if(state!=='flight'||firePointer!==undefined)return;e.preventDefault();firePointer=e.pointerId;fire.setPointerCapture(e.pointerId);fire.dataset.active='true';});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])fire.addEventListener(ev,e=>{if(e.pointerId!==firePointer)return;firePointer=undefined;fire.dataset.active='false';});

 $('sound').addEventListener('click',()=>{fx=!fx;if(fx)setupAudio();$('sound').setAttribute('aria-pressed',String(fx));$('sound').textContent=fx?'Sound On':'Sound Off';$('sound').blur();audioFrame();});
$('start').addEventListener('click',begin);$('retry').addEventListener('click',begin);$('restart').addEventListener('click',begin);
 $('pause').addEventListener('click',togglePause);$('resume').addEventListener('click',togglePause);
const speed=$('speed'), drive=$('drive'), speedArc=$('speed-arc'), hudHull=$('hull'), hullBar=$('hullbar'), radar=$('radar-dot'), bearing=$('bearing'), dist=$('distance'), flTime=$('flight-time');
const dots=Array.from({length:ENEMY_COUNT+6},(_,i)=>$('enemy-dot-'+i)), threat=$('threat-note'),killCount=$('kill-count'),gateStatus=$('gate-status');
const sights=Array.from({length:ENEMY_COUNT+6},()=>{
 const x=document.createElement('span');x.className='sight';x.hidden=true;
 x.append(document.createElement('i'),document.createElement('small'));
 $('sight-layer').append(x);return x;
 });
 function paintSights(){
  const vector=state==='flight'?visual.projectContacts(sim):[];
  for(const [i,x] of sights.entries()){
   const v=vector[i];x.hidden=!v;if(!v)continue;
   x.dataset.kind=v.kind;
    x.style.left=v.x+'%';x.style.top=v.y+'%';x.dataset.hot=String(v.aim);
   x.lastChild.textContent=(v.kind==='escape'?'Escape ':v.kind==='wing'?'Reinforce ':'')+Math.round(v.distance)+' m';
  }
 }
 const warn=$('warning'),warnTitle=$('warning-title'),warnCopy=$('warning-copy'), hitNote=$('hit-note');
function updateHUD(){
 speed.textContent=Math.round(sim.speed);
 speedArc.style.strokeDasharray=(100*clamp(sim.speed/(sim.riftBoost>.05?62:MAX_SPEED),0,1)).toFixed(1)+' 100';
 drive.textContent=sim.thrusterLock>0?'Protected':controls.thrust?(sim.riftBoost>.34?'Rift Boost':'Thrust'):sim.speed>.4?'Braking':'Idle';
 const hullPct=100*sim.hull/MAX_HULL;
 hudHull.firstChild.nodeValue=String(Math.ceil(hullPct));hullBar.style.width=hullPct+'%';hullBar.style.background=hullPct<29?'#fa756e':hullPct<60?'#efbd74':'#6ae1d0';
 const nav=route(sim),{yaw,pitch,meters,behind}=nav;
 indicators.update(sim,nav,reduced.matches);
 let rx=yaw/(Math.PI/2),ry=-pitch/(Math.PI/2);
 const k=Math.max(1,Math.hypot(rx,ry));rx=rx/k*40;ry=ry/k*40;
 radar.style.left=(50+rx)+'%';radar.style.top=(50+ry)+'%';radar.classList.toggle('back',behind);radar.classList.toggle('waypoint',sim.carrier.phase!=='open');
 let contactCount=0, wingRadar=0, aiming=false;const roster=allCraft(sim);const occupied=[[50+rx,50+ry]];
 for(const [i,dot] of dots.entries()){
  const enemy=roster[i];if(!enemy?.alive){dot.hidden=true;continue;}
  const n=radarCoordinates(sim,enemy.p);
  dot.hidden=n.meters>RADAR_RANGE;if(dot.hidden)continue;
  if(enemy.reinforcement||enemy.escape)wingRadar++;else contactCount++;aiming||=enemy.windup>0;
  const rx=n.yaw/(Math.PI/2),ry=-n.pitch/(Math.PI/2), f=(.80+.20*n.meters/RADAR_RANGE)*42/Math.max(1,Math.hypot(rx,ry));
  let x=50+rx*f,y=50+ry*f;
  for(let tryN=0;tryN<10 && occupied.some(pos=>Math.hypot(x-pos[0],y-pos[1])<10);tryN++){
   const a=tryN*2.399+i*2.094, r=10+tryN*1.7;
   x=50+rx*f+Math.cos(a)*r;y=50+ry*f+Math.sin(a)*r;
   const norm=Math.max(1,Math.hypot(x-50,y-50)/42);x=50+(x-50)/norm;y=50+(y-50)/norm;
  }
  occupied.push([x,y]);dot.style.left=x+'%';dot.style.top=y+'%';
  dot.classList.toggle('reinforce',!!enemy.reinforcement);dot.classList.toggle('escape',!!enemy.escape);dot.classList.toggle('back',n.behind);dot.classList.toggle('hot',enemy.windup>0);
 }
 const meteor=!aiming?meteorForecast(sim):null;
 const remaining=foesRemaining(sim), denied=sim.elapsed-sim.gateDeniedAt<2.5;
 killCount.textContent='Kills '+sim.kills+' / '+ENEMY_COUNT;
 const gateScale=blueGateScale(sim),gateReady=gateOpen(sim);
 gateStatus.dataset.open=String(gateReady);gateStatus.dataset.visibility=gateScale===0?'hidden':gateScale<1?'forming':'formed';
 gateStatus.textContent=gateReady?'Vortex Unlocked':gateScale>0?'Vortex Locked':'Vortex Not Detected';
 const endDist=sim.p.distanceTo(END);const gateAlert=gateScale>0&&!gateReady&&(denied||endDist<114&&!aiming),gateClear=gateReady&&endDist<210;
 const dr=sim.p.distanceTo(STATION),riftCue=sim.rift>.24,mineCue=dr<168;
 let nearest=null, range=1560;
 for(const p of LANDMARKS){const d0=p.p.distanceTo(sim.p);if(d0<range){range=d0;nearest=p;}}
 const object=$('near-object');object.hidden=!nearest;
 if(nearest){
  const where=radarCoordinates(sim,nearest.p);
  const side=where.yaw<-.17?'Left':where.yaw>.17?'Right':'Forward';
  object.textContent=nearest.name+' · '+(where.behind?'Rear':side)+' '+(range>=1000?(range/1000).toFixed(1)+' km':Math.round(range)+' m');
 }
 const c=sim.carrier, phase=c.phase;
 const centerMsg=phase==='dormant'&&!contactCount&&!aiming&&!meteor&&!riftCue&&!mineCue&&sim.elapsed<8?
  (Math.abs(yaw)>.19?(yaw>0?'Press D to turn right':'Press A to turn left')+' · Align with the first squadron':'Hold SPACE to thrust · Release to slow down'):phase==='emerging'?'Red warp gate · A massive hull is emerging':phase==='breaking'?'Capital ship breaking up · Watch for escaping craft':phase==='pursuit'?'Stop the escaping craft · Kills '+c.escapeDown+' / 3':phase==='open'&&c.age<5?'Follow the wreck corridor into the blue vortex':phase==='belt'?'First squadron clear · Follow the amber beacon through the debris corridor':'';
 threat.dataset.gate=gateAlert?'locked':gateClear?'open':centerMsg?'boss':aiming?'':meteor?'meteor':riftCue?'rift':mineCue?'mine':'';
 threat.hidden=sim.edge>=.86||!(gateAlert||gateClear||centerMsg||aiming||meteor||riftCue||mineCue||contactCount||wingRadar);
 const meteorSide=meteor?.side<0?'Port Side':'Starboard Side';
 threat.textContent=gateAlert?(remaining?'Blue vortex locked · Destroy the first squadron first':'Blue vortex locked · Capital ship or escaping craft remain'):gateClear?'Corridor open · Enter the blue vortex':centerMsg|| (aiming?'Enemy firing soon · Evade or find cover':meteor?(meteor.eta<.65?'High-speed debris passing on the '+meteorSide:'Meteor swarm on the '+meteorSide+' · Impact in '+meteor.eta.toFixed(1)+'s'):riftCue?(sim.riftBoost>.36?'Rift boost · Thrust enhanced':'Gravity drift · Skim the outer lane to boost'):mineCue?'Abandoned mining station · Hangars are passable, walls block lasers':('Radar contacts · '+(contactCount+wingRadar)+' enemy craft'));
 const activeBoss=phase==='emerging'||phase==='combat'||phase==='breaking';
 $('boss-panel').hidden=!activeBoss;$('hud').dataset.capital=String(activeBoss);
 const hp=Math.max(0,c.hp/BOSS_HP*100), percent=Math.ceil(hp);
 $('boss-fill').style.width=hp.toFixed(2)+'%';$('boss-health').setAttribute('aria-valuenow',String(percent));
 $('boss-percent').textContent=percent+'%';
 $('boss-shell').dataset.hit=String(sim.elapsed-lastBossHit<.16);
 const wings=c.wings.filter(e=>e?.alive).length;
 $('boss-sub').textContent=phase==='emerging'?'Hull emerging through warp corridor':phase==='breaking'?'Hull integrity failing':
   'Turrets firing · '+(wings===3?'Reinforcements full (3)':('Next reinforcements in '+Math.max(0,Math.ceil(c.nextSpawn-c.age))+'s · Active '+wings+' / 3'));
 $('distance-label').textContent='To '+nav.title;
 if(phase==='combat'&&damageStage(c.hp)>0){
  const status=['','Armor Damaged','Power Fluctuation','Hull Critical'][damageStage(c.hp)];
  $('boss-sub').textContent=$('boss-sub').textContent.replace('Turrets firing',status);
 }
 const side=signed(yaw,'Left','Right'), vertical=signed(pitch,'Down','Up');
 bearing.textContent=(behind?'Rear':side||vertical?'':'Forward')+(behind&&(side||vertical)?' · ':'')+[side,vertical].filter(Boolean).join(' / ');
 dist.textContent=meters>=1000?(meters/1000).toFixed(2)+' km':Math.round(meters)+' m';flTime.textContent=mmss(sim.elapsed);$('region').textContent=regionAt(sim.p.z,sim.p);
 warn.hidden=sim.edge<.86;
 if(!warn.hidden){
  if(sim.edge>1){warnTitle.textContent='Outside Mission Zone';warnCopy.textContent='Return to the zone · '+Math.max(0,Math.ceil(8-sim.outside))+'s until self-destruct';}
  else{warnTitle.textContent='Approaching Mission Boundary';warnCopy.textContent='Turn around and return to the safe zone';}
 }
 hitNote.hidden=sim.elapsed>msgUntil||!sim.hitSerial;
 hitNote.textContent=sim.lastHit==='laser'?'Hull hit by laser':sim.lastHit==='meteor'?'High-speed meteor impact · Heading shifted':sim.lastHit==='carrier'?'Carrier impact · Thruster protection':sim.lastHit==='station'?'Wall impact · Thruster protection':'Collision · Thruster protection';
}
function end(){
 setState('result');flightRanking.show(sim.result==='win');if(sim.result!=='win')flightRanking.abandon();
 $('result-title').textContent=sim.result==='win'?'Transit Complete':sim.result==='lost'?'Ship Self-Destructed':'Ship Destroyed';
 const stats=report(sim);
 $('ribbon').hidden=sim.result!=='win';$('rank').textContent=stats.grade;
 $('time-stat').textContent=mmss(sim.elapsed);$('hp-stat').textContent=Math.ceil(sim.hull/MAX_HULL*100)+'%';
 $('kills-stat').textContent=stats.kills;$('aim-stat').textContent=stats.accuracy+'%';
 $('breakdown').textContent=stats.detail;
 $('result-copy').textContent=sim.result==='win'?'Blue vortex transit complete · '+stats.capital:
  sim.result==='lost'?'Left the mission zone. Near the boundary, follow the beacon back.':stats.capital+' · Release thrust to slow down quickly.';
 $('retry').focus({preventScroll:true});
}
function beginVictory(){
 const completed=sim;flightRanking.finish(completed);
 setState('victory');warpAudio(true);
 victory.play({reducedMotion:reduced.matches}).catch(err=>{
  console.warn('Victory animation unavailable; displaying the debrief.',err);
  return 'unavailable';
 }).then(outcome=>{
  if(sim===completed&&state==='victory'&&outcome!=='cancelled')end();
 });
}
const STEP=1/90;
function loop(now){
 const dt=clamp((now-then)/1000,0,.12);then=now;
 if(state==='flight'){
  controls.pitch=steerPointer!==undefined?touchPitch:getSigned(['KeyW','ArrowUp'],['KeyS','ArrowDown']);
  controls.yaw=steerPointer!==undefined?touchYaw:getSigned(['KeyD','ArrowRight'],['KeyA','ArrowLeft']);
  controls.thrust=keys.has('Space')||acceleratePointer!==undefined;
  controls.fire=keys.has('KeyJ')||firePointer!==undefined;
  accumulator+=dt;while(accumulator>=STEP){stepFlight(sim,STEP,controls);accumulator-=STEP;}
  if(sim.hitSerial!==prevHit){
   prevHit=sim.hitSerial;msgUntil=sim.elapsed+1.45;visual.hit(sim.hitStrength);
   const hit=$('impact');hit.classList.remove('flash');void hit.offsetWidth;hit.classList.add('flash');collisionAudio(sim.hitStrength);
  }
  if(sim.carrier.hitSerial!==prevBossHit){prevBossHit=sim.carrier.hitSerial;lastBossHit=sim.elapsed;}
  soundEvents();
  if(sim.gateDenySerial!==prevGateDeny){prevGateDeny=sim.gateDenySerial;visual.hit(.42);collisionAudio(.20);}
  if(sim.shotSerial!==prevShot){prevShot=sim.shotSerial;pulseAudio();}
  if(sim.killSerial!==prevKill){
   prevKill=sim.killSerial;const blast=sim.effects.find(e=>e.type==='enemy'&&e.t<.20);
   if(blast){const shake=Math.max(.0,1-blast.p.distanceTo(sim.p)/155)*.94;if(shake>.1)visual.hit(shake);collisionAudio(Math.max(.25,shake));}
  }
  if(sim.result==='crash'||sim.result==='lost'){
   if(!deathAge){visual.hit(1.82);collisionAudio(1);clearInput();}
   deathAge+=dt;for(const e of sim.effects)e.t+=dt;
   if(deathAge>1.06)end();
  }else if(sim.result==='win')beginVictory();
  else if(sim.result)end();
  updateHUD();
 }
 if(state!=='paused')ambient+=dt;
 if(state!=='victory')visual.render(sim,ambient,dt,reduced.matches);if(now>=nextSight){nextSight=now+72;paintSights();}audioFrame();requestAnimationFrame(loop);
}
try{
 visual=createVisual($('flight-canvas'));$('start').disabled=false;$('start').firstChild.nodeValue='Launch Flight ';
 requestAnimationFrame(loop);
}catch(e){console.error(e);$('start').firstChild.nodeValue='Unable to initialize 3D ';$('ready').textContent='Open this flight in Chrome or Edge with WebGL 2 enabled.';}
