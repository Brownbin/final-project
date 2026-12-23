
import * as T from './vendor/three.module.min.js';
import { randomFrom } from './flight-math.mjs';

const V = 'varying vec3 P; void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const noiseGL = [
 'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
 'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
 'float neb(vec2 p){float n=0.,a=.52;for(int j=0;j<4;j++){n+=a*noise(p);p=mat2(1.67,-1.18,1.18,1.67)*p;a*=.48;}return n;}'
].join('\n');
const light = 'vec3 sun=normalize(vec3(-.69,.60,.54));';
const shader = (uniforms,fragmentShader,opts={}) => new T.ShaderMaterial({uniforms,vertexShader:V,fragmentShader:fragmentShader.join('\n'),...opts});
const TAU=Math.PI*2;

function deepSky(scene) {
 const u={ratio:{value:1},drift:{value:new T.Vector2()},t:{value:0}};
 const material=new T.ShaderMaterial({
  uniforms:u,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 Q; void main(){Q=uv;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader:[
    'varying vec2 Q;uniform float ratio,t;uniform vec2 drift;',noiseGL,
    'vec3 stars(vec2 p,float scale,float seed){vec2 a=p*scale;vec2 i=floor(a);float h=hash(i+seed);',
    'vec2 d=fract(a)-(.16+.67*vec2(hash(i+27.+seed),hash(i+63.+seed)));',
    'float r=length(d);float pop=step(.994,h);float m=step(.72,h);',
    'float core=(1.-smoothstep(.018,.074+pop*.057,r))*m;',
    'float halo=exp(-r*11.0)*pop*.27;',
    'float ray=pop*(exp(-abs(d.x)*100.-abs(d.y)*8.)+exp(-abs(d.y)*100.-abs(d.x)*8.))*.13;',
    'vec3 c=mix(vec3(.43,.64,.96),vec3(.94,.77,.52),hash(i+81.));',
    'return c*(core*(.35+.65*h)*(.88+.12*cos(t*.67+h*82.))+halo+ray);}',
    'void main(){vec2 q=Q-.5;vec2 p=vec2(q.x*ratio,q.y)+drift;',
    'float a=neb(p*3.35+vec2(2.,.3));float b=neb(p*5.4+vec2(a,2.3-a*1.3));',
    'float ridge=exp(-pow((p.y-.39*p.x+.11+(b-.45)*.64)*3.2,2.));',
    'float dry=neb(p*vec2(7.5,10.)+vec2(.4,-1.7));',
    'vec3 c=vec3(.014,.021,.043);',
    'c+=vec3(.067,.13,.278)*pow(max(a-.19,0.),1.45)*ridge;',
    'c+=vec3(.105,.045,.115)*pow(max(b-.22,0.),1.73)*ridge;',
    'c+=vec3(.14,.13,.23)*pow(max(dry-.50,0.),1.65)*ridge*.67;',
    'c+=stars(p,85.,14.)*.62+stars(p+vec2(.21,.18),29.,63.)*.76+stars(p,142.,71.)*.25;',
    'gl_FragColor=vec4(c*(1.-.31*dot(q,q)),1.);}'
  ].join('\n')
 });
 const m=new T.Mesh(new T.PlaneGeometry(2,2),material);m.frustumCulled=false;m.renderOrder=-999;
 scene.add(m);return u;
}

function saturn(scene) {
 const uniforms={ uTime:{value:0} };
 const group=new T.Group();
 group.rotation.set(.43,.06,.40,'ZXY');group.scale.setScalar(24);
 const globe=new T.Mesh(new T.SphereGeometry(1,80,56),shader(uniforms,[
   'varying vec3 P; uniform float uTime;',noiseGL,
   'void main(){',light,
   'vec3 n=normalize(P);float phi=atan(n.z,n.x);float y=n.y;',
   'vec2 flow=vec2(phi+uTime*.024,asin(y));',
   'float h=noise(flow*vec2(8.,54.))*.54+noise(flow*vec2(19.,143.))*.30+noise(flow*vec2(39.,272.))*.16;',
   'float jet=sin(y*51.+.7);',
   'float curl=noise(vec2(sin(flow.x*8.+h*.42)*9.+.016*uTime*jet,y*116.));',
   'float k=y+(h-.5)*.034+.009*(curl-.5)*(1.+jet);',
   'float layers=.53+.19*sin(k*24.+.4)+.10*cos(k*55.)+.046*cos(k*118.+h*3.)+.017*sin(k*252.);',
   'vec3 bands=mix(vec3(.51,.32,.20),vec3(.94,.84,.68),clamp(layers,0.,1.));',
   'bands=mix(bands,vec3(.45,.52,.63)+h*.14,smoothstep(.60,1.,abs(y))*.46);',
   'bands+=vec3(.15,.122,.086)*(h-.5)+.042*(curl-.5);',
   'bands*=1.-.092*exp(-abs(k+.273)*94.)-.116*exp(-abs(k-.405)*67.);',
   'float q=-P.y/sun.y; float r=length((P+q*sun).xz);',
   'float shade=step(.014,q)*smoothstep(1.27,1.39,r)*(1.-smoothstep(2.25,2.4,r))*(.62-.31*exp(-pow(abs(r-1.95)*37.,2.)));',
   'float lit=max(dot(n,sun),0.);float soft=pow(lit,.69);',
   'vec3 c=bands*(.061+.92*soft*(1.-shade))+vec3(.021,.035,.063);',
   'float rim=pow(1.-max(dot(n,normalize(vec3(.01,-.19,.98))),0.),10.);c+=vec3(.12,.085,.044)*rim*smoothstep(.25,.72,lit);',
   'gl_FragColor=vec4(c,1.);}'
 ]));
 globe.scale.y=.931;group.add(globe);
 const ringgeo=new T.RingGeometry(1.27,2.45,224,8);ringgeo.rotateX(-Math.PI/2);
 const rings=new T.Mesh(ringgeo,shader(uniforms,[
   'varying vec3 P;uniform float uTime;',noiseGL,'void main(){',light,
   'float r=length(P.xz);float ang=atan(P.z,P.x);',
   'float inner=smoothstep(1.27,1.39,r)*(1.-smoothstep(1.60,1.63,r));',
   'float b=smoothstep(1.53,1.63,r)*(1.-smoothstep(1.91,1.945,r));',
   'float a=smoothstep(1.992,2.038,r)*(1.-smoothstep(2.33,2.40,r));',
   'float ripple=.72+.095*sin(r*161.)+.081*sin(r*337.)+.15*noise(vec2(r*218.,.31));',
   'float orbit=ang-uTime*.075/pow(r,1.5);ripple+=.06*sin(orbit*9.+r*77.)+.028*sin(orbit*52.+r*106.);',
   'float opacity=(.22*inner+.84*b+.67*a)*ripple*(1.-.62*exp(-pow(abs(r-2.269)*185.,2.)));',
   'opacity*=.87+.16*noise(vec2(375.*r,cos(orbit*5.)));',
   'opacity*=1.-.66*exp(-abs(r-1.815)*129.)-.51*exp(-abs(r-2.132)*102.);',
   'float at=-dot(P,sun);float shadow=step(0.,at)*(1.-smoothstep(.94,1.08,length(P+at*sun)));',
   'vec3 c=mix(vec3(.39,.48,.62),vec3(.97,.83,.62),.34+b*.53);',
   'c*= (.86+.18*cos(ang-.5))*(1.-.84*shadow);',
   'gl_FragColor=vec4(c,opacity*(1.-.34*shadow));}'
 ],{side:T.DoubleSide,transparent:true,depthWrite:false}));
 rings.renderOrder=1;group.add(rings);
 const small=new T.Mesh(new T.SphereGeometry(.082,24,16),new T.MeshStandardMaterial({color:0x7c91a6,roughness:1}));
 small.material.fog=false;small.position.set(-2.52,1.07,-.58);group.add(small);
 scene.add(group);
 return {group,uniforms};
}


function roughRock(index,ice,distant=false) {
 const seed=randomFrom(377+index*553+(ice?122:0));
 const g=new T.IcosahedronGeometry(1,distant?1:index%2===0?4:5);
 const at=g.getAttribute('position'),colors=new Float32Array(at.count*3);
 const dark=new T.Color(ice?0x153351:0x201e20),light=new T.Color(ice?0xacd6df:0x937966),mid=new T.Color();
 const phase=seed()*13, anis=[.79+seed()*.42,.78+seed()*.38,.78+seed()*.42];
 const fract=a=>a-Math.floor(a), blend=(a,b,f)=>a+(b-a)*f;
 const at3=(x,y,z)=>fract(Math.sin(x*13.38+y*197.13+z*73.81+phase*9.03)*43758.5453);
 const value=(x,y,z)=>{
   const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=fract(x),v=fract(y),w=fract(z);
   const f=u*u*(3-2*u),j=v*v*(3-2*v),k=w*w*(3-2*w);
   return blend(blend(blend(at3(a,b,c),at3(a+1,b,c),f),blend(at3(a,b+1,c),at3(a+1,b+1,c),f),j),
    blend(blend(at3(a,b,c+1),at3(a+1,b,c+1),f),blend(at3(a,b+1,c+1),at3(a+1,b+1,c+1),f),j),k);
 };
 const scaleRipple=ice?.13:.19;
 for(let i=0;i<at.count;i++){
   const x=at.getX(i),y=at.getY(i),z=at.getZ(i);
   const broad=value(x*2.1,y*2.1,z*2.1)-.5;
   const ridges=value(x*5.7,y*5.7,z*5.7)-.5;
   const pebbles=value(x*11.2,y*11.2,z*11.2)-.5;
   const drift=.14*Math.cos(x*4.2-y*5.8+phase);
   const f=.955+.44*broad+scaleRipple*ridges+.064*pebbles+drift;
   const lens=ice?.974+.063*Math.sin(phase):1;
   at.setXYZ(i,x*f*anis[0],y*f*anis[1]*lens,z*f*anis[2]);
   const stratum=Math.pow(.5+.5*Math.sin(y*16.+z*2.+phase+ridges*3.2),ice?6:3);
   mid.copy(dark).lerp(light,T.MathUtils.clamp(.39+.32*broad+.23*ridges+.30*stratum+.18*pebbles,0,1));
   colors.set([mid.r,mid.g,mid.b],i*3);
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals();
 const normal=g.getAttribute('normal'), groups=new Map(), keys=[];
 for(let i=0;i<at.count;i++){
  const key=[at.getX(i),at.getY(i),at.getZ(i)].map(n=>Math.round(n*10000)).join(',');
  keys[i]=key; const sum=groups.get(key)||new T.Vector3();
  sum.x+=normal.getX(i);sum.y+=normal.getY(i);sum.z+=normal.getZ(i);groups.set(key,sum);
 }
 const temp=new T.Vector3();groups.forEach(n=>n.normalize());
 for(let i=0;i<at.count;i++){
   temp.fromBufferAttribute(normal,i).lerp(groups.get(keys[i]),ice?.13:.43).normalize();
   normal.setXYZ(i,temp.x,temp.y,temp.z);
 }
 return g;
}
function fracturedMaterial(ice) {
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:ice?.25:.91,metalness:ice?.12:.047,
    emissive:ice?0x071222:0x0f0805,emissiveIntensity:.10});
 material.customProgramCacheKey=()=>ice?'ring-ice-v2':'ring-stone-v2';
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vDebrisLocal;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDebrisLocal = position;');
   shader.fragmentShader='varying vec3 vDebrisLocal;\n'+noiseGL+'\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',[
     '#include <color_fragment>',
     'vec3 dp=vDebrisLocal;',
     'float mineral=noise(dp.xy*13.+dp.z*4.)*.42+noise(dp.zy*22.-dp.x*9.)*.33+noise(dp.xz*65.)*.25;',
     'float rip=abs(sin(dp.y*36.+dp.z*20.+dp.x*13.+noise(dp.xz*8.)*6.2));',
     'float fracture=smoothstep(.93,.995,rip)*smoothstep(.44,.75,mineral);',
     'float strata=abs(fract(dot(dp,vec3(2.3,5.,1.2))+noise(dp.xz*8.2)*.71+.34*mineral)-.5);',
     'float detail=1.-smoothstep(.009,.09,length(fwidth(dp)));',
     'float cut=(1.-smoothstep(.012,.058,strata))*detail;',
     ice ? 'diffuseColor.rgb *= .49+mineral*.77; diffuseColor.rgb+=vec3(.34,.52,.55)*(fracture*.71+cut*.48);'
         : 'diffuseColor.rgb *= (.40+mineral*.94)*(1.-cut*.65); diffuseColor.rgb+=vec3(.14,.075,.044)*fracture*.42;'
   ].join('\n'));
   if(ice)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',[
    '#include <emissivemap_fragment>',
    'float fresnelIce=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);',
    'totalEmissiveRadiance+=vec3(.024,.089,.13)*fresnelIce*(.58+.57*mineral);'
   ].join('\n'));
 };
 return material;
}
function textureHalo() {
 const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
 const g=x.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,'rgba(253,253,255,1)');g.addColorStop(.13,'rgba(186,237,255,0.92)');
 g.addColorStop(.36,'rgba(97,185,255,.34)');g.addColorStop(.71,'rgba(61,148,255,.09)');g.addColorStop(1,'rgba(18,63,145,0)');
 x.fillStyle=g;x.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}

function makeShip(scene) {
 const body=new T.Group(), geometry=[];
 const shell=new T.MeshStandardMaterial({color:0x728492,metalness:.47,roughness:.56});
 shell.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 vShell;\n'+sh.vertexShader;
  sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShell=position;');
  sh.fragmentShader='varying vec3 vShell;\n'+noiseGL+'\n'+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',[
   '#include <color_fragment>',
   'vec2 s=vShell.xz;float scratches=noise(s*vec2(87.,360.));',
   'float aging=noise(s*19.)*.65+noise(s*60.)*.35;',
   'float grain=pow(scratches,6.)*.14;',
   'diffuseColor.rgb*=.64+.42*aging;',
   'diffuseColor.rgb+=vec3(.19,.26,.28)*grain;'
  ].join('\n'));
 };
 const belly=new T.MeshStandardMaterial({color:0x293846,metalness:.55,roughness:.48});
 const panel=new T.MeshStandardMaterial({color:0x536a7b,metalness:.60,roughness:.47});
 const accent=new T.MeshStandardMaterial({color:0xb1723d,metalness:.35,roughness:.58});
 const seams=new T.MeshStandardMaterial({color:0x2e424d,metalness:.59,roughness:.74});
 const glass=new T.MeshPhysicalMaterial({color:0x132837,metalness:.55,roughness:.19,clearcoat:.9,emissive:0x0d2033,emissiveIntensity:.38});
 const engine=new T.MeshStandardMaterial({color:0x222b32,metalness:.73,roughness:.43});
 const lightA=new T.MeshBasicMaterial({color:0x93e7ff}), lightB=new T.MeshBasicMaterial({color:0xff754b}), lightC=new T.MeshBasicMaterial({color:0x75eabb});
 const mesh = (g,m,x,y,z) => {const v=new T.Mesh(g,m);v.position.set(x,y,z);body.add(v);geometry.push(v);return v;};
 const box=(m,x,y,z,w,h,d)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
 function plate(points,depth,x,y,z,m,bevel=.045) {
   const sh=new T.Shape();points.forEach(([a,b],i)=>i?sh.lineTo(a,b):sh.moveTo(a,b));sh.closePath();
   const geo=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:1});
   geo.rotateX(-Math.PI/2);return mesh(geo,m,x,y,z);
 }
 const mainOutline=[[-.43,-1.08],[-.63,-.62],[-.48,.47],[-.13,1.41],[.13,1.41],[.48,.47],[.63,-.62],[.43,-1.08]];
 plate(mainOutline,.22,0,-.16,0,belly);
 plate(mainOutline,.15,0,.08,0,shell,.06);
 plate([[-.12,-.09],[-.19,.42],[0,.70],[.19,.42],[.12,-.09]],.074,0,.233,-.62,panel,.028);
 const cabin=mesh(new T.SphereGeometry(1,20,11),glass,0,.278,-.43);
 cabin.scale.set(.218,.110,.49);
 for(const sign of [-1,1]){
   const wing=[[.35,.37],[.70,.00],[1.68,-.69],[1.56,-1.03],[.88,-.88],[.42,-.79]];
   plate(wing.map(([a,b])=>[sign*a,b]),.079,0,-.044,.09,shell,.026);
   plate([[.72,-.48],[1.44,-.76],[1.38,-.95],[.81,-.77]].map(([a,b])=>[sign*a,b]),.063,0,.05,.08,belly,.018);
   plate([[1.28,-.73],[1.49,-.82],[1.43,-.96],[1.24,-.87]].map(([a,b])=>[sign*a,b]),.022,0,.095,.078,accent,.01);
   plate([[.59,.02],[.75,-.10],[.73,-.63],[.55,-.77],[.49,-.47]].map(([a,b])=>[sign*a,b]),.16,0,.045,.12,panel,.035);
   const fin=box(shell,sign*.85,.227,.67,.058,.31,.40);fin.rotation.z=sign*.29;fin.rotation.y=sign*.16;
   const fin2=box(belly,sign*.85,.376,.73,.057,.048,.21);fin2.rotation.z=sign*.29;
   for(let i=0;i<4;i++) box(engine,sign*.365,.241,.12+i*.108,.09,.017,.049);
   for(let i=0;i<5;i++) box(seams,sign*(.265+i*.022),.234,.21+i*.11,.129,.012,.019);
   const seam=box(seams,sign*.315,.236,.12,.025,.011,.93);seam.rotation.y=sign*.120;
   plate([[.20,.26],[.38,.16],[.48,-.045],[.267,-.065]].map(([a,b])=>[sign*a,b]),.018,0,.237,-.02,panel,.012);
   const access=plate([[.24,-.12],[.42,-.10],[.45,-.40],[.28,-.48]].map(([a,b])=>[sign*a,b]),.034,0,.228,.24,shell,.016);
   for(let q=0;q<3;q++) box(accent,sign*(.30+q*.042),.273,.665,.024,.012,.084);
   const pipe=mesh(new T.CylinderGeometry(.026,.025,.52,8),panel,sign*.62,.111,.61);pipe.rotation.x=Math.PI/2;
   box(seams,sign*.86,.100,.72,.21,.011,.13);
   box(shell,sign*1.065,.103,.75,.25,.012,.026);
   for(let i=0;i<3;i++) box(belly,sign*(.22+i*.038),.237,-.80+i*.19,.023,.014,.062);
   box(sign<0?lightB:lightC,sign*1.61,.065,.91,.092,.039,.145);
   box(lightA,sign*.14,.218,1.115,.077,.043,.03);
   const housing=mesh(new T.CylinderGeometry(.25,.22,.54,16,1,false),belly,sign*.55,.014,.72);housing.rotation.x=Math.PI/2;
   const band=mesh(new T.CylinderGeometry(.252,.251,.09,16),shell,sign*.55,.015,.91);band.rotation.x=Math.PI/2;
   const noz=mesh(new T.TorusGeometry(.181,.036,7,20),engine,sign*.55,.014,1.005);
   mesh(new T.CircleGeometry(.157,24),lightA,sign*.55,.014,1.015);
   for(let i=0;i<8;i++){const angle=i*TAU/8;const vane=box(engine,sign*.55+Math.cos(angle)*.187,.014+Math.sin(angle)*.187,1.023,.035,.016,.018);vane.rotation.z=angle;}
 }
 box(accent,0,.243,.52,.052,.019,.31);
 scene.add(body);
 const lens=textureHalo(), engines=[];
 for(const sign of [-1,1]){
  const mat=new T.SpriteMaterial({map:lens,color:0x56beff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.86});
  const flare=new T.Sprite(mat);flare.position.set(sign*.55,.014,1.062);flare.scale.set(.87,.70,1);body.add(flare);engines.push(flare);
  const rr=new T.Sprite(new T.SpriteMaterial({map:lens,color:0x7aaeff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.19}));
  rr.position.set(sign*.55,.009,1.35);rr.scale.set(.53,1.19,1);body.add(rr);engines.push(rr);
 }
 return {body,engines};
}


export {saturn,roughRock,fracturedMaterial,makeShip,noiseGL,textureHalo};


// Original model collection for the final visual build.
function createShip(){
const P=[],N=[],C=[],E=[];
let seed=417319;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k), mix=(a,b,k)=>add(mul(a,1-k),mul(b,k));
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
function mat(c,emit=0){return[c,emit]}
const armor=mat([.26,.31,.39]), flanks=mat([.16,.20,.27]), black=mat([.063,.082,.107]), rim=mat([.42,.43,.47]), bronze=mat([.32,.24,.18]), glass=mat([.075,.13,.18]), amber=mat([1,.53,.16],1.05), pearl=mat([1,.74,.44],1.25), blue=mat([.20,.70,1],1.15), signal=mat([1,.18,.10],.65);
function tone(a,f){return[mul(a[0],f),a[1]]}
function poly(p,m,normal,noise=.02){if(p.length<3)return;let n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));if(Math.hypot(...n)<.01)return;
 if(normal && n.reduce((v,x,i)=>v+x*normal[i],0)<0){p=[p[0],...p.slice(1).reverse()];n=mul(n,-1)}
 let c=mul(m[0],1+(rand()-.5)*noise);for(let i=1;i<p.length-1;i++)for(const v of [p[0],p[i],p[i+1]]){P.push(...v);N.push(...n);C.push(...c);E.push(m[1])}
}
function strip(a,b,w,m,up=[0,1,0]){const d=mul(unit(cross(up,sub(b,a))),w*.5);poly([add(a,d),add(b,d),sub(b,d),sub(a,d)],m,up,0)}
function shell(lo,hi,m,side=flanks,up=[0,1,0]){poly(hi,m,up);poly(lo,side,mul(up,-1));for(let i=0;i<lo.length;i++){let j=(i+1)%lo.length;poly([lo[i],lo[j],hi[j],hi[i]],side)}}
function bevel(a,b,w,h,m){let d=mul(unit(cross([0,1,0],sub(b,a))),w*.5),u=[0,h,0],p=[add(a,d),add(b,d),sub(b,d),sub(a,d)];shell(p,p.map(q=>add(q,u)),m,flanks)}
// Longitudinal stations: broad low shoulders taper into a continuous swept spear bow.
const stations=[[-86,41,4,7],[-78,66,6,10],[-66,86,8,13],[-48,96,9.5,15],[-30,91,10.6,15],[-12,80,11,14],[8,67,10.3,12],[27,52,9,10],[46,39,7.5,8],[65,26,5.4,5.6],[84,13,3.3,3.6],[101,4.7,1.1,2],[106,1.0,0,1.0]];
const rail=[0,.12,.28,.47,.64,.81,.94,1];
function h(st,f){return st[2]*(1-.73*Math.pow(f,1.55))+Math.sin(f*8)*.6;}
function ylow(st,f){return -st[3]*(1-.70*Math.pow(f,1.52))}
function at(st,f,s=1,d=0,bottom=false){return[st[1]*f*s,(bottom?ylow(st,f):h(st,f))+d,st[0]]}
function inset(p,k){let m=mul(p.reduce(add,[0,0,0]),1/p.length);return p.map(a=>mix(a,m,k))}
function patch(p,s,material,bottom=false){const up=[0,bottom?-1:1,0];poly(p,black,up); const lo=inset(p,.045),mid=inset(p,.065).map(q=>add(q,mul(up,.32))),hi=inset(p,.085).map(q=>add(q,mul(up,.72)));
 poly(hi,material,up,.15);for(let l=0;l<lo.length;l++){const j=(l+1)%lo.length;poly([lo[l],lo[j],mid[j],mid[l]],rim);poly([mid[l],mid[j],hi[j],hi[l]],tone(material,.68))}
 if(!bottom && rand()>.45){const t=.19+rand()*.6;const a=mix(hi[0],hi[1],t),b=mix(hi.at(-1),hi[2],t);strip(add(a,[0,.045,0]),add(b,[0,.045,0]),.10,tone(flanks,.80))}
 if(!bottom && rand()>.28){for(let j=0;j<3;j++){const a=mix(hi[0],hi[1],.15+j*.095),b=mix(a,mix(hi.at(-1),hi[2],.15+j*.095),.19);strip(add(a,[0,.045,0]),add(b,[0,.045,0]),.17,rim)}}
}
for(const s of [-1,1]){
 for(let i=0;i<stations.length-1;i++){
 const a=stations[i],b=stations[i+1];for(let j=0;j<rail.length-1;j++){
 const f=rail[j],g=rail[j+1],q=[at(a,f,s),at(a,g,s),at(b,g,s),at(b,f,s)];
 // Triangulate split rails on a diagonal to break grid-like plating.
 if(j>0 && (i+j)%3===0){patch([q[0],q[1],q[2]],s,tone(armor,.84+rand()*.31));patch([q[0],q[2],q[3]],s,tone(armor,.84+rand()*.31))}
 else patch(q,s,tone(j>=5?flanks:armor,.83+rand()*.36));
 patch([at(a,f,s,0,true),at(a,g,s,0,true),at(b,g,s,0,true),at(b,f,s,0,true)],s,tone(flanks,.73+rand()*.32),true);
 }
 const a0=at(a,1,s),b0=at(b,1,s),a1=at(a,1,s,0,true),b1=at(b,1,s,0,true);
 // Omit flanks in the two bow bay cuts.
 if(i<6 || i>8){poly([a0,b0,b1,a1],tone(flanks,.8),[s,0,0]);const A=mix(a0,a1,.42),B=mix(b0,b1,.42);strip(A,B,.35,bronze,[s,0,0]);for(let k=0;k<4;k++)if((i+k)%3!==0)strip(mix(A,B,.08+.22*k),mix(A,B,.18+.22*k),.19,k%2?amber:pearl,[s,0,0])}
 }
 // Inset dorsal alloy spine / two continuous forward-raked shoulders.
 function along(f,start,end,w,height,metal){for(let i=start;i<end;i++){let a=at(stations[i],f,s,.92),b=at(stations[i+1],f,s,.92);bevel(a,b,w*Math.max(.2,1-i/13),height,metal);if(i%2===0)strip(add(mix(a,b,.25),[0,height+.025,0]),add(mix(a,b,.69),[0,height+.025,0]),.24,amber)}}
 along(.18,0,11,4.4,.55,flanks);along(.62,1,8,5.4,.87,armor);along(.86,1,6,3.6,.6,flanks);
 // Habitation slit around the outer chine.
 for(let k=0;k<56;k++){let i=1+Math.floor(rand()*8),a=at(stations[i],.94,s,.9),b=at(stations[i+1],.94,s,.9);let t=rand()*.9;strip(mix(a,b,t),mix(a,b,t+.075),.17,k%4?pearl:amber)}
 // Hangar: perimeter at broken bow chine, with real tunnel depth, chamfered sill, and back wall.
 const out=[s*.84,0,.55];
 function section(z){for(let k=0;k<stations.length-1;k++){const a=stations[k],b=stations[k+1]; if(z>=a[0]&&z<=b[0])return mix(a,b,(z-a[0])/(b[0]-a[0]))}return stations[0]}
 function bay(z,k,d){const a=section(z),top=h(a,1),low=ylow(a,1);return [s*(a[1]+.42)+d*out[0],low+k*(top-low),z+d*out[2]]}
 const track=[8,17.5,27,36.5,46,55.5,65];
 const port=(z)=>.36+.64*Math.sin((z-8)/57*Math.PI)**.47;
 for(let k=0;k<track.length-1;k++){
 const a=track[k],b=track[k+1],hi=z=>.5+port(z)*.49,lo=z=>.5-port(z)*.59;
 const A=bay(a,hi(a),.16),B=bay(b,hi(b),.16),C=bay(b,lo(b),.16),D=bay(a,lo(a),.16);
 const I=bay(a,.5+port(a)*.33,-2),J=bay(b,.5+port(b)*.33,-2),K=bay(b,.5-port(b)*.39,-2),L=bay(a,.5-port(a)*.39,-2);
 const q=bay(a,.68,-13),r=bay(b,.68,-13),u=bay(b,.12,-13),v=bay(a,.12,-13);
 poly([A,B,J,I],bronze,out);poly([D,C,K,L],rim,[0,1,0]);poly([I,J,r,q],black,out);poly([L,K,u,v],tone(bronze,.61),[0,1,0]);poly([q,r,u,v],tone(black,.72),out);
 if(k===0)poly([A,I,L,D],bronze,out);
 if(k===track.length-2)poly([B,J,K,C],bronze,out);
 for(let i=0;i<4;i++){const z=a+(b-a)*(.16+i*.205);
 const p0=bay(z,lo(z)+.035,.27),p1=bay(z+1.18,lo(z+1.18)+.08,-1.0);strip(p0,p1,.31,amber,[0,1,.15]);}
 const p0=bay(a+1.35,.5+port(a+1.35)*.31,-1.55),p1=bay(b-1.35,.5+port(b-1.35)*.31,-1.55);strip(p0,p1,.29,pearl,out);
 let m=(a+b)*.5;strip(bay(m,.19,-12.7),bay(m,.60,-12.7),.25,amber,out);
 }
 // Swept aft pods, with inset blue engine louvers.
 for(let p=0;p<2;p++){const x=s*(p?76:49),y=p?3:-3,z=p?-69:-85,L=p?10:14,H=p?4.8:5.6;
 const ring=(k,z0)=>[[-1,-.37],[-.69,-1],[.69,-1],[1,-.37],[1,.4],[.65,1],[-.65,1],[-1,.4]].map(([xx,yy])=>[x+xx*L*k,y+yy*H*k,z0]);
 const outer=ring(1,-2+z),lip=ring(.73,z-2.3),inside=ring(.61,z+4),front=ring(1.05,z+20);
 for(let j=0;j<8;j++){let k=(j+1)%8;poly([outer[j],outer[k],front[k],front[j]],armor);poly([outer[j],outer[k],lip[k],lip[j]],rim,[0,0,-1]);poly([lip[j],lip[k],inside[k],inside[j]],black,[0,0,-1])}
 poly(inside,glass,[0,0,-1]);for(let m=-2;m<=2;m++)strip([x-L*.49,y+m*.89,z+3.9],[x+L*.49,y+m*.89,z+3.9],.31,m%2?blue:mat([.47,.85,1],1.25),[0,0,-1]);
 }
}
for(const a of [stations[0],stations.at(-1)]){poly([at(a,1,1),at(a,1,-1),at(a,1,-1,0,true),at(a,1,1,0,true)],flanks,[0,0,a[0]<0?-1:1])}
// Receding, low-profile bridge in four nested aerodynamic layers.
const outline=[[-49,-50],[-35,-68],[34,-68],[49,-49],[38,-23],[25,-7],[0,8],[-25,-7],[-38,-23]];
function deck(k,y,d){return outline.map(([x,z])=>[x*k,y+(1-Math.abs(x)/49)*1.2,-34+(z+34)*k+d]);}
const layers=[[1,8,0], [.97,12,0], [.80,13.9,-3], [.73,16.6,-4], [.53,18.7,-6], [.45,19.4,-6]];
for(let j=0;j<layers.length-1;j++){let a=deck(...layers[j]),b=deck(...layers[j+1]);for(let i=0;i<a.length;i++){const k=(i+1)%a.length;poly([a[i],a[k],b[k],b[i]],j===2?glass:j===4?rim:armor,[0,1,0],.15);if(j===2)for(let l=0;l<7;l++){const f=.04+l*.137;let A=mix(mix(a[i],a[k],f),mix(b[i],b[k],f),.46),B=mix(mix(a[i],a[k],f+.092),mix(b[i],b[k],f+.092),.46),d=mul(unit(sub(A,[0,A[1],-37])),.20);strip(add(A,d),add(B,d),.23,l%5?amber:pearl,unit(d))}}}
let cap=deck(...layers.at(-1));poly(cap,armor,[0,1,0]);
for(const s of [-1,1]){
 for(let i=0;i<10;i++){ const z=-80+i*3.9, x=s*(42+(i>4?-1:1)*Math.sin(i*.35)*5), y=9.15+Math.sin(i*.32)*1.6; const q=[x,y,z], p=[x-s*9,y+.2,z+5.4];bevel(q,p,1.5,.38,black);strip(add(q,[0,.43,0]),add(mix(q,p,.59),[0,.43,0]),.31,i%3===0?amber:flanks);}
 for(let i=0;i<9;i++){const z=-57+i*3.0,x=s*(10-Math.max(0,i-4)*.75); strip([x,20.07,z],[x+s*4,20.07,z-1.45],.33,black);}
}
for(const s of [-1,1])for(let i=0;i<11;i++){const z=-56+i*2.7;strip([s*4,20.25,z],[s*(7+Math.sin(i)*.6),20.25,z-1.2],.17,rim)}
// Matching swept twin stabilizers. The bevel profile has airfoil taper and no slab edge.
for(const s of [-1,1]){
 const loft=[
  [[s*23,12,-47],[s*33,12,-54],[s*38,12,-73],[s*27,12,-76]],
  [[s*25.6,16,-49],[s*31.6,16,-55],[s*36.3,16,-74],[s*27.2,16,-76]],
  [[s*31,22.2,-61],[s*34.8,22.2,-64],[s*39,22.2,-76],[s*32.3,22.2,-77]],
  [[s*35,26.8,-71],[s*36.7,26.8,-72],[s*40.3,26.8,-79],[s*38,26.8,-81]],
  [[s*35.4,27.2,-72],[s*36.7,27.2,-73],[s*39.8,27.2,-79],[s*37.9,27.2,-80]]
 ];
 poly(loft.at(-1),rim,[0,1,0]);
 for(let j=0;j<loft.length-1;j++)for(let i=0;i<4;i++){
 const k=(i+1)%4,l=loft[j],u=loft[j+1],p=[l[i],l[k],u[k],u[i]];
 const norm=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));poly(p,i===1?tone(armor,1.18):i===3?flanks:armor,j===3?[0,1,0]:null);
 if(i===3 && j===2){const aa=mix(p[0],p[3],.57),bb=mix(p[1],p[2],.57);strip(add(mix(aa,bb,.18),[s*.15,0,0]),add(mix(aa,bb,.76),[s*.15,0,0]),.23,bronze,[s,0,0]);}
 }
 strip([s*35.6,27.24,-72.75],[s*37.3,27.24,-75.7],.37,signal);
}
for(const s of [-1,1])for(let i=0;i<4;i++){
const a=stations[2+i],b=stations[3+i],f=.66+i*.036,q=mix(at(a,f,s,1.3),at(b,f,s,1.3),.55);const [x,y,z]=q;
bevel([x-s*3,y,z-4],[x+s*2,y+.35,z+4],4.3,1.1,armor);strip([x-s*2,y+1.21,z-3],[x+s*1.2,y+1.56,z+2],.20,amber);
}
return{P,N,C,E};
}
/* Two original industrial spacecraft. +Y up, +Z flight direction. */
function createEnemy(){return flightAsset(false)}
function createPlayer(){return flightAsset(true)}
function flightAsset(player){
 const P=[],N=[],C=[],E=[];
 const A=(a,b)=>a.map((x,i)=>x+b[i]),S=(a,b)=>a.map((x,i)=>x-b[i]),M=(a,t)=>a.map(x=>x*t),L=(a,b,t)=>A(M(a,1-t),M(b,t)),D=(a,b)=>a.reduce((q,n,i)=>q+n*b[i],0);
 const X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], U=a=>M(a,1/(Math.hypot(...a)||1));
 const UP=[0,1,0], down=[0,-1,0], front=[0,0,1], back=[0,0,-1];
 const mat=(c,e=0)=>[c,e], shade=(m,t)=>[m[0].map(c=>c*t),m[1]];
 let seed=player?906712:316381;
 function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const outer=player?mat([.36,.41,.48]):mat([.23,.28,.36]), base=player?mat([.23,.29,.37]):mat([.18,.21,.28]);
 const trim=player?mat([.51,.54,.57]):mat([.34,.38,.48]), seam=mat([.07,.09,.12]), shadow=mat([.048,.058,.083]);
 const warm=mat([.82,.54,.23]), reserve=mat([.27,.15,.082]), blue=mat([.17,.62,1],1.2), ice=mat([.67,.87,.99],1.05);
 const red=mat([1,.13,.064],1.1), hot=mat([1,.49,.19],1.15), bronze=mat([.35,.29,.23]);
 const glass=player?mat([.09,.19,.28]):mat([.09,.12,.17]), light=player?blue:red;
 function tri(a,b,c,m,normal){
  let n=U(X(S(b,a),S(c,a))); if(Math.hypot(...n)<.5)return;
  if(normal&&D(n,normal)<0){[b,c]=[c,b];n=M(n,-1)}
  for(let p of [a,b,c]){P.push(...p);N.push(...n);C.push(...m[0]);E.push(m[1])}
 }
 function face(p,m,n){for(let i=1;i+1<p.length;i++)tri(p[0],p[i],p[i+1],m,n)}
 function line(a,b,w,m,n=UP){const d=M(U(X(n,S(b,a))),w*.5);face([A(a,d),A(b,d),S(b,d),S(a,d)],m,n)}
 function inset(p,k){let c=M(p.reduce(A,[0,0,0]),1/p.length);return p.map(a=>L(a,c,k))}
 function plate(p,m,thick=.38,gap=.07,up=UP){
  const outer=inset(p,gap), bevel=inset(p,gap+.035).map(x=>A(x,M(up,thick*.50))), top=inset(p,gap+.09).map(x=>A(x,M(up,thick)));
  const rim=shade(m,1.20);face(top,m,up);
  for(let i=0,j;i<p.length;i++){j=(i+1)%p.length;const n=U(A(M(up,.23),S(L(top[i],top[j],.5),L(outer[i],outer[j],.5))));
   face([outer[i],outer[j],bevel[j],bevel[i]],rim,n);face([bevel[i],bevel[j],top[j],top[i]],shade(m,.76),n);}
  return top;
 }
 function bolts(p,scale=.46){for(const v of inset(p,.1))face([[v[0]-scale,v[1]+.04,v[2]],[v[0],v[1]+.04,v[2]-scale],[v[0]+scale,v[1]+.04,v[2]],[v[0],v[1]+.04,v[2]+scale]],trim,UP)}
 // Smoothly faceted longitudinal shell. Ring chords are asymmetrical in height.
 function loft(st,center=0,upper=base,under=base,armored=false){
  const slice=[[-.18,1],[-.57,.87],[-.87,.53],[-1,.08],[-.87,-.44],[-.56,-.83],[-.22,-1],[.22,-1],[.56,-.83],[.87,-.44],[1,.08],[.87,.53],[.57,.87],[.18,1]];
  const rings=st.map(([z,w,h,low,y=0])=>slice.map(([f,g])=>[center+f*w,y+(g>0?h:low)*g,z]));
  for(let a=0;a<rings.length-1;a++)for(let i=0;i<slice.length;i++){
    const j=(i+1)%slice.length,q=[rings[a][i],rings[a][j],rings[a+1][j],rings[a+1][i]], n=U([slice[i][0]+slice[j][0],slice[i][1]+slice[j][1],0]),up=n[1]>.45;
    face(q,up?upper:shade(under,.79+rand()*.19),n);
    if(armored && Math.abs(n[1])>.48 && a<rings.length-1){const s=q.map(v=>A(v,M(n,.04)));plate(s,shade(up?outer:under,.86+rand()*.29),.43,.048,n);}
  }
  face(rings[0],seam,back);face(rings.at(-1),under,front);return rings;
 }
 // Wing spars consist of curved-chord surfaces, not attached cuboids.
 function wing(s,stations,accent){
  // each section: [x, leadingZ, trailingZ, midY, thickness]
  const f=[0,.13,.32,.53,.74,.89,1], weights=[0,.63,1,.90,.64,.41,0];
  const at=(v,i,isTop)=>[s*v[0],v[3]+v[4]*weights[i]*(isTop?1:-.69),v[1]+(v[2]-v[1])*f[i]];
  for(let a=0;a<stations.length-1;a++)for(let i=0;i<f.length-1;i++){
   let top=[at(stations[a],i,true),at(stations[a+1],i,true),at(stations[a+1],i+1,true),at(stations[a],i+1,true)];
   let bot=[at(stations[a],i,false),at(stations[a+1],i,false),at(stations[a+1],i+1,false),at(stations[a],i+1,false)];
   face(top,base,UP);face(bot,shade(base,.86),down);
   const isAccent=accent(a,i), m=isAccent?(player?warm:mat([.58,.18,.14])):shade(i===0?trim:outer,.83+rand()*.32);
   if((i===2||i===4)&&a%2===0){
    const p=L(top[0],top[1],.56),q=L(top[3],top[2],.44);
    for(const t of [[top[0],p,q,top[3]],[p,top[1],top[2],q]])plate(t,m,.3,.072);
   }else{const t=plate(top,m,.32,i<1?.025:.067);if((i+a)%3===0&&a<stations.length-2)bolts(t,.30);}
   if(i===0 && a>1){let aa=L(top[0],top[1],.33),bb=L(top[0],top[1],.78);
    line(A(aa,[0,.54,-.94]),A(bb,[0,.54,-.94]),.51,light);}
  }
  const e=stations.at(-1);for(let i=0;i<f.length-1;i++)face([at(e,i,true),at(e,i+1,true),at(e,i+1,false),at(e,i,false)],trim,[s,0,0]);
 }
 function circle(cx,cy,z,r,ry=r,n=18){return Array.from({length:n},(_,i)=>{const t=(i+.5)*2*Math.PI/n;return [cx+r*Math.cos(t),cy+ry*Math.sin(t),z]})}
 function band(r0,r1,m0,m1=false){
  for(let i=0;i<r0.length;i++){let j=(i+1)%r0.length;
  const n=U(X(S(r0[j],r0[i]),S(r1[i],r0[i])));
  face([r0[i],r0[j],r1[j],r1[i]],m1&&i%5===0?m1:m0,n);}
 }
 function nozzle(x,y,z,r,accent){
  const aft=circle(x,y,z,r,.82*r),neck=circle(x,y,z+7,1.24*r,r), throat=circle(x,y,z+.36,.78*r,.67*r),
        inset=circle(x,y,z+2.7,.7*r,.59*r),sink=circle(x,y,z+5.1,.68*r,.57*r);
  band(aft,neck,trim,base);band(aft,throat,bronze,seam);band(throat,inset,shadow);band(inset,sink,accent,trim);
  face(sink,shadow,back);
  for(let k=-2;k<=2;k++){const slit=r*(.57-.049*Math.abs(k));line([x-slit,y+k*r*.14,z+4.97],[x+slit,y+k*r*.14,z+5.0],r*.07,k===0?ice:accent,back);}
 }
 function windowShape(st){const shape=[[-1,0],[-.82,.52],[-.43,.91],[0,1],[.43,.91],[.82,.52],[1,0]];
  const rings=st.map(([z,w,dy,y])=>shape.map(([x,v])=>[w*x,y+dy*v,z]));
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<shape.length-1;j++){
   let q=[rings[i][j],rings[i][j+1],rings[i+1][j+1],rings[i+1][j]];let n=U([shape[j][0],1,.05]);
   face(q,j===1||j===4?shade(glass,1.35):glass,n);
   let edge=q[0],end=q[3];if(j===0||j===3||j===5)line(A(edge,M(n,.14)),A(end,M(n,.14)),j===3?.54:1.0,trim,n);
   if(i===1||i===rings.length-2)line(A(q[0],M(n,.15)),A(q[1],M(n,.15)),.8,i===1?blacken(trim):trim,n);
  }
 }
 function blacken(m){return shade(m,.56)}
 if(player){
  loft([[-84,11,4,5,-1],[-72,19,7,7,0],[-54,23,8,9,0],[-27,24,9,9,0],[-4,25,9,9,0],[22,24,9,8,0],[48,20,7,6,0],[68,15,5,4,0],[86,9,3,3,-1],[98,5,.9,1.5,-2]],0,base,base,true);
  // The forward deck remains low at the pilot viewpoint and frames the nose with two side shoulders.
  for(let s of [-1,1]){
   wing(s,[[16,35,-51,-1,4],[27,25,-57,-1,5],[42,11,-67,-2,4.2],[56,-2,-76,-3,3.8],[68,-16,-79,-2,2.2],[74,-27,-75,1,1.4],[76,-37,-63,4,.8]],(a,f)=>a>=3&&f===3);
   loft([[-91,6.9,4.6,5.1,0],[-78,10,7.8,7,2],[-54,12.5,9,8,3],[-26,13,9.3,9.3,3],[1,11.8,9.6,8.5,4],[24,10.6,9.2,7.2,4],[48,7.6,7.5,6,3],[69,3.8,5.4,4,2],[77,1.3,2.7,2,1]],s*32,base,base,true);
   nozzle(s*32,0,-96,7.4,blue);nozzle(s*14,0,-86,5.1,blue);
   // Stepped forward vent inserts and yellow cabin-side service rails.
   for(let z=2;z<55;z+=5.1){const h=13.2-z*.05;line([s*25,h,z],[s*30,h-.24,z-1.45],.8,seam);}
   const side=[[s*26,11.7,-11],[s*37,12.0,-10],[s*36,11.3,21],[s*28,11.5,33]];
   let panel=plate(side,outer,.73,.05);bolts(panel,.5);
   line([s*29,12.6,-5],[s*29,12.8,20],1.02,warm);
   line([s*35,12.34,-4],[s*34,12.33,9],.60,ice);
   for(let i=0;i<5;i++){let z=53+i*2.18;line([s*(5+i*.52),8.2-i*.38,z],[s*(15-i*.6),7.44-i*.38,z-1.15],.37,i===0?bronze:seam);}
  }
  windowShape([[-51,7,3,7.2],[-35,12.7,6.2,7.7],[-20,13,5.35,8],[-7,11.7,4.7,8.6],[5,7,1.2,9.05],[11,4.2,.4,9]]);
  const rails=[[-4.8,9.0,15],[-6.5,8.3,39],[-5.5,6.2,61],[-3.1,4.05,76],[-2.2,2.6,89]];
  for(let i=0;i<rails.length-1;i++)for(let s of [-1,1]){
   const R=r=>[s*r[0],r[1]+.68,r[2]], a=R(rails[i]),b=R(rails[i+1]);line(a,b,1.18,trim);line(L(a,b,.15),L(a,b,.75),.44,blue);
  }
  for(let z=16;z<48;z+=6.5){let y=9.7-z*.024;line([-2.2,y,z],[2.2,y,z],1.1,z%3<1?warm:trim);}
 }else{
  loft([[-80,10,4,5,0],[-64,18,7,7,0],[-47,22,9,8,0],[-24,26,10.4,9,0],[-2,24,10,8,0],[25,21,8.5,6,0],[48,15,6,5,0],[67,8,3.5,3,0],[85,3.56,1.5,1.4,-.3],[93,1.2,.44,.5,-.9]],0,base,base,true);
  windowShape([[-39,7,2,8],[-24,10,5,9],[-6,11.3,6.5,9.8],[12,8.25,4.1,9.6],[35,4.8,.49,8.2],[42,2.2,.2,7.8]]);
  for(let s of [-1,1]){
   wing(s,[[13,34,-44,1,3.7],[23,22,-46,1,4.5],[40,5,-51,-.5,5.0],[56,-12,-67,-2,4.4],[70,-35,-78,-1.5,3.6],[81,-49,-76,3.7,2.1],[89,-59,-64,8.2,.7]],(a,f)=>(a===3||a===4)&&f>=1&&f<=2);
   loft([[-83,8,4.3,4,-1],[-70,11,6.4,5.6,0],[-48,12.6,7,7,1.1],[-26,12,6,5,.9],[-5,10,4.45,4,.2],[17,7,3.55,3,0],[35,4,2,2.1,-.3],[54,1.25,1,1,-.8]],s*28,base,base,true);
   nozzle(s*28,-.9,-88,7.3,hot);
   // Split swept airbrake fins; kept attached with buried roots for believable silhouette.
   const side=[[s*39,3.1,-39],[s*42,4.7,-52],[s*61,22,-68],[s*65,24.5,-73],[s*56,4.8,-75],[s*44,3.1,-69]];
   const f2=side.map(p=>[p[0]+s*2.4,p[1]-.56,p[2]+.1]);
   face(side,base,[s,.1,0]);face(f2,outer,[-s,.1,0]);
   for(let i=0;i<side.length;i++){let j=(i+1)%side.length;face([side[i],side[j],f2[j],f2[i]],trim)}
   line(A(side[2],[s*.1,0,.15]),A(side[3],[s*.1,0,.15]),1.13,red,[s,0,0]);
   // Red recognition strips occupy the leading-chine chamfer, visible head-on.
   const gl=[[s*21,5.3,32],[s*27,5.56,20],[s*33,4.54,10],[s*39,3.2,-2]];
   for(let i=0;i+1<gl.length;i++){
    let a=gl[i],b=gl[i+1];line(a,b,2.31,seam,[s*.35,.61,.70]);line(A(L(a,b,.08),[0,.07,.22]),A(L(a,b,.9),[0,.07,.22]),.83,red,[s*.35,.61,.70]);}
   for(let i=0;i<7;i++){const z=-45+i*3.1;line([s*28,8.3-i*.045,z],[s*35,7.95-i*.045,z-1.5],.69,seam);}
  }
  nozzle(0,-1,-84,7.4,hot);
 }
 return{P,N,C,E};
}
function createRock(){return buildOrbitalGeology('rock')}
function createIce(){return buildOrbitalGeology('ice')}
function createMeteor(){return buildOrbitalGeology('meteor')}

function buildOrbitalGeology(kind,subdivisions=4){
 const P=[],N=[],C=[],E=[];
 const tau=Math.PI*2,phi=(1+Math.sqrt(5))/2;
 const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), sc=(a,s)=>a.map(x=>x*s), mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const dot=(a,b)=>a.reduce((x,y,i)=>x+y*b[i],0);
 const norm=a=>sc(a,1/(Math.hypot(...a)||1));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
 const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 const seed={rock:49,ice:247,meteor:511}[kind];
 function hash(x,y,z){
  let h=Math.imul(x+seed,374761393)^Math.imul(y,668265263)^Math.imul(z,1597334677);
  h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295;
 }
 function noise(p,k,offset=0){
  const [x,y,z]=p.map(v=>v*k+offset),ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const a=ease(0,1,x-ix),b=ease(0,1,y-iy),c=ease(0,1,z-iz);let n=0;
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let l=0;l<2;l++)n+=(i?a:1-a)*(j?b:1-b)*(l?c:1-c)*hash(ix+i,iy+j,iz+l);
  return n;
 }
 function fbm(p,k,off){return .56*noise(p,k,off)+.28*noise(p,k*2.26,off+8)+.11*noise(p,k*5.2,off+17)+.05*noise(p,k*11.5,off-4)}
 const directions=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(norm);
 let faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 for(let s=0;s<subdivisions;s++){
  const midpoint=new Map(),newFaces=[];
  function edge(a,b){const k=a<b?a+':'+b:b+':'+a;if(midpoint.has(k))return midpoint.get(k);const i=directions.length;directions.push(norm(add(directions[a],directions[b])));midpoint.set(k,i);return i}
  for(const [a,b,c] of faces){const d=edge(a,b),e=edge(b,c),f=edge(c,a);newFaces.push([a,d,f],[b,e,d],[c,f,e],[d,e,f])}faces=newFaces;
 }
 const craters=(kind==='rock'?[[.53,.31,.78,.32,.21],[-.55,.57,.60,.28,.17],[-.72,-.42,.41,.20,.13],[.44,-.52,.59,.20,.16],[.27,.91,-.24,.22,.12],[-.68,.22,-.70,.18,.14],[.50,-.76,-.42,.29,.18],[.88,.15,-.43,.23,.12],[.18,.08,-.99,.34,.16],[-.63,-.70,-.32,.19,.11],[.01,-.94,.16,.19,.15],[.13,.43,.90,.085,.07]]:[[.62,.53,.48,.23,.13],[-.62,.17,.74,.14,.09],[.49,-.75,.47,.19,.11],[-.4,.80,-.35,.27,.15],[.43,.68,-.58,.18,.09]]).map(([x,y,z,r,d])=>({n:norm([x,y,z]),r,d}));
 // Ice form is a fractured elongated mass with large dressed faces and rough frost along edges.
 const icePlanes=[[[1,.09,.32],.70],[[-1,.21,-.22],.71],[[.17,1,-.12],.78],[[-.37,-1,.02],.61],[[.26,.44,1],.97],[[-.31,-.07,-1],.87],[[.63,.82,.49],.84],[[-.65,-.08,.52],.69],[[.53,-.77,-.58],.85],[[.52,.71,-.76],.88],[[-.70,.80,-.52],.81],[[.77,-.68,.60],.82],[[-.42,-.54,-.84],.77]].map(([p,k])=>[norm(p),k]);
 const data=[];
 for(const u of directions){
  const [x,y,z]=u;const ed=fbm(u,8,174), macro=fbm(u,2.25,62), core=fbm(u,4.7,108);
  let radius,bowl=0,lips=0,fracture=0,plate=0;
  if(kind==='ice'){
   const projections=icePlanes.map(([n,s])=>dot(n,u)/s).sort((a,b)=>b-a);const [m,j]=projections;
   fracture=1-ease(.008,.19,m-j);plate=m;
   radius=1/m+(macro-.5)*.15+(ed-.5)*(.013+fracture*.13);
   const rift=Math.abs(dot(norm([.38,-.64,.67]),u)+.17+.085*(core-.5));
   radius-=.033*(1-ease(.01,.041,rift))*(.45+fracture*.55);
  }else{
   const planes=kind==='rock'?[[.64,.65,.4],[-.78,.30,.52],[.60,-.72,.36],[.35,.72,-.61],[-.51,-.14,-.82],[-.72,-.56,.27]]:[[.50,.44,.75],[-.85,.21,.44],[.70,-.52,.41],[.57,.28,-.71],[-.21,-.89,-.38],[-.74,.51,-.38]];
   const plane=Math.max(...planes.map(n=>dot(u,norm(n))));
   radius=1+(macro-.5)*.56+(core-.5)*.15+(ed-.5)*.10-Math.max(0,plane-.70)*.53;
   for(const c of craters){
    const d=Math.acos(clamp(dot(u,c.n),-1,1))/c.r + (ed-.5)*.11;
    const cup=(1-ease(.10,.85,d))*c.d; const lip=(1-ease(.04,.30,Math.abs(d-.87)))*c.d*.31;
    bowl=Math.max(bowl,cup);lips+=lip;
   }
   radius-=bowl;radius+=lips;
   const seam=Math.abs(y*.73+x*.50-z*.22-.045+noise(u,6,51)*.12);
   fracture=(1-ease(.006,.052,seam));radius-=fracture*.055*(.50+core);
  }
  const scale={rock:[77,64,83],ice:[58,49,104],meteor:[66,53,99]}[kind];
  const q=[x*radius*scale[0]+(z*z-.40)*8,y*radius*scale[1]+z*x*12,z*radius*scale[2]];
  const rotation=kind==='ice'?.40:kind==='meteor'?-.24:.12;
  data.push({q:[q[0]*Math.cos(rotation)+q[2]*Math.sin(rotation),q[1],q[2]*Math.cos(rotation)-q[0]*Math.sin(rotation)],u,ed,macro,core,bowl,lips,fracture});
 }
 const bounds=[0,1,2].map(k=>[Math.min(...data.map(d=>d.q[k])),Math.max(...data.map(d=>d.q[k]))]);
 const center=bounds.map(([x,y])=>(x+y)*.5),sz=182/Math.max(...bounds.map(([a,b])=>b-a));
 const geom=data.map(d=>sc(sub(d.q,center),sz));
 const accum=geom.map(()=>[0,0,0]);
 const normals=faces.map(f=>{const [a,b,c]=f.map(i=>geom[i]);let n=cross(sub(b,a),sub(c,a));if(dot(n,add(add(a,b),c))<0){n=sc(n,-1);[f[1],f[2]]=[f[2],f[1]]}for(const i of f)accum[i]=add(accum[i],n);return norm(n);});
 function color(d,fCenter){
  const {u,ed,macro,core,bowl,lips,fracture}=d;
  const flecks=fbm(u,31,31), speck=ease(.53,.74,flecks);
  const phase=.025*d.q[1]+.013*d.q[2]-.012*d.q[0]+.39*(core-.5);
  if(kind==='ice'){
   const lower=[.11,.21,.28],upper=[.37,.60,.67],snow=[.68,.77,.79];
   const band=.5+.5*Math.sin(phase*11+3.4*macro), frost=ease(.45,.79,ed*.82+fracture*.23);
   const faint=Math.abs(Math.sin(phase*19+noise(u,8,19)*.85));
   const glass=mix(lower,upper,clamp(ed*.65+band*.23+(flecks-.5)*.34));
   const veins=(1-ease(.07,.25,faint))*mathPow(.48+core*.52,2);
   return mix(glass,snow,clamp(frost*.66+veins*.39+.08*speck));
  }
  if(kind==='meteor'){
   const cold=[.190,.184,.165],iron=[.44,.214,.127],seam=[.55,.364,.231];
   const wrinkled=phase*3.7+(.5-core)*2+noise(u,13,9)*.5;
   const veil=ease(-.44,.80,Math.sin(wrinkled)+.85*(macro-.5))*.85;
   const mineral=(1-ease(.04,.19,Math.abs(Math.sin(wrinkled*1.07+.57))))*.49;
   return sc(mix(mix(cold,iron,veil),seam,clamp(mineral+speck*.17)),clamp(.68+ed*.44-bowl*2.1-fracture*.09+lips*1.4,.48,1.20));
  }
  const tar=[.137,.158,.177],ash=[.322,.349,.388],nickel=[.42,.422,.397];
  const ridged=ease(.30,.68,macro*.45+core*.23+ed*.32);
  return sc(mix(mix(tar,ash,ridged),nickel,speck*.24+lips*.85),clamp(.92+flecks*.13-bowl*2.39-fracture*.24,.47,1.08));
 }
 const mathPow=Math.pow;
 for(let i=0;i<faces.length;i++){
  const f=faces[i],fn=normals[i], fCenter=norm(f.map(j=>data[j].u).reduce(add,[0,0,0]));
  const variability=(hash(i,seed,87)-.5)*(kind==='ice'?.026:.025);
  for(const j of f){
   const m=data[j],blend=kind==='ice'?.13+.48*m.fracture:.035+.11*m.fracture;
   P.push(...geom[j]);N.push(...norm(mix(norm(accum[j]),fn,blend)));
   C.push(...color(m,fCenter).map(x=>clamp(x*(1+variability))));E.push(0);
  }
 }
 return {P,N,C,E};
}

// Original industrial orbital structures, +Y up, +Z toward landing bay.
function orbitalMesh() {
 const P=[],N=[],C=[],E=[], TAU=Math.PI*2;
 const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.hypot(...a), unit=a=>mul(a,1/(len(a)||1)), dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0);
 const steel=[.29,.35,.41], alloy=[.43,.49,.54], outer=[.17,.21,.27], graphite=[.065,.088,.13], bronze=[.35,.26,.19], amber=[.98,.54,.16,1.0], white=[.87,.91,1, .7], nav=[.22,.58,1,.85], hazard=[.67,.48,.19];
 const tint=(a,f)=>a.map((x,i)=>i<3?Math.min(1,x*f):x), cycle=(i)=>.91+.105*(1+Math.sin(8.442*i));
 function tri(a,b,c,m,want,norms) {
  let n=cross(sub(b,a),sub(c,a)), q; if(len(n)<1e-8)return; n=unit(n);
  if(want&&dot(want,n)<0){q=b;b=c;c=q;n=mul(n,-1);if(norms)norms=[norms[0],norms[2],norms[1]]}
  for(const [i,v] of [a,b,c].entries()){P.push(...v);N.push(...(norms?norms[i]:n));C.push(...m.slice(0,3));E.push(m[3]||0);}
 }
 function quad(a,b,c,d,m,normal){tri(a,b,c,m,normal);tri(a,c,d,m,normal)}
 function cap(ring,m,norm){
  const center=mul(ring.reduce(add,[0,0,0]),1/ring.length);
  for(let i=0;i<ring.length;i++)tri(center,ring[i],ring[(i+1)%ring.length],m,norm);
 }
 function basis(a,b){const z=unit(sub(b,a)), x=unit(cross(Math.abs(z[1])>.85?[1,0,0]:[0,1,0],z));return [x,unit(cross(z,x)),z]}
 function radial(x,y,angle){return add(mul(x,Math.cos(angle)),mul(y,Math.sin(angle)))}
 function lathe(a,b,profile,segments=18,closed=true,smooth=false,rot=0){
  const [x,y,z]=basis(a,b), make=([t,r,_,ratio])=>Array.from({length:segments},(_,i)=>{const h=rot+TAU*i/segments;return add(mix(a,b,t),add(mul(x,r*Math.cos(h)),mul(y,r*(ratio||1)*Math.sin(h))))});
  const rings=profile.map(make);
  if(closed){cap(rings[0],profile[0][2],mul(z,-1));cap(rings.at(-1),profile.at(-1)[2],z)}
  for(let j=0;j<rings.length-1;j++){const A=rings[j],B=rings[j+1];
   const dr=(profile[j+1][1]-profile[j][1])/(len(sub(a,b))*(profile[j+1][0]-profile[j][0])||1);
   for(let i=0;i<segments;i++){const h=rot+TAU*i/segments,k=(i+1)%segments,h2=h+TAU/segments,n=radial(x,y,(h+h2)/2),m=tint(profile[j+1][2],smooth?1:cycle(i+j*21));
    const ns=smooth?[h,h2].map(v=>unit(add(radial(x,y,v),mul(z,-dr)))):null;
    tri(A[i],A[k],B[k],m,n,ns?[ns[0],ns[1],ns[1]]:null);tri(A[i],B[k],B[i],m,n,ns?[ns[0],ns[1],ns[0]]:null);
   }
  }
 }
 function tube(a,b,r,m=steel,seg=10){lathe(a,b,[[0,r*.8,m],[.09,r,m],[.91,r,m],[1,r*.8,m]],seg,true,true)}
 function cable(list,r,m=graphite){for(let i=1;i<list.length;i++)tube(list[i-1],list[i],r,m,7)}
 function plate(a,b,c,d,thick,m=steel,want=[0,1,0],edge=outer){
  let n=unit(want),w=[a,b,c,d],center=mul(w.reduce(add,[0,0,0]),.25),lo=w.map(q=>add(q,mul(n,-thick)));
  let hi=w.map(q=>mix(q,center,.05));quad(...hi,m,n);quad(...lo,edge,mul(n,-1));
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(hi[i],hi[j],lo[j],lo[i],edge,sub(mul(add(w[i],w[j]),.5),center));}
 }
 function panel(x,y,z,w,l,m=alloy){plate([x-w/2,y,z-l/2],[x-w/2,y,z+l/2],[x+w/2,y,z+l/2],[x+w/2,y,z-l/2],1.3,m);}
 return {P,N,C,E,TAU,add,sub,mul,mix,unit,cross,tint,steel,alloy,outer,graphite,bronze,amber,white,nav,hazard,tri,quad,cap,lathe,tube,plate,panel,cable};
}

function createStation(){
 const G=orbitalMesh(),{P,N,C,E,TAU,tint,steel,alloy,outer,graphite,bronze,amber,white,nav,hazard,quad,cap,lathe,tube,plate,panel,cable,mix}=G;
 // Open, recessed octagonal cargo tunnel: no cap on the approach side.
 const hangar=[[-23,-10],[-17,-18],[17,-18],[23,-10],[23,10],[17,18],[-17,18],[-23,10]];
 const ring=(z,s,dy=0)=>hangar.map(([x,y])=>[x*s,y*s+dy,z]);
 const mantle=[[-49,.91],[-41,1.1],[-27,1.19],[-8,1.27],[17,1.27],[34,1.17],[45,1.02],[50,.99]];
 for(let j=0;j<mantle.length-1;j++){
   const A=ring(...mantle[j]),B=ring(...mantle[j+1]);
   for(let i=0;i<A.length;i++){let k=(i+1)%A.length;const material=(j===0||j===6)?alloy:tint(i===5?steel:outer,.86+.28*Math.sin(6+i*7+j*35)**2);
    quad(A[i],A[k],B[k],B[i],material,[A[i][0]+A[k][0],A[i][1]+A[k][1],0]);
   }
 }
 const mouth=ring(50,.99),lip=ring(47,.845),inner=ring(-32,.77);
 for(let i=0;i<mouth.length;i++){let k=(i+1)%mouth.length;quad(mouth[i],mouth[k],lip[k],lip[i],bronze,[0,0,1]);quad(lip[i],lip[k],inner[k],inner[i],i===1?outer:graphite,[-lip[i][0]-lip[k][0],-lip[i][1]-lip[k][1],0]);}
 cap(inner,outer,[0,0,1]);cap(ring(-49,.91),outer,[0,0,-1]);
 // Rim clamps and alternating floor taxi lights remain visible at a distance.
 for(const s of [-1,1]){
  for(let j=0;j<7;j++){const z=39-j*9,y=-18*(.845-((47-z)/79)*.075)+.30;
    tube([s*11,y,z],[s*11,y,z+3.7],.32,j<4?amber:white,7);
    tube([s*16.0,5,z],[s*16.0,8,z],.35,j%3===0?white:amber,7);
  }
  for(let j=0;j<3;j++){ const a=4+j*3; plate([s*a,-15.1,49.1],[s*(a+1.15),-15.1,49.1],[s*(a+1.15)+.73,-16.45,49.8],[s*a+.73,-16.45,49.8],.12,hazard,[0,0,1],bronze); }
  tube([s*20,-1,49.8],[s*20,4,49.8],.46,amber,7);
  tube([s*24.7,10,-36],[s*29,10,-24],2.2,outer);
  tube([s*29,10,-24],[s*29,7,24],2.2,bronze);
  tube([s*29,7,24],[s*22,4,41],2.2,outer);
  // Lateral triangular-frame booms with diagonals on all faces.
  const boss=s*76, root=s*27, points=(x)=>[[x,7,-12],[x,-9,-12],[x,-1,6]];
  for(let j=0;j<5;j++){
   const A=points(root+(boss-root)*j/5),B=points(root+(boss-root)*(j+1)/5);
   for(let i=0;i<3;i++){const k=(i+1)%3;tube(A[i],B[i],1.04,alloy,8);tube(A[i],A[k],.56,outer,7);tube(j%2===0?A[i]:B[i],j%2===0?B[k]:A[k],.56,steel,7);}
  }
  lathe([boss,-32,-7],[boss,20,-7],[[0,5,graphite],[.065,7.1,alloy],[.18,9.4,outer],[.24,9.4,steel],[.26,8,bronze],[.60,8,outer],[.63,10.3,steel],[.74,10.3,outer],[.84,8.7,alloy],[.91,8.7,outer],[1,5,steel]],16,true,true);
  for(let j=0;j<5;j++)tube([boss,-20+j*4,-16.2],[boss,-19+j*4,-16.45],.45,j%2?steel:amber,7);
  // Stack of dark radiator channels on each crescent-backed panel.
  const rad=(u,v,y)=>[s*(36+32*u),y,-21+v*48-9*u];
  for(let b=0;b<2;b++){
   for(const y of [8.6,-6.3]){
    const want=y>0?[0,1,0]:[0,-1,0],v0=.02+.49*b,v1=v0+.43;
    plate(rad(0,v0,y),rad(1,v0+.038,y),rad(1,v1-.04,y),rad(0,v1,y),1.65,outer,want);
    for(let j=0;j<13;j++){
      const u=.04+j*.07, dy=y+(y>0?.85:-.85);
      plate(rad(u,v0+.059,dy),rad(u+.035,v0+.064,dy),rad(u+.035,v1-.055,dy),rad(u,v1-.050,dy),.48,tint(alloy,.61+(.12*(j%3))),want,outer);
    }
    tube(rad(.012,v0+.04,y+.8),rad(.99,v0+.05,y+.8),.58,alloy,8);
    tube(rad(.012,v1-.045,y+.8),rad(.99,v1-.065,y+.8),.58,alloy,8);
   }
  }
  lathe([s*17,19,-27],[s*17,19,18],[[0,3,alloy],[.1,5,outer],[.2,5.7,steel],[.78,5.7,alloy],[.85,5,bronze],[1,3.2,outer]],16,true,true);
  for(let j=0;j<4;j++){const z=-19+j*8;lathe([s*17,19,z],[s*17,19,z+1.5],[[0,5.8,outer],[.16,6.25,alloy],[.84,6.25,steel],[1,5.8,outer]],15,false,true)}
 }
 const x=-10,z=-24;
 lathe([x,18,z],[x,32,z],[[0,5,steel],[.17,6.4,outer],[.73,3.7,alloy],[1,3.2,outer]],12,true,true);
 tube([x,29,z],[x,47,z],.65,alloy,8);
 tube([x,36,z],[x+8,36,z],.47,alloy,7);tube([x,45.5,z],[x,47,z],.85,nav,8);
 for(let j=0;j<9;j++){
   const z= -30+j*8;panel(4,23.76,z,13,5.5,j%3?steel:alloy);
   if(j%2===0)tube([6,24.3,z],[9,24.3,z],.48,amber,8);
 }
 tube([-8,-19,-26],[-12,-25,-19],1.1,bronze);tube([-12,-25,-19],[-12,-25,24],1.1,bronze);
 return{P,N,C,E};
}

function createDebris(compact=false){
 const G=orbitalMesh(),{P,N,C,E,TAU,tint,steel,alloy,outer,graphite,bronze,amber,white,nav,hazard,add,sub,mul,mix,unit,tri,quad,cap,lathe,tube,plate,panel,cable}=G;
 // Relay bus: curved capped pressure vessel and detachable protective jacket.
 lathe([-15,-19,-9],[-15,-12,38],[[0,9,outer],[.075,14,alloy],[.2,17,steel],[.25,17,bronze],[.27,16,outer],[.70,16,steel],[.73,17.4,alloy],[.82,17.4,outer],[.91,15,alloy],[1,10,outer]],compact?12:24,true,true);
 for(const t of compact?[.14,.83]:[.14,.42,.61,.83]){
   const aa=mix([-15,-19,-9],[-15,-12,38],t), bb=add(aa,[0,.38,2.9]);
   lathe(aa,bb,[[0,17.3,outer],[.22,18.3,alloy],[.78,18.3,alloy],[1,17.3,outer]],compact?10:24,false,true);
 }
 for(let j=0;j<7;j+=compact?3:1){
  const a=[-24,1,5+j*4.3],b=[-10,2,5+j*4.3];
  tube(a,b,.8,j%3===1?bronze:outer,8);
  if(j%3===2)tube([-17,3,5+j*4.3],[-11,3,5+j*4.3],.31,amber,7);
 }
 const O=[-22,8,-13],ax=[1,0,0],ay=[0,.65,-.76],az=[0,.76,.65],rf=39;
 const q=(r,a,extra=0)=>add(add(add(O,mul(ax,r*Math.cos(a))),mul(ay,r*Math.sin(a))),mul(az,r*r/(rf*3.5)+extra));
 // Damaged offset paraboloid: several skins missing, with thin rim and exposed ribs.
 const skin=(i,j)=>!(i>=5&&i<=9&&j>=3)&&!(i>=10&&i<=12&&j>=4)&&!(i===4&&j===4);
 for(let sector=0;sector<(compact?16:30);sector++){
  const slices=compact?16:30,i=Math.floor(sector*30/slices),a=TAU*sector/slices,b=TAU*(sector+1)/slices;
  for(let j=0;j<5;j++){
   const r1=rf*(.03+j*.193),r2=rf*(.03+(j+1)*.193);
   if(skin(i,j)){
    const mat=tint(j%2?steel:alloy,.85+.16*Math.sin(i*4+j)**2);
    quad(q(r1,a+.005),q(r2,a+.005),q(r2,b-.005),q(r1,b-.005),mat,az);
    quad(q(r1,b-.005,-.67),q(r2,b-.005,-.67),q(r2,a+.005,-.67),q(r1,a+.005,-.67),outer,mul(az,-1));
   } else if(!compact&&j>2&&skin((i+29)%30,j))tube(q(r1,a),q(r2,a+.022),.36,bronze,7);
  }
  if(!compact&&i%2===0){const t=a+.03;for(let j=0;j<5;j++)tube(q(5+j*6.8,t,-.96),q(5+(j+1)*6.8,t,-.96),i%4?.5:.76,steel,8);}
  if(skin(i,4))tube(q(rf,a),q(rf,b),.63,alloy,compact?4:8);
 }
 lathe(add(O,mul(az,-17)),add(O,mul(az,5)),[[0,4.5,graphite],[.13,6,alloy],[.27,5,outer],[.72,5,steel],[1,3.5,bronze]],compact?8:15,true,true);
 const tip=add(O,mul(az,30));
 for(let k=0;k<3;k++){const a=-.7+k*TAU/3,A=q(rf*.72,a,-.3);tube(A,mix(A,tip,.64),.64,outer,8);tube(mix(A,tip,.64),tip,.43,alloy,7);}
 lathe(add(O,mul(az,24)),add(O,mul(az,31)),[[0,2.6,alloy],[.25,3.7,outer],[.68,3.7,bronze],[1,2.4,nav]],compact?7:14,true,true);
 // Fragmented solar wing, double side truss through shattered plate, exposed cable.
 const wing=(x,y,z)=>[x,y+2.5*Math.sin(x*.021)+.012*z,z+.10*x];
 for(let j=0;j<11;j++){const x0=3+j*7.0,x1=x0+7;
   for(const z of [-20,13])tube(wing(x0,-9,z),wing(x1,-9,z),.71,alloy,compact?4:8);
   if(!compact||j%2===0)tube(wing(x0,-9,-20),wing(x1,-9,13),.43,steel,compact?4:7);
   for(let k=0;k<6;k++){
     if((j>=8&&(k===2||k===3||j===10&&k>1))||(j===7&&k===3)||(j===5&&k===5))continue;
     const z=-18+k*5.0, yt=-8;
     const bb=wing(x1-.55,yt,z-.4), cc=wing(x1-.55,yt,z+3.92);
     if(j===7&&k===4){tri(wing(x0+.2,yt,z),bb,wing(x0+.3,yt,z+4),[.19,.31,.46],[0,1,0]);continue;}
     const aa=wing(x0+.35,yt,z-.4),dd=wing(x0+.35,yt,z+3.92),mat=tint([.18,.30,.46],.75+.45*Math.sin(8*j+k*7)**2);
     if(compact){quad(aa,bb,cc,dd,mat,[0,1,0]);quad(dd,cc,bb,aa,mat,[0,-1,0]);}
     else plate(aa,bb,cc,dd,.64,mat,[0,1,0],outer);
     if(!compact&&j%3!==1)tube(wing(x0+.85,yt+.08,z-.04),wing(x1-1.13,yt+.08,z-.04),.09,alloy,6);
   }
 }
 for(let j=0;j<5;j+=compact?4:1){
  const A=[67+j*.9,-8,9-j*1.2],B=[70+j*.9,-12+j*.48,7-j*1.2],C=[77+j*.54,-15-j*.8,10+j*.8],D=[87+j*.39,-18+j*.8,9+j*1.9];
  cable([A,B,C,D],.19+j*.02,j%3===0?amber:bronze);
 }
 tube([-29,-11,28],[-53,-9,45],1.31,outer,10);tube([-53,-9,45],[-80,-2,64],.63,alloy,8);tube([-79.8,-2.1,63.8],[-80.6,-1.92,64.4],.61,nav,8);
 const {0:mn,1:mx}=[P.reduce((m,v,i)=>i%3===0?Math.min(m,v):m,999),P.reduce((m,v,i)=>i%3===0?Math.max(m,v):m,-999)];
 for(let j=0;j<P.length;j+=3)P[j]-=(mn+mx)*.5;
 return{P,N,C,E};
}
// Runtime bridge for the original ship and ring-debris model library. Load once; clone shared meshes.
const meshBanks=new WeakMap();
function bank(THREE){
 let out=meshBanks.get(THREE);
 if(out)return out;
 const alloy=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,metalness:.43,roughness:.52});
 const stone=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,metalness:.07,roughness:.82});
 const glow=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
 for(const [m,k] of [[alloy,0],[stone,1]]){
  m.customProgramCacheKey=()=>k===0?'ring-art-alloy-1':'ring-art-stone-1';
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 artP;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nartP=position;');
   shader.fragmentShader='varying vec3 artP;\nfloat artHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat artNoise(vec3 p){vec3 a=floor(p),t=fract(p); t=t*t*(3.-2.*t); return mix(mix(mix(artHash(a),artHash(a+vec3(1,0,0)),t.x),mix(artHash(a+vec3(0,1,0)),artHash(a+vec3(1,1,0)),t.x),t.y),mix(mix(artHash(a+vec3(0,0,1)),artHash(a+vec3(1,0,1)),t.x),mix(artHash(a+vec3(0,1,1)),artHash(a+vec3(1,1,1)),t.x),t.y),t.z);}\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat ringArtWear=artNoise(artP*.47)*.66+artNoise(artP*1.7)*.34; diffuseColor.rgb *= '+(k===0?'(.81+ringArtWear*.35)':'(.68+ringArtWear*.52)')+';');
  };
 }
 out={alloy,stone,glow,geo:new Map(),raw:new Map()};meshBanks.set(THREE,out);return out;
}
const geobuild={
 carrier:createShip,enemy:createEnemy,player:createPlayer,
 rock:createRock,ice:createIce,meteor:createMeteor,station:createStation,relay:createDebris
};
function rawModel(THREE,key){const cache=bank(THREE);if(!cache.raw.has(key))cache.raw.set(key,geobuild[key]());return cache.raw.get(key);}
export function artGeometry(THREE,key,section='full',detail='full'){
 const cache=bank(THREE),id=key+'/'+section+'/'+detail;
 if(cache.geo.has(id))return cache.geo.get(id);
 // One smooth-shaded field mesh per kind. No in-flight change of the topology.
 const isField=(detail==='field'||detail==='distant')&&['rock','ice','meteor'].includes(key);
 const model=isField?buildOrbitalGeology(key,detail==='distant'?1:2):key==='relay'&&detail==='silhouette'?createDebris(true):rawModel(THREE,key),a=[[],[],[]],b=[[],[],[]];const {P,N,C,E}=model;
 for(let i=0,j=0;i<P.length;i+=9,j+=3){
  const avg=(P[i+2]+P[i+5]+P[i+8])/3,x=(P[i]+P[i+3]+P[i+6])/3;
  const part=avg<18&&Math.abs(x)>60?(x<0?'left':'right'):(avg<0?'aft':'fore');
  if(section!=='full'&&part!==section)continue;
  const dest=E[j]>.025?b:a;
  for(let p=0;p<9;p++){dest[0].push(P[i+p]);dest[1].push(N[i+p]);dest[2].push(dest===b?Math.min(1,C[i+p]*(.80+E[j]*.22)):Math.pow(C[i+p],key==='player'?1.47:key==='carrier'||key==='enemy'?1.21:1.0));}
 }
 const g=new THREE.BufferGeometry();
 const rows=a.map((v,i)=>v.concat(b[i]));
 rows.forEach((v,i)=>g.setAttribute(['position','normal','color'][i],new THREE.Float32BufferAttribute(v,3)));
 if(a[0].length)g.addGroup(0,a[0].length/3,0); if(b[0].length)g.addGroup(a[0].length/3,b[0].length/3,1);
 g.computeBoundingBox();g.computeBoundingSphere();cache.geo.set(id,g);return g;
}
export function artMesh(THREE,key,{section='full',detail='full',clippingPlanes=null,scale=1}={}){
 const cache=bank(THREE),isRock=key==='rock'||key==='ice'||key==='meteor';
 const shared=[isRock?cache.stone:cache.alloy,cache.glow];
 const mats=clippingPlanes?shared.map(m=>{const n=m.clone();n.clippingPlanes=clippingPlanes;n.onBeforeCompile=m.onBeforeCompile;n.customProgramCacheKey=m.customProgramCacheKey;return n}):shared;
 const mesh=new THREE.Mesh(artGeometry(THREE,key,section,detail),mats);
 mesh.name='RingArt / '+key+'/'+section;mesh.userData.ringArtAsset=key;
 if(Array.isArray(scale))mesh.scale.set(...scale);else mesh.scale.setScalar(scale);
 return mesh;
}
