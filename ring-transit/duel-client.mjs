import * as T from './vendor/three.module.min.js';
import {artGeometry,artMesh,saturn} from './visual-assets.mjs?v=pkperf1';
import {ROCKS,DUEL_COLLIDERS,DUEL_STATION,ROUND_SECONDS,predictFlight,obstacleRay} from './duel-core.mjs?v=pkperf1';
import {randomFrom} from './flight-math.mjs';
import {makeMine} from './flight-visual.mjs?v=mine11';
import {MatchNetStats,RemoteFlightBuffer} from './duel-net.mjs?v=net6';
import {DuelInputHistory} from './duel-reconcile.mjs?v=reconcile14';
const $=s=>document.getElementById(s),V=T.Vector3,Q=T.Quaternion;
const SIGNALS={missing:'Room not found. It may have expired. Check the room code.',full:'This room is full or already in progress.',session:'Your connection to this room expired. Please join again.',rate:'Too many actions. Please wait a moment.',capacity:'Server rooms are full right now. Please try again shortly.',server:'Matchmaking service is temporarily unavailable.'};
const keys=new Set(), binds=new Set(['KeyW','KeyS','KeyA','KeyD','Space','KeyJ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
let session=null, snap=null, timer=0, pollBusy=false, generation=0, world=null, lastReceive=0, lastHit=0, stageError='', ac, leaving=false;
let socket=null, socketLive=false, heartbeat=0, retryAt=0, fireUntil=0, transport=null;
const net=new MatchNetStats(),inputHistory=new DuelInputHistory();
let queuedFire=false, wireFireUntil=0, edgeTimer=0, nextEdge=0, edgesInFlight=0;
function sampleControls(t=performance.now()){
 const input=control();
 // A quick tap can end before the previous HTTP request returns. Carry it
 // to the next outgoing sample without extending the local firing effect.
 if(edgeTimer){clearTimeout(edgeTimer);edgeTimer=0;}
 if(queuedFire){
  // Preserve the 180 ms pulse from the first HTTP send so a newer
  // overlapping request cannot immediately overwrite it with a release.
  if(!socketLive)wireFireUntil=t+180;
  queuedFire=false;input.fire=true;
 }
 if(!socketLive&&t<wireFireUntil)input.fire=true;
 return {input,t,seq:inputHistory.mark(input,t)};
}
function stopStream(){
 const old=socket;socket=null;socketLive=false;clearInterval(heartbeat);heartbeat=0;
 if(old&&old.readyState<2)old.close();
}
function sendInput(){
 if(socketLive){
  if(socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<=4096)socket.send(JSON.stringify(sampleControls()));
  return;
 }
 // Only input edges come here on HTTP. Bypass a busy poll without building
 // a request queue. Sequence numbers let the server discard late packets.
 if(!session||snap?.round?.phase!=='active'||!pollBusy||edgeTimer)return;
 // Coalesce simultaneous keys. A normal poll sampling first cancels this.
 edgeTimer=setTimeout(flushEdge,Math.max(6,nextEdge-performance.now()));
}
function flushEdge(){
 edgeTimer=0;
 if(socketLive||!session||snap?.round?.phase!=='active'||!pollBusy||edgesInFlight>=3)return;
 const now=performance.now(),id=generation;
 nextEdge=now+60;edgesInFlight++;
 api('input',{...session,...sampleControls(now)})
  .then(data=>receiveHttp(data,id,now))
  .catch(()=>{}) // The regular poll owns retries and session recovery.
  .finally(()=>{edgesInFlight--;});
}
function tryStream(){
 if(socket||!session||!snap?.round||snap.round.phase==='ended'||performance.now()<retryAt||typeof WebSocket!=='function')return;
 const u=new URL('./api/duel/stream',location.href);u.protocol=location.protocol==='https:'?'wss:':'ws:';u.searchParams.set('code',session.code);
 const key=generation, token=session.token;let ws;
 try{ws=new WebSocket(u);socket=ws;}catch{retryAt=performance.now()+5000;return;}
 const timeout=setTimeout(()=>{if(socket===ws&&!socketLive)ws.close();},2500);
 ws.onopen=()=>{if(socket!==ws||key!==generation){ws.close();return;}ws.send(JSON.stringify({token,t:performance.now()}));};
 ws.onmessage=e=>{
  if(socket!==ws||key!==generation)return;
  let data;try{data=JSON.parse(e.data);}catch{return;}
  if(!data.round)return;
  clearTimeout(timeout);
  if(!socketLive){socketLive=true;if(transport!=='ws'){net.reset();transport='ws';}heartbeat=setInterval(sendInput,50);sendInput();}
  lastReceive=performance.now();
  net.recordEcho(data.echo,lastReceive);
  paint(data);
 };
 ws.onclose=e=>{clearTimeout(timeout);if(socket!==ws)return;stopStream();retryAt=performance.now()+(e.code===4001?15000:3500);};
 ws.onerror=()=>{if(socket===ws)ws.close();};
}
function press(code){
 if(keys.has(code))return;
 if(code==='KeyJ'){
  const now=performance.now();fireUntil=now+180;
  if(snap?.round?.phase==='active'){queuedFire=true;world?.previewFire(now);}
 }
 keys.add(code);inputHistory.change(control(),performance.now());sendInput();
}
function release(code){if(!keys.delete(code))return;inputHistory.change(control(),performance.now());sendInput();}
function clearKeys(){keys.clear();fireUntil=wireFireUntil=0;queuedFire=false;inputHistory.change(control(),performance.now());sendInput();}
const params=new URLSearchParams(location.search),wantsDuel=params.get('mode')==='pk',metrics=params.get('stats')==='1';
function status(text){$('status').textContent=text;}
function show(id){if(document.body.dataset.view===id)return;document.body.dataset.view=id;for(const k of ['lobby','pair','arena'])$(k).hidden=k!==id;}
function persist(){
 try{if(session)sessionStorage.setItem('ring-duel-session',JSON.stringify(session));else sessionStorage.removeItem('ring-duel-session');}catch{}
}
function sound(type){
 if(!ac||ac.state!=='running')return;
 const osc=ac.createOscillator(), gain=ac.createGain(), when=ac.currentTime;
 const tones=type==='damage'?[108,46,.29,.16]:type==='laser'?[530,145,.12,.04]:[390,660,.22,.065];
 osc.type=type==='damage'?'triangle':'sine';osc.frequency.setValueAtTime(tones[0],when);osc.frequency.exponentialRampToValueAtTime(tones[1],when+tones[2]);
 gain.gain.setValueAtTime(tones[3],when);gain.gain.exponentialRampToValueAtTime(.0001,when+tones[2]);osc.connect(gain).connect(ac.destination);osc.start(when);osc.stop(when+tones[2]+.015);
}
function unlockAudio(){try{ac??=new AudioContext();ac.resume().catch(()=>{});}catch{}}
async function api(path,body){
 const r=await fetch('./api/duel/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4500),cache:'no-store'});
 const data=await r.json();
 if(!r.ok){const error=new Error(SIGNALS[data.error]||'Connection failed. Please try again.');error.status=r.status;throw error;}
 return data;
}
function control(){
 const left=keys.has('KeyA')||keys.has('ArrowLeft'), right=keys.has('KeyD')||keys.has('ArrowRight');
 const up=keys.has('KeyW')||keys.has('ArrowUp'), down=keys.has('KeyS')||keys.has('ArrowDown');
 return {yaw:Number(right)-Number(left),pitch:Number(up)-Number(down),thrust:keys.has('Space'),fire:keys.has('KeyJ')||performance.now()<fireUntil};
}
function mmss(t){const n=Math.ceil(Math.max(0,t));return [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');}
function put(id,text){const el=$(id);if(el.textContent!==text)el.textContent=text;}
function meter(id,hp){const bar=$(id+'-bar'),value=String(hp);if(bar.getAttribute('aria-valuenow')===value)return;put(id+'-hp',hp+'%');$(id+'-fill').style.transform='scaleX('+hp/100+')';bar.setAttribute('aria-valuenow',value);}
function remember(data){
 stopStream();retryAt=0;transport=null;net.reset();inputHistory.clear();fireUntil=wireFireUntil=0;queuedFire=false;nextEdge=0;session={code:data.code,token:data.token,seat:data.seat};persist();
 lastHit=0;stageError='';generation++;paint(data);startPoll();
}
async function enter(op,data){
 unlockAudio();
 $('create').disabled=true;$('join').querySelector('button').disabled=true;
 status(op==='join'?'Looking for a room…':'Creating a room…');
 try{remember(await api(op,data));}catch(e){status(e.message||'Unable to reach the matchmaking server.');}
 finally{$('create').disabled=false;$('join').querySelector('button').disabled=false;}
}
function resetUI(){
 clearTimeout(edgeTimer);edgeTimer=0;queuedFire=false;fireUntil=wireFireUntil=0;
 show('pair');$('setup').hidden=false;$('waiting').hidden=true;$('result').hidden=true;$('briefing').textContent='';keys.clear();stageError='';snap=null;
}
async function quit(){
 if(leaving)return;leaving=true;
 const old=session;stopStream();session=null;persist();generation++;clearTimeout(timer);resetUI();status('');
 if(old){try{await api('leave',old);}catch{}}
 leaving=false;
}
function startPoll(){clearTimeout(timer);timer=setTimeout(poll,0);}
function disconnected(e){
 if(e?.status===403||e?.status===404){stopStream();session=null;persist();generation++;clearTimeout(timer);resetUI();status(e.message);}
 else if(snap?.round){$('net-indicator').textContent='Reconnecting';}
 else status('Connection interrupted. Reconnecting…');
}
function receiveHttp(data,id,t){
 if(id!==generation||socketLive)return;
 lastReceive=performance.now();
 if(transport!=='http'){net.reset();transport='http';}
 net.recordRtt(lastReceive-t);paint(data);
}
async function poll(){
 if(!session)return;
 if(socketLive){
  if(performance.now()-lastReceive>1800){stopStream();retryAt=performance.now()+3500;}
  else{timer=setTimeout(poll,200);return;}
 }
 tryStream();
 if(pollBusy){timer=setTimeout(poll,60);return;}
 const id=generation, t=performance.now(), active=snap?.round?.phase==='active';
 pollBusy=true;
 try{const data=await api(active?'input':'state',{...session,...(active?sampleControls(t):{})});receiveHttp(data,id,t);}
 catch(e){if(id===generation&&!socketLive)disconnected(e);}
 finally{pollBusy=false;if(session)timer=setTimeout(poll,Math.max(4,(snap?.round&&snap.round.phase!=='ended'?58:430)-(performance.now()-t)));}
}
function paint(data){
 const previous=snap?.code===data.code?snap.round:null,incoming=data.round;
 if(previous?.phase==='ended'&&incoming&&incoming.phase!=='ended')return;
 if(previous?.phase==='active'&&incoming?.phase==='countdown')return;
 if(previous&&incoming&&Number.isFinite(previous.simMs)&&Number.isFinite(incoming.simMs)&&incoming.simMs<previous.simMs)return;
 snap=data;
 if(!data.round){
  show('pair');$('setup').hidden=true;$('waiting').hidden=false;$('room-code').textContent=data.code;
  $('seat-a').textContent='Pilot A · '+(data.ready[0]?'Ready':'Joined');
  $('seat-b').textContent=data.count===2?'Pilot B · '+(data.ready[1]?'Ready':'Joined'):'Waiting for Pilot B';
  $('ready').disabled=data.count!==2;$('ready').textContent=data.ready[data.seat]?'Cancel Ready':'Ready';
  status(data.count===2?'Match starts after a 3-second countdown once both pilots are ready.':'Share the room code with a friend. They need to open this same page first.');
  return;
 }
 show('arena');
 if(!world&&!stageError){try{world=makeWorld();}catch{stageError='Unable to start 3D. Enable hardware acceleration in Chrome or Edge and try again.';}}
 const r=data.round, a=r.ships[data.seat], b=r.ships[1-data.seat];
 meter('own',a.hp);meter('rival',b.hp);
 put('match-time',mmss(r.seconds));put('speed',Math.round(a.speed)+' m/s');
 if(!metrics)put('net-indicator',(net.rtt||0)>350?'Unstable':'Connected');
 put('briefing',stageError|| (r.phase==='countdown'?'Engaging in '+Math.ceil(r.countdown):a.reason==='boundary'&&a.hit!==lastHit?'Arena boundary reached':''));
 if(a.hit!==lastHit && r.phase==='active'){
  lastHit=a.hit;sound('damage');$('damage').animate([{opacity:.68},{opacity:0}],{duration:360});
 }
 world?.update(r,data.seat,data.code);
 $('result').hidden=r.phase!=='ended';
 if(r.phase==='ended'){
  stopStream();
  $('result-title').textContent=r.winner<0?'Draw':r.winner===data.seat?'You Win':'Rival Wins';
  const cause={hull:'A ship\'s hull reached zero.',time:'Time is up. Winner decided by remaining hull.',disconnect:'A pilot left or the connection timed out.'};
  $('result-copy').textContent=(cause[r.reason]||'Match ended.')+' Final hull '+a.hp+'% : '+b.hp+'%.';
 }
}
function duelPlanet(scene){
 const group=new T.Group();group.position.set(-1250,820,-4300);group.scale.setScalar(630);group.rotation.z=-.32;scene.add(group);
 const light=new T.Vector3(-.72,.6,.4).normalize();
 const globe=new T.Mesh(new T.SphereGeometry(1,42,26),new T.ShaderMaterial({uniforms:{light:{value:light}},
  vertexShader:`varying vec3 n;void main(){n=normalize(normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n;uniform vec3 light;void main(){vec3 p=normalize(n);float x=p.y+sin(p.z*5.)*.007;float b=.43+sin(x*65.)*.15+sin(x*117.+sin(x*17.)*2.)*.075+sin(x*29.)*.13;vec3 c=mix(vec3(.30,.20,.14),vec3(.83,.66,.47),clamp(b,0.,1.));float d=max(dot(p,light),0.);gl_FragColor=vec4(c*(.19+d*.92),1.);}`}));
 group.add(globe);
 const ring=new T.Mesh(new T.RingGeometry(1.24,2.45,96,1),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;void main(){float r=length(p);float b=.52+sin(r*98.)*.16+sin(r*215.)*.10+sin(r*42.)*.13;float gap=1.-(1.-smoothstep(.009,.038,abs(r-1.93)));float a=b*gap*smoothstep(1.24,1.31,r)*(1.-smoothstep(2.34,2.45,r));gl_FragColor=vec4(mix(vec3(.52,.45,.37),vec3(.82,.70,.54),b),a*.88);}`}));
 ring.rotation.x=-Math.PI*.42;group.add(ring);
}
function duelField(scene,quality){
 const lightMode=quality==='low',cinema=quality==='cinema';
 const dummy=new T.Object3D(), groups=[],nearLimit=8;
 const sharedArt=(kind,detail)=>{
  const g=artGeometry(T,kind,'full',detail).clone(),bs=g.boundingSphere.clone();
  g.clearGroups();g.translate(-bs.center.x,-bs.center.y,-bs.center.z);g.scale(1/bs.radius,1/bs.radius,1/bs.radius);return g;
 };
 function geology(kind,detail){
  const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,colors=new Float32Array(p.count*3);
  const ice=kind==='ice',hi=detail>2;
  const dark=new T.Color(ice?0x315d86:0x252d42),light=new T.Color(ice?0xb4e8f2:0xa29d9a),color=new T.Color();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const ridge=Math.sin(x*8.3+z*3.8),strata=Math.cos(y*11.2-x*6.3);
   const grit=hi?.026*Math.sin(y*31+z*19)*Math.cos(x*27-z*11):0;
   const n=.85+.12*ridge+.07*strata+grit;
   p.setXYZ(i,x*n,y*n,z*n);
   const vein=hi?(.10*Math.cos((y+x*.24-z*.43)*41)+.09*Math.sin(x*24+y*32+z*17)):0;
   color.copy(dark).lerp(light,Math.max(0,Math.min(1,.5+.38*Math.sin(x*7.6+y*4.-z*5.9)+vein)));
   color.toArray(colors,i*3);
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals();return g;
 }
 for(const kind of ['rock','ice','debris']){
  const body=ROCKS.filter(b=>b.kind===kind);
  if(!body.length)continue;
  const debris=kind==='debris',ice=kind==='ice';
  // All default rock/ice instances use the single-player asteroid silhouettes.
  // The distant relay is the same broken satellite silhouette, never a box.
  const g0=debris?sharedArt('relay','silhouette'):lightMode?geology(kind,2):sharedArt(kind,'field');
  const matte=new T.MeshLambertMaterial({color:0xffffff,vertexColors:true});
  if(debris&&metrics)document.getElementById('stage').dataset.relayTriangles=String(g0.attributes.position.count/3);
  const gloss=lightMode?null:cinema?artMesh(T,debris?'relay':kind,{detail:debris?'full':'field'}).material[0]:new T.MeshPhongMaterial({color:0xffffff,vertexColors:true,shininess:ice?43:debris?32:12,specular:ice?0x5a8fa9:debris?0x68778f:0x343847});
  const detailed=gloss?(debris?sharedArt('relay','full'):g0):null;
  const distant=gloss&&!debris?sharedArt(kind,'distant'):null;
  if(distant){const size=g0.boundingBox.getSize(new V()).divide(distant.boundingBox.getSize(new V()));distant.scale(size.x,size.y,size.z);}
  // A sector intersecting the screen used to submit all of its rocks.
  // Keep the same meshes and LOD rules, packing visible instances by material.
  function batch(geometry,material,capacity=body.length){
   const mesh=new T.InstancedMesh(geometry,material,capacity);
   mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
   return {mesh,indices:new Int32Array(capacity).fill(-1),count:0,dirty:false};
  }
  const low=batch(g0,matte),far=distant?batch(distant,matte):null;
  const high=gloss?batch(detailed,gloss,Math.min(body.length,nearLimit)):null;
  // Conservative bound shared by every LOD, including the scaled distant ice.
  let radius=0;
  for(const geom of [g0,distant,detailed])if(geom){
   if(!geom.boundingSphere)geom.computeBoundingSphere();
   radius=Math.max(radius,geom.boundingSphere.radius+geom.boundingSphere.center.length());
  }
  const bounds=body.map(b=>new T.Sphere(b.p,b.r*radius+.01));
  const matrices=body.map(b=>{
   dummy.position.copy(b.p);dummy.quaternion.setFromAxisAngle(b.axis,b.angle);dummy.scale.setScalar(b.r);
   dummy.updateMatrix();return dummy.matrix.clone();
  });
  groups.push({body,matrices,bounds,low,high,far,layers:[low,far,high],levels:new Int8Array(body.length),next:new Int8Array(body.length),selected:new Set()});
 }
 let changed=true;
 const frustum=new T.Frustum(),vp=new T.Matrix4(),previous=new T.Matrix4();
 function draw(camera){
  camera.updateMatrixWorld();
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  if(!changed&&previous.equals(vp))return;
  changed=false;previous.copy(vp);frustum.setFromProjectionMatrix(vp);
  for(const g of groups){
   for(let i=0;i<g.body.length;i++){
    if(!frustum.intersectsSphere(g.bounds[i]))continue;
    const layer=g.layers[g.levels[i]],slot=layer.count++;
    if(layer.indices[slot]===i)continue;
    layer.indices[slot]=i;layer.mesh.setMatrixAt(slot,g.matrices[i]);layer.dirty=true;
   }
   for(const layer of g.layers)if(layer){
    layer.mesh.count=layer.count;layer.mesh.visible=layer.count>0;
    if(layer.dirty)layer.mesh.instanceMatrix.needsUpdate=true;
    layer.count=0;layer.dirty=false;
   }
  }
 }
 function refresh(camera,limit,pixelScale){
  const entries=[];
  for(const g of groups)if(g.high)g.body.forEach((rock,i)=>{
   const d2=rock.p.distanceToSquared(camera);
   const reach=(g.selected.has(i)?178:150)+rock.r;
   if(d2<reach*reach)entries.push({g,i,d2});
   // Only simplified at a small apparent size; the full shape stays up close.
   // Separate enter/exit thresholds avoid rapid changes at the boundary.
   const px=g.far?rock.r*pixelScale/Math.max(1,Math.sqrt(d2)-rock.r):Infinity;
   g.next[i]=px<(g.levels[i]===1?28:21)?1:0;
  });
  entries.sort((a,b)=>a.d2-b.d2);entries.length=Math.min(entries.length,limit);
  for(const {g,i} of entries)g.next[i]=2;
  let farTotal=0;
  for(const g of groups){
   if(g.next.some((level,i)=>level!==g.levels[i])){
    g.selected.clear();
    g.next.forEach((level,i)=>{if(level===2)g.selected.add(i);});
    g.levels.set(g.next);changed=true;
   }
   if(g.far)for(const level of g.levels)if(level===1)farTotal++;
  }
  return {near:entries.length,far:farTotal};
 }
 return {refresh,draw};
}
function makeWorld(){
 const canvas=$('stage'),gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
 let resolution=Math.min(devicePixelRatio||1,1.15), slowFrames=0;gl.setPixelRatio(resolution);gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.28;
 const scene=new T.Scene();scene.background=new T.Color(0x06101f);scene.fog=new T.FogExp2(0x0a1324,.00048);
 const camera=new T.PerspectiveCamera(67,1,.18,9300);scene.add(camera);
 const hemi=new T.HemisphereLight(0xaacfff,0x716778,1.9);scene.add(hemi);
 const sun=new T.DirectionalLight(0xffdcaf,3.2);sun.position.set(-390,490,-350);scene.add(sun);
 const rim=new T.DirectionalLight(0x78beff,2.1);rim.position.set(370,-100,370);scene.add(rim);
 const q=params.get('quality'),quality=q==='balanced'?'balanced':q==='low'?'low':'cinema';
 const lightMode=quality==='low',cinema=quality==='cinema';
 let filmPlanet=null;
 if(cinema){filmPlanet=saturn(scene);filmPlanet.group.position.set(-1250,820,-4300);filmPlanet.group.scale.setScalar(630);}
 else duelPlanet(scene);
 const rng=randomFrom(33833), stars=[],colors=[];
 for(let i=0;i<1100;i++){
  const y=rng()*2-1,k=rng()*Math.PI*2,x=Math.sqrt(1-y*y),r=4100+rng()*2300,b=.53+rng()*.46;
  stars.push(Math.cos(k)*x*r,y*r,Math.sin(k)*x*r);colors.push(b*.78,b*.87,b);
 }
 const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.Float32BufferAttribute(stars,3));starGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const starDots=new T.Points(starGeo,new T.PointsMaterial({size:1.55,vertexColors:true,sizeAttenuation:false,fog:false}));scene.add(starDots);
 const field=duelField(scene,quality);
 const updateMine=makeMine(scene,DUEL_STATION.p,{lite:!cinema});
 if(metrics){canvas.dataset.depotKind='K-C17';canvas.dataset.arenaProps=String(ROCKS.length);}
 const paint=lightMode?new T.MeshLambertMaterial({vertexColors:true,color:0xd9e7ff}):new T.MeshPhongMaterial({vertexColors:true,color:0xd9e7ff,shininess:48,specular:0x617890}),lit=new T.MeshBasicMaterial({vertexColors:true,color:0xc6e9ff});
 function shipArt(key,scale){const art=artMesh(T,key,{scale});if(!cinema)art.material=[paint,lit];return art;}
 const enemy=new T.Group(),enemyArt=shipArt('enemy',.082);enemyArt.rotation.y=Math.PI;enemy.add(enemyArt);scene.add(enemy);
 const lamp=new T.Mesh(new T.SphereGeometry(.64,12,8),new T.MeshBasicMaterial({color:0xffa67d}));lamp.position.set(0,1.15,-4.5);enemy.add(lamp);
 const nose=shipArt('player',.036);nose.position.set(0,-1.20,-3.5);nose.rotation.y=Math.PI;camera.add(nose);
 const shipPose=[0,1].map(()=>({p:new V(),q:new Q()}));
 const predicted={p:new V(),q:new Q(),v:new V(),cd:0,impactCd:1,hp:100,hit:0};
 const errorP=new V(),errorV=new V(),errorQ=new Q(),stepQ=new Q(),neutralQ=new Q(),appliedQ=new Q();
 let reconciledTick=-Infinity,reconciledHit=0,hasAnchor=false;
 function resetCorrection(){errorP.set(0,0,0);errorV.set(0,0,0);errorQ.identity();}
 function steerCorrection(dt,local){
  const t=1-Math.exp(-dt*5);
  predicted.p.addScaledVector(errorP,t);errorP.multiplyScalar(1-t);
  predicted.v.addScaledVector(errorV,t);errorV.multiplyScalar(1-t);
  const steering=Boolean(local.yaw||local.pitch),angle=neutralQ.angleTo(errorQ);
  if(angle>1e-5){
   // Do not let late turn/release packets yank the sight. Still converge
   // quickly after a substantial divergence or a resumed connection.
   const rate=steering?.20:Math.min(2.3,.42+Math.max(0,angle-.16)*4);
   const blend=Math.min(1-Math.exp(-dt*(steering?3:5)),rate*dt/angle);
   stepQ.identity().slerp(errorQ,blend);
   predicted.q.premultiply(stepQ).normalize();
   errorQ.premultiply(appliedQ.copy(stepQ).invert()).normalize();
  }
 }
 const reference={p:new V(),q:new Q(),v:new V(),cd:0,impactCd:1,hp:100,hit:0};
 const targetQ=new Q(), rayDir=new V(), beamStart=new V(), beamEnd=new V();
 const resetPose=(out,ship)=>{out.p.fromArray(ship.p);out.q.fromArray(ship.q);out.v.fromArray(ship.v||[0,0,0]);out.impactCd=1;};
 let nextLocalShot=0, lastOwnPreview=-10000, pendingFlash=false;
 function previewFire(now){
  if(now<nextLocalShot)return;
  nextLocalShot=now+480;lastOwnPreview=now;pendingFlash=true;sound('laser');
 }
 const cameraOffset=new V(0,1.35,2.9), reverse=new V(0,0,-1),p0=new V(),p1=new V(),point=new V(), localTarget=new V();
 const marker=$('target'),beamGeo=new T.CylinderGeometry(1,1,1,10,1,true),tipGeo=new T.SphereGeometry(1,8,6);
 const material=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,fog:false,toneMapped:false,transparent:opacity<1,blending:opacity<1?T.AdditiveBlending:T.NormalBlending,depthWrite:false});
 const beamPaint=[[material(0xe8fbff),material(0x39b8ff,.82),material(0x167bff,.32)],[material(0xfff3d6),material(0xff534e,.82),material(0xff261d,.32)]];
 const up=new V(0,1,0),rays=beamPaint.map(set=>Array.from({length:5},()=>{
  const root=new T.Group();
  const core=new T.Mesh(beamGeo,set[0]),color=new T.Mesh(beamGeo,set[1]),halo=new T.Mesh(beamGeo,set[2]),tip=new T.Mesh(tipGeo,set[1]);
  root.add(core,color,halo,tip);root.visible=false;scene.add(root);
  return {root,core,color,halo,tip,origin:new V(),dir:new V(),born:0,distance:0,covered:0};
 }));
 let r=null, own=0,lastShot=0,last=performance.now(),width=0,height=0,first=true,nextSight=0,nextMetric=0,nextDetail=0,fieldFrame=16.7;
 const timeline=new RemoteFlightBuffer();
 function sampleEnemy(out,now){
  const pose=timeline.sample(now);if(!pose)return;
  out.p.fromArray(pose.ship.p);out.q.fromArray(pose.ship.q);
  if(pose.next){
   out.p.lerp(p1.fromArray(pose.next.p),pose.blend);
   out.q.slerp(targetQ.fromArray(pose.next.q),pose.blend);
  }else if(pose.ship.v&&pose.ahead)out.p.addScaledVector(p1.fromArray(pose.ship.v),pose.ahead);
 }
 let roomKey=null;function update(round,seat,code){
  if(roomKey!==code){roomKey=code;first=true;reconciledTick=-Infinity;hasAnchor=false;resetCorrection();lastShot=0;nextLocalShot=0;lastOwnPreview=-10000;pendingFlash=false;timeline.clear();for(const bank of rays)for(const ray of bank)ray.root.visible=false;}
  const t=performance.now();
  if(r?.phase==='countdown'&&round.phase==='active'){timeline.clear();reconciledTick=-Infinity;hasAnchor=false;}
  timeline.push(round.simMs??(ROUND_SECONDS-round.seconds)*1000,t,round.ships[1-seat]);
  r=round;own=seat;
 }
 function track(real,enemyPose){
  const distance=real.p.distanceTo(enemyPose.p);
  if(!Number.isFinite(distance)||r.ships[1-own].hp<=0){marker.hidden=true;return;}
  point.copy(enemyPose.p).project(camera);
  localTarget.copy(enemyPose.p).applyMatrix4(camera.matrixWorldInverse);
  const visible=localTarget.z<0&&Math.abs(point.x)<.91&&Math.abs(point.y)<.83;
  if(visible){
   const line=p0.copy(enemyPose.p).sub(real.p),len=line.length();
   if(len>.01)line.divideScalar(len);
   const blocked=len>.01&&DUEL_COLLIDERS.some(b=>obstacleRay(real.p,line,b,len)<len);
   if(blocked){marker.hidden=true;return;}
  }
  let x=point.x,y=point.y;
  if(!visible){
   x=localTarget.x;y=localTarget.y;
   if(Math.abs(x)+Math.abs(y)<.05)y=-1;
   const n=Math.max(Math.abs(x)/.88,Math.abs(y)/.72);
   x/=n;y/=n;
  }
  marker.hidden=false;marker.classList.toggle('offscreen',!visible);
  marker.style.left=(50+x*50)+'%';marker.style.top=(50-y*50)+'%';put('range',Math.round(distance)+' m');
 }
 function renderBeam(a,b,index,now){
  rayDir.copy(b).sub(a);const distance=rayDir.length();
  if(distance<.08)return;
  const bank=rays[index],ray=bank.find(x=>!x.root.visible)||bank.reduce((old,x)=>x.born<old.born?x:old);
  ray.origin.copy(a);ray.dir.copy(rayDir).divideScalar(distance);ray.root.quaternion.setFromUnitVectors(up,ray.dir);
  ray.born=now;ray.distance=distance;ray.covered=0;ray.root.visible=true;
 }
 function animateBeams(now){
  let peak=0,blue=false,red=false,maxTravel=0;
  for(let i=0;i<rays.length;i++)for(const ray of rays[i]){
   if(!ray.root.visible)continue;
   const age=Math.max(0,now-ray.born)/1000;
   const boltLength=46,speed=2500;
   const head=Math.min(ray.distance,12+age*speed),tail=Math.min(ray.distance,Math.max(0,12+age*speed-boltLength));
   const length=head-tail;
   if(length<.08){ray.root.visible=false;continue;}
   ray.covered=head;
   ray.root.position.copy(ray.origin).addScaledVector(ray.dir,(head+tail)*.5);
   ray.core.scale.set(.7,length,.7);ray.color.scale.set(1.55,length,1.55);ray.halo.scale.set(3.4,length,3.4);
   ray.tip.position.y=length*.5;ray.tip.scale.set(1.45,2.4,1.45);
   if(metrics){peak=Math.max(peak,length);maxTravel=Math.max(maxTravel,head);if(i===0)blue=true;else red=true;}
  }
  if(metrics){
   canvas.dataset.boltLength=String(Math.round(peak));canvas.dataset.boltTravel=String(Math.round(maxTravel));
   canvas.dataset.blueBolt=String(blue);canvas.dataset.redBolt=String(red);
  }
 }
 function frame(){
  requestAnimationFrame(frame);
  // Use the event clock: the RAF timestamp can predate the latest key event.
  const now=performance.now();
  const elapsed=(now-last)/1000;last=now;if(!r||$('arena').hidden){first=true;return;}
  const w=canvas.clientWidth,h=canvas.clientHeight;if(w<=0||h<=0)return;
  slowFrames=elapsed>.025&&elapsed<1?slowFrames+1:Math.max(0,slowFrames-2);
  if(slowFrames>=10&&resolution>.65){resolution=Math.max(.65,resolution-.2);gl.setPixelRatio(resolution);slowFrames=0;}
  if(w!==width||h!==height){width=w;height=h;gl.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const dt=Math.min(.12,Math.max(0,elapsed)),active=r.phase==='active',local=control();
  const e=shipPose[1-own],ownState=r.ships[own];sampleEnemy(e,now);
  if(metrics){
   net.recordFrame(elapsed*1000);
   if(now>=nextMetric){
    nextMetric=now+350;const frame=net.frameSummary(),delay=net.rtt===null?'--':Math.round(net.rtt);
    put('net-indicator',(frame.fps??'--')+' FPS / '+delay+' ms RTT / '+(socketLive?'WS':transport?'HTTP':'--'));
    const indicator=$('net-indicator');
    indicator.title='p95 frame '+(frame.p95??'--')+' ms | RTT variation '+Math.round(net.jitter)+' ms | playback buffer '+Math.round(timeline.delay)+' ms';
    indicator.dataset.frameP95=String(frame.p95??'');
    indicator.dataset.rtt=String(delay);
    indicator.dataset.buffer=String(Math.round(timeline.delay));
   }
  }
  if(first||!active){resetPose(predicted,ownState);resetCorrection();hasAnchor=false;reconciledHit=ownState.hit;}
  else{
   inputHistory.integrate(now-dt*1000,now,(h,input)=>predictFlight(predicted,h,input));
   const tick=Number.isFinite(r.simMs)?r.simMs:(ROUND_SECONDS-r.seconds)*1000;
   if(tick>reconciledTick&&now-lastReceive<700){
    reconciledTick=tick;
    resetPose(reference,ownState);
    const reply=inputHistory.replay(ownState.inputAck,ownState.inputAge,now,(h,input)=>predictFlight(reference,h,input));
    const collision=ownState.hit!==reconciledHit&&(ownState.reason==='obstacle'||ownState.reason==='boundary');
    reconciledHit=ownState.hit;
    if(collision||predicted.p.distanceToSquared(reference.p)>120**2){
     // Impacts change position/velocity, never heading. Keep the camera
     // turning while snapping translation back to the authoritative track.
     predicted.p.copy(reference.p);predicted.v.copy(reference.v);resetCorrection();
     if(reply)errorQ.copy(reference.q).multiply(appliedQ.copy(predicted.q).invert()).normalize();
    }else if(reply){
     errorP.copy(reference.p).sub(predicted.p);errorV.copy(reference.v).sub(predicted.v);
     errorQ.copy(reference.q).multiply(appliedQ.copy(predicted.q).invert()).normalize();
     hasAnchor=true;
    }else if(!hasAnchor||!ownState.inputAck){
     // An older backend has no acknowledgement. Ease position, but never
     // steer toward timestamp-less old orientation while a key is held.
     errorP.copy(reference.p).sub(predicted.p).clampLength(0,20);
     errorV.copy(reference.v).sub(predicted.v).clampLength(0,20);
     errorQ.identity();
     if(!local.yaw&&!local.pitch)errorQ.copy(reference.q).multiply(appliedQ.copy(predicted.q).invert()).normalize();
    }
    if(metrics){canvas.dataset.inputAck=String(ownState.inputAck||0);canvas.dataset.replayedMs=String(Math.round(reply?.replayedMs||0));}
   }
   steerCorrection(dt,local);
  }
  first=false;
  const ownPose=predicted;
  if(metrics){
   const {x,y,z,w}=ownPose.q;
   canvas.dataset.heading=String(Math.atan2(2*(w*y+x*z),1-2*(y*y+x*x)));
  }
  if(active&&local.fire)previewFire(now);
  if(active&&pendingFlash){
   pendingFlash=false;
   beamEnd.copy(reverse).applyQuaternion(ownPose.q);beamStart.copy(ownPose.p).addScaledVector(beamEnd,8);
   let distance=850;
   for(const rock of DUEL_COLLIDERS)distance=Math.min(distance,obstacleRay(beamStart,beamEnd,rock,distance));
   beamEnd.multiplyScalar(distance).add(beamStart);
   renderBeam(beamStart,beamEnd,0,now);
  }
  camera.position.copy(cameraOffset).applyQuaternion(ownPose.q).add(ownPose.p);camera.quaternion.copy(ownPose.q);
  enemy.position.copy(e.p);enemy.quaternion.copy(e.q);enemy.visible=r.ships[1-own].hp>0;
  fieldFrame=.95*fieldFrame+.05*Math.min(100,elapsed*1000);
  if(filmPlanet)filmPlanet.uniforms.uTime.value=now/1000;
  updateMine(now/1000,camera);
  if(now>=nextDetail){
   nextDetail=now+145;
   const detail=field.refresh(camera.position,fieldFrame>55?2:fieldFrame>36?5:8,Math.min(height,1080)*.5/Math.tan(67*Math.PI/360));
   if(metrics){canvas.dataset.nearDetail=String(detail.near);canvas.dataset.farDetail=String(detail.far);canvas.dataset.objectQuality=quality;}
  }
  field.draw(camera);
  for(const s of r.shots){
   if(s.id<=lastShot)continue;
   lastShot=s.id;
   if(s.i===own&&(control().fire||now-lastOwnPreview<Math.max(650,(net.rtt||0)+300)))continue;
   renderBeam(p0.fromArray(s.from),p1.fromArray(s.to),s.i===own?0:1,now);
  }
  animateBeams(now);
  if(now>=nextSight){nextSight=now+48;track(ownPose,e);}gl.render(scene,camera);
  if(metrics&&now>=nextMetric-350&&now<nextMetric-325){canvas.dataset.triangles=String(gl.info.render.triangles);canvas.dataset.drawCalls=String(gl.info.render.calls);}
 }
 requestAnimationFrame(frame);
 return {update,previewFire};
}
window.addEventListener('keydown',e=>{
 if($('arena').hidden||!binds.has(e.code))return;
 e.preventDefault();if(!e.repeat){unlockAudio();press(e.code);}
});
window.addEventListener('keyup',e=>{if(binds.has(e.code))release(e.code);});
window.addEventListener('blur',clearKeys);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys();});
document.querySelectorAll('[data-k]').forEach(b=>{
 const clear=()=>release(b.dataset.k);
 b.onpointerdown=e=>{e.preventDefault();unlockAudio();press(b.dataset.k);b.setPointerCapture(e.pointerId);};
 b.onpointerup=clear;b.onlostpointercapture=clear;b.onpointercancel=clear;
});
$('create').onclick=()=>enter('create',{});
$('join').onsubmit=e=>{e.preventDefault();enter('join',{code:$('code-input').value.trim().toUpperCase()});};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(session.code);status('Room code copied. Send it to a friend.');}catch{status('Select the room code and copy it manually.');}};
$('ready').onclick=async()=>{
 if(!session||!snap)return;
 unlockAudio();$('ready').disabled=true;
 try{const data=await api('ready',{...session,ready:!snap.ready[snap.seat]});paint(data);}
 catch(e){disconnected(e);}
};
$('leave').onclick=quit;$('arena-leave').onclick=quit;$('again').onclick=()=>{if(world)location.replace('?mode=pk&reset=1');else quit();};
// Populate the shared geometry cache one model at a time while pairing.
function warmArena(){
 const queue=[['player'],['enemy'],['relay','silhouette']];
 if(params.get('quality')!=='low')queue.push(['relay'],['rock','field'],['ice','field'],['rock','distant'],['ice','distant']);
 function warm(){
  if(world||snap?.round||!queue.length)return;
  const [key,detail]=queue.shift();
  artGeometry(T,key,'full',detail);
  if(queue.length)schedule();
 }
 function schedule(){
  if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:350});
  else setTimeout(warm,40);
 }
 schedule();
}
function setupDuelQuality(){
 const toggle=$('flight-quality');
 if(!toggle)return;
 const url=new URL(location.href);
 url.searchParams.delete('reset');
 const isPerformance=url.searchParams.get('quality')==='low';
 if(isPerformance)url.searchParams.delete('quality');else url.searchParams.set('quality','low');
 toggle.href=url.href;
 toggle.textContent=isPerformance?'Switch to Cinema Mode':'Switch to Performance Mode';
 toggle.hidden=false;
 toggle.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  location.replace(toggle.href);
 });
}

if(wantsDuel){
 setupDuelQuality();
 resetUI();warmArena();
 if(new URLSearchParams(location.search).get('reset')==='1'){persist();history.replaceState(null,'','?mode=pk');}
 else {
  try{const old=JSON.parse(sessionStorage.getItem('ring-duel-session')||'null');if(old?.token&&old?.code){session=old;status('Restoring room…');startPoll();}}catch{}
 }
}else show('lobby');


// Pre-flight cinema. This is independent of the PK and single-player renderers;
// it only starts on the two-mode landing screen.
function initLobbyCinema(){
 const canvas=$('lobby-cinema');
 if(!canvas)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const pointerOK=matchMedia('(pointer:fine) and (hover:hover)');
 const hero=new T.Scene();hero.background=new T.Color(0x040813);
 const camera=new T.PerspectiveCamera(42,1,.8,9100);
 let gl;
 try{gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});}
 catch{document.body.dataset.heroScene='fallback';return;}
 gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.26;
 gl.setPixelRatio(Math.min(window.devicePixelRatio||1,1.42));
 hero.add(new T.HemisphereLight(0xc0d9f9,0x4a425f,1.2));
 const sun=new T.DirectionalLight(0xffd6a3,2.7);sun.position.set(-540,600,-190);hero.add(sun);
 const rim=new T.DirectionalLight(0x74bcff,1.85);rim.position.set(380,90,420);hero.add(rim);
 const planet=saturn(hero);
 const view=new T.Vector3(),shipGroup=new T.Group();
 const ship=artMesh(T,'player',{scale:1.16});
 ship.rotation.set(.03,-.72,.09);shipGroup.add(ship);
 const flareMat=new T.SpriteMaterial({map:makeGlow(),color:0x41aaff,transparent:true,opacity:.56,depthWrite:false,blending:T.AdditiveBlending});
 const flare=new T.Sprite(flareMat);flare.position.set(0,2,91);flare.scale.set(69,26,1);ship.add(flare);
 hero.add(shipGroup);
 const rng=randomFrom(77481);
 const points=[],colors=[],near=[],nearColors=[];
 function star(arr,colors,higher){
  const h=rng()*2-1,k=rng()*Math.PI*2,d=(higher?2000:4700)+rng()*(higher?1300:1500),r=Math.sqrt(1-h*h);
  arr.push(Math.cos(k)*r*d,h*d,Math.sin(k)*r*d);
  const color=.32+rng()*.53,warm=rng()>.86;
  colors.push(color*(warm?1:.72),color*(warm?.83:.87),color*(warm?.68:1));
 }
 for(let n=0;n<2200;n++)star(points,colors,false);
 for(let n=0;n<180;n++)star(near,nearColors,true);
 const starLayer=(points,colors,size)=>{
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const set=new T.Points(geo,new T.PointsMaterial({size,vertexColors:true,sizeAttenuation:false,toneMapped:false,transparent:true,opacity:.9,depthWrite:false}));
  hero.add(set);return set;
 };
 const stars=starLayer(points,colors,1.35),bright=starLayer(near,nearColors,2.08);
 function makeGlow(){
  const tex=document.createElement('canvas');tex.width=tex.height=64;
  const ctx=tex.getContext('2d');
  const g=ctx.createRadialGradient(32,32,0,32,32,31);
  g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.25,'rgba(174,224,255,.64)');g.addColorStop(1,'rgba(91,169,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(tex);
 }
 const px={x:0,y:0},sm={x:0,y:0};let w=0,h=0,raf=0,last=0,clock=0,started=false;
 function p(x,y,d,out){return out.set(x*d*Math.tan(camera.fov*Math.PI/360)*camera.aspect,y*d*Math.tan(camera.fov*Math.PI/360),-d);}
 function fit(){
  const a=canvas.clientWidth,b=canvas.clientHeight;if(!a||!b)return false;
  if(a===w&&b===h)return true;
  w=a;h=b;camera.aspect=w/h;camera.updateProjectionMatrix();gl.setSize(w,h,false);return true;
 }
 function live(){return !reduced.matches&&!document.hidden&&document.body.dataset.view==='lobby';}
 function draw(now){
  raf=0;
  if(document.body.dataset.view!=='lobby'||document.hidden||!fit())return;
  if(live()&&last&&now-last<27){raf=requestAnimationFrame(draw);return;}
  const d=last?Math.min(70,now-last):16;last=now;
  if(live()){clock+=d*.001;sm.x+=(px.x-sm.x)*.062;sm.y+=(px.y-sm.y)*.062;}else{clock=0;sm.x=0;sm.y=0;}
  const mt=w<760;
  const drift=live()?Math.sin(clock*.22):0;
  planet.group.rotation.set(.46+Math.sin(clock*.21)*.012,-.08+clock*.006,.50+Math.cos(clock*.19)*.022,'ZXY');
  p((mt?.76:.52)+drift*.023+sm.x*.041,(mt?.55:.20)+sm.y*.028,2100,planet.group.position);
  planet.group.scale.setScalar(mt?320:477);
  planet.uniforms.uTime.value=clock*.84;
  stars.rotation.y=clock*.003+sm.x*.022;stars.rotation.x=sm.y*.016;bright.rotation.y=-clock*.005-sm.x*.046;bright.rotation.x=-sm.y*.026;
  shipGroup.visible=!mt||w>420;
  p((mt?.68:.46)+drift*.165+sm.x*.087,(mt?-.05:-.38)+Math.sin(clock*.46)*.039+sm.y*.052,865,view);
  shipGroup.position.copy(view);shipGroup.rotation.set(Math.sin(clock*.27)*.10,Math.cos(clock*.19)*.11,Math.sin(clock*.54)*.056);
  flareMat.opacity=.59+Math.sin(clock*3.6)*.082;
  gl.render(hero,camera);
  if(!started){started=true;document.body.dataset.heroScene='ready';}
  if(live())raf=requestAnimationFrame(draw);
 }
 function request(){
  if(raf)cancelAnimationFrame(raf);
  if(document.body.dataset.view==='lobby'&&!document.hidden)raf=requestAnimationFrame(draw);
 }
 function onMouse(e){if(pointerOK.matches&&!reduced.matches){px.x=(e.clientX/Math.max(1,w)-.5)*2;px.y=(e.clientY/Math.max(1,h)-.5)*-2;}}
 window.addEventListener('pointermove',onMouse,{passive:true});
 window.addEventListener('pointerout',e=>{if(!e.relatedTarget){px.x=0;px.y=0;}},{passive:true});
 window.addEventListener('resize',request,{passive:true});document.addEventListener('visibilitychange',request);
 reduced.addEventListener('change',request);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();document.body.dataset.heroScene='fallback';if(raf)cancelAnimationFrame(raf);raf=0;});
 canvas.addEventListener('webglcontextrestored',()=>{started=false;request();});
 request();
}
if(!wantsDuel)initLobbyCinema();
