import * as T from './planet-gallery/vendor/three.module.min.js';

const VERT=`
varying vec3 local;
varying vec3 norm;
varying vec3 world;
void main(){
 local=normalize(position);
 norm=normalize(mat3(modelMatrix)*normal);
 world=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const FRAG=`
precision highp float;
uniform int kind;
uniform vec3 solarPos;
varying vec3 local;
varying vec3 norm;
varying vec3 world;
float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.21,.31));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fb(vec3 p){return .55*noise(p)+.26*noise(p*2.04+5.)+.12*noise(p*4.17-7.)+.07*noise(p*8.34+12.);}
float craters(vec3 p){
 vec3 i=floor(p);
 float d=3.;
 for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
  vec3 k=i+vec3(float(x),float(y),float(z));
  vec3 c=k+vec3(hash(k+5.),hash(k-8.),hash(k+44.));
  d=min(d,length(c-p));
 }
 return smoothstep(.22,.29,d)-smoothstep(.29,.40,d)-.28*(1.-smoothstep(.05,.26,d));
}
void main(){
 vec3 p=normalize(local);
 vec3 n=normalize(norm), v=normalize(cameraPosition-world);
 float lit=dot(n,normalize(solarPos-world));
 float light=.19+.78*max(0.,lit)+.16*smoothstep(-.28,.10,lit);
 float rim=pow(1.-max(0.,dot(n,v)),3.);
 float m=fb(p*5.), f=fb(p*20.+m*2.);
 vec3 col, air=vec3(0.);
 if(kind==0){
   float grain=fb(p*41.+m*7.);
   col=mix(vec3(.74,.09,.01),vec3(1.,.81,.31),clamp(grain+.3*m,0.,1.));
   col+=vec3(.25,.1,.03)*pow(smoothstep(.41,.72,noise(p*140.)),2.);
   gl_FragColor=vec4(col*(.84+.16*dot(n,v)),1.);return;
 }else if(kind==1){
   float cr=craters(p*13.)+.45*craters(p*29.+5.);
   col=mix(vec3(.32,.30,.29),vec3(.76,.69,.61),clamp(f+.34*cr,0.,1.));
 }else if(kind==2){
   float sw=fb(p*vec3(4.,9.,4.)+m*3.);
   col=mix(vec3(.57,.32,.12),vec3(1.,.88,.61),.26+.69*sw);
   air=vec3(.95,.61,.32)*.26;
 }else if(kind==3){
   float shore=fb(p*3.1+vec3(2.,9.5,-3.))+ .18*fb(p*10.+4.);
   float land=smoothstep(.596,.632,shore);
   float cloud=smoothstep(.54,.73,fb(p*vec3(7.,12.,7.)+vec3(m*3.,3.,f*2.)));
   vec3 sea=mix(vec3(.025,.09,.23),vec3(.11,.44,.65),smoothstep(.42,.74,f)*.8);
   vec3 rock=mix(vec3(.12,.29,.15),vec3(.58,.49,.25),smoothstep(.39,.75,f));
   col=mix(sea,rock,land);
   col=mix(col,vec3(.92,.96,.97),max(cloud*.88,smoothstep(.85,.98,abs(p.y)+m*.08)));
   air=vec3(.18,.61,1.)*.56;
 }else if(kind==4){
   float pole=smoothstep(.91,.985,abs(p.y)+.095*m);
   col=mix(vec3(.34,.13,.10),vec3(.80,.39,.20),smoothstep(.22,.75,m+.23*f));
   col=mix(col,vec3(.92,.86,.77),pole*.82);
   air=vec3(.93,.37,.11)*.19;
 }else if(kind==5||kind==6){
   float band=.5+.5*sin(p.y*(kind==5?33.:40.)+1.9*m+.38*sin(p.y*72.));
   band=.55*band+.30*f+.15*noise(p*95.);
   col=kind==5?mix(vec3(.43,.24,.18),vec3(.97,.85,.66),band):mix(vec3(.61,.44,.27),vec3(.98,.89,.65),band);
   float oval=length((p-vec3(.936,-.24,.255))*vec3(3.,13.,5.));
   if(kind==5)col=mix(col,mix(vec3(.61,.24,.13),vec3(.91,.56,.36),.5+.5*sin(oval*17.+f)),1.-smoothstep(.34,1.1,oval));
   air=kind==5?vec3(.60,.38,.28)*.19:vec3(.81,.65,.35)*.24;
 }else{
   float cloud=.5+.5*sin(p.y*16.+m*1.9);
   col=kind==7?mix(vec3(.25,.58,.64),vec3(.55,.84,.83),.41+.31*cloud):mix(vec3(.10,.27,.55),vec3(.34,.57,.86),.35+.43*m+.16*cloud);
   col=mix(col,vec3(.72,.89,.98),smoothstep(.65,.82,fb(p*vec3(9.,25.,9.)))*.36);
   air=kind==7?vec3(.34,.88,.94)*.38:vec3(.32,.59,1.)*.46;
 }
 gl_FragColor=vec4(col*light+air*rim*(.28+.72*smoothstep(-.45,.55,lit)),1.);
}`;
const RING_FRAG=`
precision mediump float;
uniform float inner;
uniform float outer;
uniform vec3 tint;
uniform float strength;
varying vec3 local;
varying vec3 world;
void main(){
 float r=length(local.xy);
 float x=(r-inner)/(outer-inner);
 float lines=.47+.18*sin(x*89.)+.12*sin(x*237.)+.085*sin(x*493.);
 float gap=smoothstep(.015,.043,abs(x-.65));
 float alpha=strength*lines*gap*smoothstep(0.,.037,x)*(1.-smoothstep(.95,1.,x));
 vec3 origin=world-vec3(0.,0.,0.);
 gl_FragColor=vec4(tint*(.81+.14*sin(x*22.)),alpha);
}`;
const RING_VERT=`
 varying vec3 local;
 varying vec3 world;
 void main(){local=position;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const ORIGIN=new T.Vector3();
const rand=(()=>{let a=743739;return ()=>{a=(Math.imul(1664525,a)+1013904223)>>>0;return a/4294967296;}})();
const coords=(r,y,theta)=>new T.Vector3(r*Math.cos(theta),y,r*Math.sin(theta));
const TAU=Math.PI*2;
const clamp=T.MathUtils.clamp;

function circle(r){
 const pts=Array.from({length:181},(_,i)=>coords(r,0,i/180*TAU));
 return new T.BufferGeometry().setFromPoints(pts);
}

function stars(count,r,opacity,size){
 const p=[],c=[];
 for(let i=0;i<count;i++){
   const y=rand()*2-1, theta=rand()*TAU, q=r*Math.sqrt(1-y*y), z=.57+rand()*.43;
   p.push(q*Math.cos(theta),r*y,q*Math.sin(theta));c.push(z,z*(.87+rand()*.13),z*(.88+rand()*.12));
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 return new T.Points(g,new T.PointsMaterial({size,sizeAttenuation:false,transparent:true,opacity,vertexColors:true,depthWrite:false}));
}

function belt(){
 const p=[];
 for(let i=0;i<630;i++){
  const v=coords(24.7+rand()*3.,(rand()-.5)*.95,rand()*TAU);p.push(v.x,v.y,v.z);
 }
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
 return new T.Points(g,new T.PointsMaterial({size:1.3,sizeAttenuation:false,color:0xa99986,transparent:true,opacity:.37,depthWrite:false}));
}

function glow(radius){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');const g=ctx.createRadialGradient(64,64,0,64,64,63);
 g.addColorStop(0,'#ffdb8bf5');g.addColorStop(.27,'#ff8a39e0');g.addColorStop(.45,'#fd5a255a');g.addColorStop(.66,'#ef633522');g.addColorStop(1,'#f75d1c00');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.scale.setScalar(radius*5.2);return s;
}

function ring(radius,kind){
 const a=radius*(kind===6?1.28:1.77), b=radius*(kind===6?2.18:1.87);
 const m=new T.ShaderMaterial({vertexShader:RING_VERT,fragmentShader:RING_FRAG,transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{inner:{value:a},outer:{value:b},tint:{value:new T.Vector3(.87,.763,.59)},strength:{value:kind===6?1.25:.28}}});
 const mesh=new T.Mesh(new T.RingGeometry(a,b,158),m);mesh.rotation.x=-Math.PI/2;return mesh;
}

export function createSolarScene(view,bodies,labels,choose){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.domElement.setAttribute('aria-hidden','true');view.prepend(renderer.domElement);
 const scene=new T.Scene();scene.add(stars(1900,260,.61,1.2),stars(310,276,.79,1.7),belt());
 const camera=new T.PerspectiveCamera(43,1,.12,690);const ray=new T.Raycaster();
 const target=new T.Vector3(), idealTarget=new T.Vector3();
 const overview={theta:.08,phi:.67,dist:124};
 let pose={...overview}, ideal={...overview}, selected=-1, frame=0, last=0, travelTime=0, travelDuration=0, travelStart=null, distanceScale=1;
 let shiftX=0, shiftY=0;
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
 const meshList=[], positions=[];
 const units=new T.SphereGeometry(1,56,36);
 const markerBubble=new T.SphereGeometry(1,12,8);
 for(const [i,p] of bodies.entries()){
   const pos=coords(p.orbit,0,p.angle);positions.push(pos);
   if(i>0)scene.add(new T.LineLoop(circle(p.orbit),new T.LineBasicMaterial({color:i<5?0x7489bb:0x6077a2,transparent:true,opacity:i<5?.32:.22,depthWrite:false})));
   const group=new T.Group(); group.position.copy(pos);group.rotation.z=-p.tilt*Math.PI/180;
   const mat=new T.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:{kind:{value:i},solarPos:{value:ORIGIN}}});
   const sphere=new T.Mesh(units,mat);sphere.scale.setScalar(p.radius);sphere.rotation.y=i===5?3.05:i*.19;
   group.add(sphere);
   if(i===6||i===7)group.add(ring(p.radius,i));
   if(i===0)scene.add(glow(p.radius));
   scene.add(group);
   const bubble=new T.Mesh(markerBubble,new T.MeshBasicMaterial({visible:false}));bubble.position.copy(pos);bubble.scale.setScalar(Math.max(p.radius*1.18,1.55));bubble.userData.body=i;meshList.push(bubble);scene.add(bubble);
 }
 const viewPoint=new T.Vector3();
 function zoomBase(){return overview.dist*Math.max(1,.88/(view.clientWidth/view.clientHeight||1));}
 function resize(){
   if(!view.clientWidth||!view.clientHeight)return;
   const a=view.clientWidth/view.clientHeight;
   camera.aspect=a;camera.updateProjectionMatrix();renderer.setSize(view.clientWidth,view.clientHeight,false);
   if(selected<0&&Math.abs(ideal.dist-overview.dist*distanceScale)<1){distanceScale=zoomBase()/overview.dist;ideal.dist=zoomBase();}
 }
 const observer=new ResizeObserver(resize);observer.observe(view);
 function tick(now){
   frame=requestAnimationFrame(tick);const dt=Math.min((now-(last||now))/1000,.055);last=now;
   if(travelStart){
     const p=clamp((now-travelTime)/travelDuration,0,1);
     const u=p*p*p*(p*(p*6.-15.)+10.);
     target.lerpVectors(travelStart.target,idealTarget,u);
     pose.theta=T.MathUtils.lerp(travelStart.theta,ideal.theta,u)+Math.sin(p*Math.PI)*.25;
     pose.phi=T.MathUtils.lerp(travelStart.phi,ideal.phi,u)-Math.sin(p*Math.PI)*.13;
     pose.dist=T.MathUtils.lerp(travelStart.dist,ideal.dist,u)+Math.sin(p*Math.PI)*Math.min(12,ideal.dist*.25);
     if(p===1)travelStart=null;
   } else {
     const k=1-Math.exp(-dt*18);
     target.lerp(idealTarget,k);
     for(const id of ['theta','phi','dist'])pose[id]+= (ideal[id]-pose[id])*k;
   }
   camera.position.set(target.x+pose.dist*Math.sin(pose.phi)*Math.cos(pose.theta),target.y+pose.dist*Math.cos(pose.phi),target.z+pose.dist*Math.sin(pose.phi)*Math.sin(pose.theta));camera.lookAt(target);camera.updateMatrixWorld();
   const w=view.clientWidth,h=view.clientHeight;
   const narrow=w<=760;
   const k=reduce.matches?1:1-Math.exp(-dt*6);
   shiftX+=((selected>=0&&!narrow?w*.095:0)-shiftX)*k;
   shiftY+=((selected>=0&&narrow?h*.12:0)-shiftY)*k;
   camera.setViewOffset(w,h,shiftX,shiftY,w,h);
   renderer.render(scene,camera);
   labels.forEach((l,i)=>{
      if(selected>=0){l.hidden=true;return;}
      viewPoint.copy(positions[i]);viewPoint.y+=bodies[i].radius+1.2;viewPoint.project(camera);
      l.hidden=viewPoint.z>1||viewPoint.z< -1||Math.abs(viewPoint.x)>.91||Math.abs(viewPoint.y)>.9;
      if(!l.hidden)l.style.transform='translate('+((viewPoint.x*.5+.5)*w)+'px,'+((.5-viewPoint.y*.5)*h)+'px) translate(-50%,-100%)';
   });
 }
 function focus(i){
    selected=i;
    const p=i>=0?bodies[i]:null;
    idealTarget.copy(i>=0?positions[i]:ORIGIN);
    let theta=p?(i===0?-.3:p.angle+2.42):overview.theta;
    // Pick the shortest turn while preserving the unbounded drag angle.
    theta=pose.theta+((theta-pose.theta+Math.PI)%TAU+TAU)%TAU-Math.PI;
    ideal={theta,phi:p?(i===6?1.05:1.13):overview.phi,dist:p?Math.max(5.7,p.radius*(i===6?8.2:6.8))*Math.max(1,(i===6?.76:.55)/(view.clientWidth/view.clientHeight||1)):zoomBase()};
    distanceScale=zoomBase()/overview.dist;
    if(reduce.matches){target.copy(idealTarget);pose={...ideal};travelStart=null;}
    else{travelStart={...pose,target:target.clone()};travelTime=performance.now();travelDuration=i>=0?1250:970;}
 }
 function zoom(f){travelStart=null;ideal.dist=clamp(ideal.dist*f,selected<0?10:bodies[selected].radius*(selected===6?2.8:2.15),selected<0?Math.max(245,zoomBase()*1.5):Math.max(26,bodies[selected].radius*19));}
 function drag(dx,dy){travelStart=null;ideal.theta-=dx*.0065;ideal.phi=clamp(ideal.phi-dy*.0065,.13,Math.PI-.13);}
 const pointers=new Map();
 let start=null, pinch=null,moved=false;
 const canvas=renderer.domElement;
 function trackPinch(){
    const [a,b]=pointers.values();
    if(!a||!b){pinch=null;return;}
    const next=Math.hypot(a.x-b.x,a.y-b.y);
    if(pinch&&next>4)zoom(pinch/next);
    pinch=next;
 }
 canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.pointerType==='mouse')return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){start={x:e.clientX,y:e.clientY};moved=false;}else{moved=true;trackPinch();}
    view.classList.add('is-dragging');
 });
 canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>1){trackPinch();return;}
    if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>4)moved=true;
    if(moved)drag(e.clientX-p.x,e.clientY-p.y);
 });
 function end(e,canPick){
    if(canPick&&pointers.size===1&&!moved&&selected<0){
      const box=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height),camera);
      const hit=ray.intersectObjects(meshList,false)[0];if(hit)choose(hit.object.userData.body);
    }
    pointers.delete(e.pointerId);pinch=null;if(!pointers.size){view.classList.remove('is-dragging');start=null;}
 }
 canvas.addEventListener('pointerup',e=>end(e,true));canvas.addEventListener('pointercancel',e=>end(e,false));canvas.addEventListener('lostpointercapture',e=>end(e,false));
 view.addEventListener('wheel',e=>{if(e.ctrlKey)return;e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-150,150)*.0025));},{passive:false});
 view.addEventListener('keydown',e=>{
    if(e.target!==view)return;
    const ops={ArrowLeft:()=>drag(-28,0),ArrowRight:()=>drag(28,0),ArrowUp:()=>drag(0,-28),ArrowDown:()=>drag(0,28),'+':()=>zoom(.8),'=':()=>zoom(.8),'-':()=>zoom(1.25),Home:()=>choose(-1)};
    if(ops[e.key]){e.preventDefault();ops[e.key]();}
 });
 return {zoom,focus,resume(){if(!frame){resize();last=0;frame=requestAnimationFrame(tick);}},pause(){cancelAnimationFrame(frame);frame=0;}};
}
