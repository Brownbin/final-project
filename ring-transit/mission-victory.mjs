import * as T from './vendor/three.module.min.js';
import {artMesh} from './visual-assets.mjs';

export const VICTORY_DURATION=5.45;
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
const wrap=(n,d)=>((n%d)+d)%d;
const TAU=Math.PI*2;
const SKY=['#d3ecff','#9be7f8','#a4baff','#fff1d4'];
const statusText={
 transit:['WARP CORRIDOR','WARP CORRIDOR · TRANSITING'],
 crossing:['TRANSIT CONFIRMED','SATURN RINGS CROSSED'],
 quiet:['FLIGHT COMPLETE','STELLAR TRANSIT · COMPLETE']
};
export function victoryCue(t) {
 return {stage:t<2.52?'transit':t<4.52?'crossing':'quiet',
  enter:smooth(0,.26,t),warp:1-smooth(2.31,3.27,t),sky:smooth(2.26,3.20,t),
  pull:smooth(2.88,5.24,t),ship:smooth(2.82,3.20,t),dimmer:.57*smooth(4.96,VICTORY_DURATION,t)};
}
function seeded(n) {
 return ()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296;
}
function seeds() {
 const rnd=seeded(672233);
 return Array.from({length:680},()=>({a:rnd()*TAU,z:rnd()*20,r:.57+rnd()*.85,
  x:rnd(),y:rnd(),s:rnd(),f:rnd(),k:Math.floor(rnd()*SKY.length)}));
}
function stars(ctx,w,h,t,c,particles) {
 const x=w*.51,y=h*.43;
 ctx.globalAlpha=c.sky;
 const grad=ctx.createRadialGradient(x,y,0,x,y,w*.76);
 grad.addColorStop(0,'#142a44');grad.addColorStop(.46,'#0c2034');grad.addColorStop(1,'#030711');
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 const m=Math.min(w,h), drift=lerp(38,0,c.pull);
 ctx.globalCompositeOperation='screen';
 for(let i=0;i<4;i++){
  const sx=w*(.15+i*.19)+drift*.39, sy=h*(.63-i*.099)+Math.sin(i*1.39)*h*.074;
  const sm=m*(.29+i*.05),g=ctx.createRadialGradient(sx,sy,0,sx,sy,sm);
  g.addColorStop(0,i%2?'rgba(58,90,182,.14)':'rgba(44,119,150,.19)');
  g.addColorStop(.49,'rgba(37,74,127,.10)');g.addColorStop(1,'rgba(10,20,43,0)');
  ctx.globalAlpha=c.sky;ctx.fillStyle=g;ctx.fillRect(sx-sm,sy-sm,sm*2,sm*2);
 }
 ctx.globalCompositeOperation='source-over';
 for(const p of particles){
  const sx=wrap(p.x*w+drift*(p.s+.12),w), sy=wrap(p.y*h-.35*drift*p.s,h);
  const opacity=.16+.56*p.f+.14*Math.sin(p.a+t*.78);
  ctx.globalAlpha=c.sky*opacity;
  ctx.fillStyle=SKY[p.k];const size=.30+p.s**6*1.34;
  ctx.fillRect(sx,sy,size,size);
  if(p.s>.988){ctx.globalAlpha*=.40;ctx.fillRect(sx-2,sy+.3,size+4,.68);ctx.fillRect(sx+.3,sy-2,.68,size+4);}
 }
 ctx.globalAlpha=1;
}
function tunnel(ctx,w,h,t,c,particles) {
 const qt=Math.min(t,3.0),m=Math.min(w,h), power=smooth(0,.91,qt);
 const bendX=m*(.04*Math.sin(1.1*qt)-.025),bendY=m*.067*Math.sin(.83+qt*1.08);
 const cx=w*.5+bendX,cy=h*.48+bendY;
 const back=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.hypot(w,h)*.62);
 back.addColorStop(0,'#033453');back.addColorStop(.20,'#071a57');back.addColorStop(.42,'#0c235e');back.addColorStop(.72,'#07122f');back.addColorStop(1,'#030713');
 ctx.globalAlpha=c.warp;ctx.fillStyle=back;ctx.fillRect(0,0,w,h);
 ctx.globalCompositeOperation='screen';
 // Depth-sorted tube ribs use the same bent vanishing point as the streaks.
 const rings=Array.from({length:22},(_,i)=>1.25+wrap(i*1.13-qt*(5.6+power*2.5),24.86)).sort((a,b)=>b-a);
 for(const z of rings){
  const d=1/(z*.64+1), radius=m*(2.25*d), twist=qt*.18+z*.143;
  if(radius>Math.max(w,h)*1.22)continue;
  const x=cx+d*bendX*2,y=cy+d*bendY*1.37;
  for(let layer=0;layer<3;layer++){
   ctx.beginPath();
   const offset=layer*2.12;
   for(let i=0;i<=47;i++){
    const a=offset+i/47*(TAU/3+.28);
    const r=radius*(1+.07*Math.cos(a*3+twist)+.047*Math.sin(a*5+twist*2)+.028*layer);
    const px=x+Math.cos(a+twist)*r,py=y+Math.sin(a+twist)*r*.79;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
   }
   ctx.strokeStyle=layer===2?'#7088ee':layer===1?'#35aae8':'#5cddfc';
   ctx.globalAlpha=c.warp*Math.min(.36,.057+4.08*d*d)*(.54+.46*Math.cos(z*.44+offset+qt));
   ctx.lineWidth=Math.max(.6,3.6*d);ctx.stroke();
  }
 }
 // Incoming stars project down the moving tunnel in perspective. Their gaps remain seeded.
 for(const p of particles){
  const z=.69+wrap(p.z-qt*(6.7+power*3.4),20.0);
  const tail=1.05+p.f*(2.7+power*4.6);const d=1/(z*.7+.84), d2=1/((z+tail)*.7+.84);
  const a=p.a+.31*qt+z*.031, ca=Math.cos(a),sa=Math.sin(a);
  const rr=m*p.r*2.1;
  const x=cx+(ca*rr+bendX*1.74)*d,y=cy+(sa*rr*.79+bendY)*d;
  if(x<-w*.5||x>w*1.5||y<-h*.5||y>h*1.5)continue;
  ctx.strokeStyle=SKY[p.k];ctx.lineWidth=.38+(d**1.3)*p.s*3.25;
  ctx.globalAlpha=c.warp*(.045+p.s*.76)*Math.min(1,4.9*d);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(cx+(ca*rr+bendX*1.74)*d2,cy+(sa*rr*.79+bendY)*d2);ctx.stroke();
 }
 const shine=Math.max(0,1-Math.abs(t-2.73)/.62),r=m*(.17+.85*shine*shine);
 const core=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
 core.addColorStop(0,'rgba(218,249,255,.86)');core.addColorStop(.16,'rgba(91,201,255,.57)');core.addColorStop(.57,'rgba(85,144,252,.18)');core.addColorStop(1,'rgba(45,78,181,0)');
 ctx.globalAlpha=.16*c.warp+.68*shine;ctx.fillStyle=core;ctx.fillRect(cx-r,cy-r,r*2,r*2);
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
function createShipShot(canvas) {
 let renderer;
 try{
  const options={alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'};
  const context=canvas.getContext('webgl2',options);
  if(!context)return null;
  renderer=new T.WebGLRenderer({canvas,context,...options});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.44;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,3,3600);
  const ship=new T.Group();
  const model=artMesh(T,'player');ship.add(model);
  const fill=new T.HemisphereLight(0xc1e6ff,0x485695,2.28);scene.add(fill);
  const key=new T.DirectionalLight(0xe0f4ff,4.2);key.position.set(-74,114,-98);scene.add(key);
  const rim=new T.DirectionalLight(0x88beff,5.6);rim.position.set(66,35,115);scene.add(rim);
  const glow=new T.PointLight(0x4eb3ff,62000,450,2);glow.position.set(0,14,-128);ship.add(glow);
  const plumeMat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   uniforms:{tick:{value:0}},
   vertexShader:'varying vec2 ribbonUV; void main(){ribbonUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 ribbonUV;uniform float tick;
    void main(){float d=abs(ribbonUV.x-.5)*2.;float t=ribbonUV.y;
    float col=exp(-4.7*d*d)*(1.-pow(t,.61));
    float wave=.82+.18*sin(tick*22.-t*26.5+d*4.2);
    vec3 blue=mix(vec3(.25,.55,1.),vec3(.78,.99,1.),pow(max(0.,1.-d),4.)*(1.-t));
    gl_FragColor=vec4(blue,min(.84,col*wave));}`
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-6,0,0,6,0,0,-1.2,0,-103,1.2,0,-103],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,1,2,2,1,3]);
  for(const [x,z,k] of [[-32,-95,1],[32,-95,1],[-14,-86,.7],[14,-86,.7]]){
   for(const rot of [0,Math.PI*.5,Math.PI*.25,-Math.PI*.25]){
    const mesh=new T.Mesh(g,plumeMat);mesh.position.set(x,0,z);mesh.rotation.z=rot;mesh.scale.set(k,k,k);ship.add(mesh);
   }
  }
  scene.add(ship);
  return {
   draw(w,h,dpr,t,cue){
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.fov=36+8*Math.max(0,.82-camera.aspect);camera.updateProjectionMatrix();
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
     renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
    }
    const p=cue.pull,z=lerp(0,480,p),ss=Math.sin(p*Math.PI*.88);
    ship.position.set(lerp(-6,62,p),lerp(-7,68,p),z);ship.rotation.set(lerp(.065,-.13,p),lerp(.12,.29,p),lerp(-.11,.16,p));
    camera.position.set(lerp(99,183,p),lerp(69,81,p),lerp(-240,-444,p));
    camera.lookAt(-9-118*ss,lerp(2,55,p),z*.67);
    plumeMat.uniforms.tick.value=t;renderer.render(scene,camera);
   },
   dispose(){g.dispose();plumeMat.dispose();renderer.dispose();}
  };
 }catch(_){renderer?.dispose();return null;}
}
// A reduced polygon projection of the same twin-nacelle profile for a lost/blocked cinematic GPU context.
function fallbackShip(ctx,w,h,c,t) {
 const m=Math.min(w,h),p=c.pull,s=m*lerp(.175,.042,p),x=w*(.52+.17*p),y=h*(.53-.19*p);
 ctx.save();ctx.globalAlpha=c.ship;ctx.translate(x,y);ctx.rotate(lerp(-.46,-.75,p));ctx.scale(s,s);
 const line=(pts,fill,edge='#7198be')=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=.014;ctx.stroke();};
 for(const k of [-1,1]){
  const plume=ctx.createLinearGradient(0,.62,0,2.18);
  plume.addColorStop(0,'#c4feff');plume.addColorStop(.27,'#4d9bffb0');plume.addColorStop(1,'#2879ed00');
  ctx.globalAlpha=c.ship*(.85+.14*Math.sin(t*19));line([[.42*k-.095,.54],[.42*k+.095,.52],[.42*k+.030,2.05],[.42*k-.030,2.12]],plume,'#00000000');
  ctx.globalAlpha=c.ship;line([[k*.12,-.32],[k*.84,.48],[k*.77,.71],[k*.35,.49],[k*.16,.78]],'#192d49');
  line([[k*.35,-.61],[k*.55,-.39],[k*.55,.68],[k*.46,.78],[k*.34,.71],[k*.29,-.29]],'#2e5372');
  line([[k*.36,-.56],[k*.43,-.40],[k*.44,.62],[k*.35,.64]],'#52758c');
  line([[k*.36,.67],[k*.50,.64],[k*.49,.77],[k*.39,.80]],'#69d9fa');
 }
 line([[0,-1.03],[.13,-.71],[.25,.04],[.17,.71],[.07,.83],[-.15,.80],[-.21,.57],[-.19,-.22],[-.10,-.73]],'#33536a');
 line([[0,-.95],[.071,-.68],[.11,-.27],[.055,.45],[-.10,.65],[-.15,.49],[-.107,-.28]],'#65839a');
 line([[-.05,-.45],[.075,-.48],[.104,-.28],[.04,-.14],[-.059,-.18]],'#142942','#65a2c4');
 ctx.restore();
}
function makeOverlay(doc) {
 const host=doc.createElement('div');host.className='victory-cinema';
 host.innerHTML='<canvas class="victory-space" aria-hidden="true"></canvas><canvas class="victory-model" aria-hidden="true"></canvas><div class="victory-vignette" aria-hidden="true"></div><div class="victory-heading"><span></span><strong role="status"></strong></div><div class="victory-footer" aria-hidden="true"><span>VT–08&nbsp; / &nbsp;EXPEDITION MISSION</span><i></i></div>';
 return {host,space:host.querySelector('.victory-space'),model:host.querySelector('.victory-model'),
  title:host.querySelector('.victory-heading span'),label:host.querySelector('.victory-heading strong'),line:host.querySelector('.victory-footer i')};
}
export function createVictorySequence({root,skipButton}={}) {
 if(!root)throw new TypeError('Victory sequence needs a root element');
 const doc=root.ownerDocument,win=doc.defaultView;
 const ui=makeOverlay(doc),p=seeds();let run=null,shipShot=undefined;
 const lost=e=>{e.preventDefault();shipShot?.dispose();shipShot=null;ui.model.style.opacity=0;};
 ui.model.addEventListener('webglcontextlost',lost);
 function finish(outcome){
  if(!run)return;
  const current=run;run=null;
  win.cancelAnimationFrame(current.raf);win.clearTimeout(current.timer);
  doc.removeEventListener('keydown',current.key);skipButton?.removeEventListener('click',current.click);
  if(skipButton)skipButton.hidden=current.skipWasHidden;
  ui.host.remove();
  current.resolve(outcome);
 }
 function frame(now){
  if(!run)return;
  const t=Math.min((now-run.started)/1000,VICTORY_DURATION),cue=victoryCue(t);
  if(t>=VICTORY_DURATION){finish('finished');return;}
  const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight),dpr=Math.min(win.devicePixelRatio||1,1.45,1600/w);
  const cw=Math.max(1,Math.floor(w*dpr)),ch=Math.max(1,Math.floor(h*dpr));const ctx=run.ctx;
  if(ui.space.width!==cw||ui.space.height!==ch){ui.space.width=cw;ui.space.height=ch;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle='#030711';ctx.fillRect(0,0,w,h);
  if(cue.sky>0)stars(ctx,w,h,t,cue,p);
  if(cue.warp>0)tunnel(ctx,w,h,t,cue,p);
  if(cue.ship>0){
   if(shipShot===undefined)shipShot=createShipShot(ui.model);
   if(shipShot){
    try{shipShot.draw(w,h,dpr,t,cue);ui.model.style.opacity=cue.ship;}
    catch(_){shipShot.dispose();shipShot=null;ui.model.style.opacity=0;}
   }
   if(!shipShot)fallbackShip(ctx,w,h,cue,t);
  }
  if(run.stage!==cue.stage){run.stage=cue.stage;const [key,label]=statusText[cue.stage];ui.title.textContent=key;ui.label.textContent=label;}
  ui.host.style.opacity=cue.enter*(1-cue.dimmer);ui.line.style.transform=`scaleX(${t/VICTORY_DURATION})`;
  run.raf=win.requestAnimationFrame(frame);
 }
 function play({reducedMotion=false}={}){
  if(run)finish('cancelled');
  if(reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return Promise.resolve('reduced');
  const ctx=ui.space.getContext('2d');if(!ctx)return Promise.resolve('unavailable');
  return new Promise(resolve=>{
   const current={resolve,ctx,started:win.performance.now(),stage:'',skipWasHidden:skipButton?.hidden};
   current.click=()=>finish('skipped');
   current.key=e=>{if(e.key==='Escape'||e.code==='Escape'){e.preventDefault();finish('skipped');}};
   run=current;ui.host.style.opacity=0;ui.model.style.opacity=0;root.append(ui.host);
   if(skipButton){skipButton.hidden=false;skipButton.addEventListener('click',current.click);skipButton.focus({preventScroll:true});}
   doc.addEventListener('keydown',current.key);
   current.raf=win.requestAnimationFrame(frame);current.timer=win.setTimeout(()=>finish('finished'),VICTORY_DURATION*1000+280);
  });
 }
 return {play,cancel:()=>finish('cancelled'),dispose(){finish('cancelled');shipShot?.dispose();shipShot=null;ui.model.removeEventListener('webglcontextlost',lost);}};
}
