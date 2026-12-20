import { vec } from './night-sky-model.js';
const R=Math.PI/180;
const between=(x,a,b)=>Math.min(b,Math.max(a,x));
const azmod=x=>(x%360+360)%360;
const lerp=(a,b,v)=>a+(b-a)*v;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const color=(a,b,f)=>'rgb('+a.map((x,i)=>Math.round(lerp(x,b[i],f))).join(',')+')';
const compass=['N','NE','E','SE','S','SW','W','NW'];
export const bearing=a=>compass[Math.round(azmod(a)/45)%8];

export function makeNightView(view,pick,onPose){
 const canvas=view.querySelector('canvas'), ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas 2D unavailable');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let W=0,H=0,D=1,raf=0,last=0,updated=0,dirty=true,visible=[],sunAlt=0,overlay=false,selected=null,hits=[];
 const initial={az:180,alt:27,fov:76};
 let pose={...initial},goal={...initial};
 function resize(){
   W=view.clientWidth;H=view.clientHeight;
   if(!W||!H)return;
   D=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);ctx.setTransform(D,0,0,D,0,0);dirty=true;
 }
 const observer=new ResizeObserver(resize);observer.observe(view);
 function aiming(az,alt=27){
   const z=((az-pose.az+180)%360+360)%360-180;
   goal.az=pose.az+z;goal.alt=between(alt,1,87);dirty=true;
 }
 function focus(item){aiming(item.az,between(item.alt,8,83));selected=item.id;dirty=true;}
 function reset(){aiming(initial.az,initial.alt);goal.fov=initial.fov;}
 function zoom(f){goal.fov=between(goal.fov*f,26,102);dirty=true;}
 function drag(dx,dy){
   const factor=goal.fov/Math.max(H,400)*1.18;
   goal.az-=dx*factor;goal.alt=between(goal.alt+dy*factor,0,88);dirty=true;
 }
 function draw(){
   if(!W||!H)return;
   const a=pose.az*R,p=pose.alt*R,mobile=W<=800;
   const f=H/2/Math.tan(pose.fov/2*R),X=W*.50,Y=H*(mobile?.46:.49);
   const forward=vec(pose.az,pose.alt),right=[Math.cos(a),0,-Math.sin(a)],up=[-Math.sin(a)*Math.sin(p),Math.cos(p),-Math.cos(a)*Math.sin(p)];
   const project=(v)=>{
      const z=dot(v,forward);if(z<.03)return null;
      return [X+f*dot(v,right)/z,Y-f*dot(v,up)/z];
   };
   const inside=(s,b=18)=>s&&s[0]>-b&&s[0]<W+b&&s[1]>-b&&s[1]<H+b;
   const horizon=Y+f*Math.tan(p);
   const sceneDamp=overlay?.2:1;
   const twi=between((sunAlt+18)/18,0,1)*sceneDamp,day=between((sunAlt+1)/22,0,1)*sceneDamp;
   const top=color([3,8,24],[46,105,167],day*.83+twi*.17);
   const edge=color([27,54,87],[208,193,164],day*.64+twi*.36);
   const fill=ctx.createLinearGradient(0,0,0,between(horizon,100,H*1.55));
   fill.addColorStop(0,top);fill.addColorStop(.64,color([11,25,51],[85,142,188],day*.84+twi*.16));fill.addColorStop(1,edge);
   ctx.fillStyle=fill;ctx.fillRect(0,0,W,H);
   if(horizon<H+10){
      const land=ctx.createLinearGradient(0,Math.max(0,horizon),0,Math.max(horizon+10,H));
      land.addColorStop(0,color([11,20,34],[33,58,72],day));land.addColorStop(1,'#060c19');
      ctx.fillStyle=land;ctx.fillRect(0,horizon,W,H-horizon);
      ctx.strokeStyle='rgba(163,188,221,.36)';ctx.lineWidth=1;ctx.strokeRect(0,horizon,W,.15);
   }
   // Real altitude guides and true compass azimuth, not simulated local topography.
   ctx.save();ctx.strokeStyle='rgba(182,204,238,.19)';ctx.lineWidth=.75;ctx.setLineDash([2,6]);
   for(const elev of [15,30,60]){
      ctx.beginPath();let open=false;
      for(let i=0;i<=360;i+=3){
        const v=project(vec(i,elev));
        if(!inside(v,60)){open=false;continue;}
        if(open)ctx.lineTo(v[0],v[1]);else ctx.moveTo(v[0],v[1]);open=true;
      }
      ctx.stroke();
   }
   ctx.setLineDash([]);
   ctx.font='700 10px "Public Sans Web",system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   for(let i=0;i<8;i++){
     const v=project(vec(i*45,1.8));
     if(!inside(v))continue;
     ctx.fillStyle='rgba(7,14,34,.74)';ctx.beginPath();ctx.roundRect(v[0]-17,v[1]-10,34,20,6);ctx.fill();
     ctx.fillStyle='#dcecff';ctx.fillText(compass[i],v[0],v[1]+.1);
   }
   ctx.restore();
   const direct=visible.filter(x=>x.alt>=0&&(sunAlt< -6||overlay||x.id==='Moon'||x.id==='Sun'));
   const labels=[];hits=[];
   function drawMoon(x,y,r,phase){
     ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.clip();
     ctx.fillStyle='#687184';ctx.fillRect(x-r,y-r,r*2,r*2);
     const offs=Math.cos(phase*R),sign=phase<180?1:-1;
     ctx.fillStyle='#f3ece0';ctx.beginPath();
     for(let i=0;i<=30;i++){
       const t=-Math.PI/2+i*Math.PI/30, yy=y+r*Math.sin(t),xx=x+sign*r*Math.cos(t);
       if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);
     }
     for(let i=30;i>=0;i--){
       const t=-Math.PI/2+i*Math.PI/30;
       ctx.lineTo(x+sign*offs*r*Math.cos(t),y+r*Math.sin(t));
     }
     ctx.closePath();ctx.fill();ctx.restore();
   }
   const maxScreenR=mobile?16:20;
   direct.sort((x,y)=>y.mag-x.mag);
   for(const o of direct){
      const s=project(o.direction);if(!inside(s,30))continue;
      const [x,y]=s, sun=o.id==='Sun',moon=o.id==='Moon', isFocus=o.id===selected;
      const highlight=isFocus||sun||moon||o.mag<.45;
      const radius=sun?maxScreenR:moon?maxScreenR*.6:o.body?2.8:between(3.1-o.mag*.52,.95,4.3);
      const alpha=sun||moon?1:overlay?Math.max(.58,between(1-o.mag*.1,.38,1)):between(1-o.mag*.11,.30,1);
      if(highlight||o.body){
        const halo=ctx.createRadialGradient(x,y,0,x,y,sun?radius*4:radius*3);
        halo.addColorStop(0,o.color+'b0');halo.addColorStop(.4,o.color+'35');halo.addColorStop(1,o.color+'00');
        ctx.fillStyle=halo;ctx.beginPath();ctx.arc(x,y,sun?radius*4:radius*3,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=alpha;
      if(moon)drawMoon(x,y,radius,o.phase);else{ctx.fillStyle=o.color;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();}
      ctx.globalAlpha=1;
      if(isFocus){ctx.strokeStyle='#7fb6ff';ctx.lineWidth=1.25;ctx.beginPath();ctx.arc(x,y,Math.max(radius+6,12),0,2*Math.PI);ctx.stroke();}
      hits.push({x,y,o,radius});
      if(isFocus||o.body||o.named&&o.mag<=1.75)labels.push({x,y,o,radius,isFocus});
   }
   ctx.font='700 '+(mobile?10:11)+'px "Public Sans Web",system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';
   labels.sort((a,b)=>Number(b.isFocus)-Number(a.isFocus)||a.o.mag-b.o.mag);
   const placed=[];
   for(const {x,y,o,radius,isFocus} of labels){
      const text=o.name,vx=x+radius+5,vy=y-6,width=ctx.measureText(text).width+9;
      if(vx+width>=W-2||vy<90||vy>H-55)continue;
      if(!isFocus&&placed.some(([px,py,pw])=>Math.abs(py-vy)<15&&vx<px+pw+6&&vx+width+6>px))continue;
      placed.push([vx,vy,width]);
      ctx.fillStyle='rgba(4,12,30,.76)';ctx.beginPath();ctx.roundRect(vx-2,vy-8,width,16,5);ctx.fill();
      ctx.fillStyle=isFocus?'#a9ccff':'#f1f6ff';ctx.fillText(text,vx+2,vy+.4);
   }
 }
 function loop(t){
   raf=requestAnimationFrame(loop);const dt=Math.min(.08,(t-(last||t))/1000);last=t;
   const k=reduce.matches?1:1-Math.exp(-dt*15);
   let moved=false;
   for(const key of ['az','alt','fov']){
      const diff=goal[key]-pose[key];if(Math.abs(diff)>.025){pose[key]+=diff*k;moved=true;}
   }
   if(dirty||moved){draw();dirty=false;}
   if((moved||!updated)&&t-updated>=100){updated=t;onPose(azmod(pose.az),pose.alt);}
 }
 const pointers=new Map();let start=null,pinch=null,moved=false;
 function pin(){
   const [a,b]=pointers.values();if(!a||!b){pinch=null;return;}
   const d=Math.hypot(a.x-b.x,a.y-b.y);
   if(pinch&&d>5)zoom(pinch/d);pinch=d;
 }
 canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){start={x:e.clientX,y:e.clientY};moved=false;}else{moved=true;pin();}
    view.classList.add('ns-grabbing');
 });
 canvas.addEventListener('pointermove',e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>1){pin();return;}
    if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>4)moved=true;
    if(moved)drag(e.clientX-prev.x,e.clientY-prev.y);
 });
 function end(e,picking){
    if(picking&&pointers.size===1&&!moved){
      const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
      const near=hits.map(h=>({...h,d:Math.hypot(h.x-x,h.y-y)})).filter(h=>h.d<=Math.max(15,h.radius+4)).sort((a,b)=>a.d-b.d)[0];
      if(near)pick(near.o.id);
    }
    pointers.delete(e.pointerId);pinch=null;
    if(!pointers.size){view.classList.remove('ns-grabbing');start=null;}
 }
 canvas.addEventListener('pointerup',e=>end(e,true));canvas.addEventListener('pointercancel',e=>end(e,false));canvas.addEventListener('lostpointercapture',e=>end(e,false));
 view.addEventListener('wheel',e=>{if(e.ctrlKey)return;e.preventDefault();zoom(Math.exp(between(e.deltaY,-130,130)*.0028));},{passive:false});
 view.addEventListener('keydown',e=>{
    if(e.target!==view)return;
    const actions={ArrowRight:()=>drag(-36,0),ArrowLeft:()=>drag(36,0),ArrowUp:()=>drag(0,36),ArrowDown:()=>drag(0,-36),'+':()=>zoom(.82),'=':()=>zoom(.82),'-':()=>zoom(1.2),Home:reset};
    if(actions[e.key]){e.preventDefault();actions[e.key]();}
 });
 return {
   aim:aiming,focus,reset,zoom,
   render(items,solarAltitude,showSim,id){visible=items;sunAlt=solarAltitude;overlay=showSim;selected=id;dirty=true;},
   resume(){if(!raf){resize();last=0;updated=0;raf=requestAnimationFrame(loop);}},
   pause(){cancelAnimationFrame(raf);raf=0;pointers.clear();}
 };
}
