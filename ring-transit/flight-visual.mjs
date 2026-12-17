import {damageStage} from './mission.mjs';
import {fieldShape,rockPose} from './rock-shape.mjs';
import * as T from './vendor/three.module.min.js';
import {END, GATE_RADIUS, MAX_SPEED, randomFrom, ENEMY_COUNT, foesRemaining, RIFT, STATION, MINE, clearShot, allCraft, gateOpen, blueGateScale, PORTAL, RED_RIFT_PLANE, RED_RIFT_RIM, RED_RIFT_UV_SPAN, TURRETS, CARRIER_HULL} from './flight-core.mjs';
import {saturn, roughRock, fracturedMaterial, makeShip, noiseGL,textureHalo,artMesh} from './visual-assets.mjs';
const PI=Math.PI,TAU=2*PI;
export const SHOT_COLORS=Object.freeze([Object.freeze([0xb5edff,0x2689ff,0x147aff]),Object.freeze([0xff969d,0xff253e,0xe90c2d])]);
export function rockFieldKind(b){return b.meteor?2:b.ice?1:0;}
export function rockFieldVisibility(distance,r,x=0,meteor=false){
 const limit=r>15?2940:2260;
 const t=T.MathUtils.clamp((limit-distance)/440,0,1);
 // The simulation recycles meteors at x=±2500. Be fully faded out on both sides of the wrap.
 const wrap=meteor?1-T.MathUtils.smoothstep(Math.abs(x),2330,2480):1;
 return t*t*(3-2*t)*wrap;
}
const vert='varying vec2 Q; varying vec3 P; void main(){Q=uv;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const shader=(fragmentShader,uniforms,opts={})=>new T.ShaderMaterial({vertexShader:vert,fragmentShader,uniforms,...opts});

// Bake fixed parts once, in the parent's local space. Moving doors, barrels,
// and fracture groups keep their independent transforms and draw calls.
function bakeParts(group,exclude=[]) {
 const byMaterial=new Map();
 for(const child of group.children){
  if(!child.isMesh||Array.isArray(child.material)||child.isInstancedMesh||child.material.transparent||exclude.includes(child))continue;
  const list=byMaterial.get(child.material)??[];
  list.push(child);byMaterial.set(child.material,list);
 }
 for(const [material,parts] of byMaterial) {
  if(parts.length<2)continue;
  const positions=[],normals=[],uv=[],indices=[];
  const v=new T.Vector3(),nm=new T.Matrix3();
  for(const part of parts) {
   part.updateMatrix();nm.getNormalMatrix(part.matrix);
   const {position,normal,uv:tex}=part.geometry.attributes,offset=positions.length/3;
   for(let i=0;i<position.count;i++) {
    v.fromBufferAttribute(position,i).applyMatrix4(part.matrix);positions.push(v.x,v.y,v.z);
    v.fromBufferAttribute(normal,i).applyNormalMatrix(nm);normals.push(v.x,v.y,v.z);
    uv.push(tex?.getX(i)??0,tex?.getY(i)??0);
   }
   const index=part.geometry.index;
   for(let i=0;i<(index?.count??position.count);i++)indices.push(offset+(index?index.getX(i):i));
   group.remove(part);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
  group.add(new T.Mesh(geom,material));
 }
}

// Filter the plating at distance. The leading edge of the transit plane lights
// only the exposed slice of the hull, including individual moving mounts.
function plateFinish(material,scale,transit=false){
 material.customProgramCacheKey=()=> 'ceramic-'+scale+'-'+transit;
 material.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 plateP,faceN;varying float wake;\n'+sh.vertexShader;
  sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 localPanel=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     localPanel=instanceMatrix*localPanel;
    #endif
    plateP=localPanel.xyz*${scale.toFixed(4)};
    faceN=normal;
    wake=(modelMatrix*localPanel).z-(${PORTAL.z.toFixed(2)});
  `);
  sh.fragmentShader='varying vec3 plateP,faceN;varying float wake;\n'+noiseGL+'\n'+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 an=abs(faceN);
    vec2 tile=(an.y>max(an.x,an.z)?plateP.xz:an.x>an.z?plateP.zy:plateP.xy)*vec2(.76,1.42);
    vec2 fp=fwidth(tile);
    tile.x+=floor(tile.y)*.31;
    vec2 edge=.5-abs(fract(tile)-.5);
    float k=1.-smoothstep(.12,.59,max(fp.x,fp.y));
    float line=min(edge.x,edge.y*.68);
    float seam=1.-smoothstep(.003,.014+min(.027,length(fp)*.25),line);
    float chip=noise(tile*122.);
    float weather=noise(tile*2.7)*.52+noise(tile*9.3)*.29+noise(tile*vec2(13.,82.))*.19;
    float nut=1.-smoothstep(.009,.019,length(edge-vec2(.041,.058)));
    float wear=step(.63,chip)*exp(-abs(line-.023)*47.);
    diffuseColor.rgb*=.67+.26*hash(floor(tile))+.39*weather+k*(.078*chip-.58*seam-.7*nut);
    diffuseColor.rgb+=k*vec3(.20,.172,.128)*wear;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.49,.28),.44*smoothstep(.57,.76,weather));`);
  if(transit)sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=vec3(1.,.062,.013)*(.39*exp(-abs(wake)*.054)+1.45*exp(-abs(wake)*.48));`);
 };
 return material;
}

function createSky(scene) {
 const sky=new T.Mesh(new T.SphereGeometry(3100,44,24),shader([
 'varying vec3 P;',noiseGL,
 'void main(){vec3 p=normalize(P);vec2 uv=vec2(atan(p.z,p.x)*.15915+.5,asin(p.y)*.31831+.5);',
 'float y=dot(p,normalize(vec3(.42,.83,.20)));',
 'float flow=neb(uv*vec2(12.,24.)+vec2(1.,8.));float haze=neb(uv*vec2(39.,40.)+flow*3.);',
 'float band=exp(-12.*pow(abs(y+.20*(flow-.5)),2.));',
 'vec3 c=vec3(.012,.018,.035);c+=band*(vec3(.091,.145,.27)*pow(flow,2.3)+vec3(.12,.084,.145)*pow(haze,3.4));',
 'c+=vec3(.07,.085,.12)*pow(max(0.,dot(p,normalize(vec3(-.72,.35,-.57)))),17.);',
 'float seam=y-.08+.27*(flow-.49)+.092*(haze-.43);',
 'float dust=exp(-abs(seam)*10.);',
 'c+=vec3(.048,.107,.159)*dust*(.30+.89*haze)*smoothstep(.16,.74,flow);',
 'c+=vec3(.168,.082,.043)*exp(-abs(seam+.061)*23.)*haze*haze;',
 'c*=1.-.51*exp(-abs(seam+.026)*66.)*flow;',
 'gl_FragColor=vec4(c,1.);}'
 ].join('\n'),{},{side:T.BackSide,depthWrite:false}));
 sky.renderOrder=-100;scene.add(sky);
 const rnd=randomFrom(2263),p=[],c=[],sizes=[];
 for(let i=0;i<9500;i++){
  const z=2*rnd()-1,a=TAU*rnd(),r=Math.sqrt(1-z*z),l=8600+rnd()*80;
  p.push(Math.cos(a)*r*l,z*l,Math.sin(a)*r*l);
  const b=.25+.75*rnd()**2,q=rnd();
  c.push(b*(.70+q*.30),b*(.79+q*.17),b*(1.-q*.30)); sizes.push(rnd()<.021?3.8+rnd()*2:.85+rnd()*1.22);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('tint',new T.Float32BufferAttribute(c,3));geo.setAttribute('size',new T.Float32BufferAttribute(sizes,1));
 const stars=new T.Points(geo,new T.ShaderMaterial({vertexShader:'attribute vec3 tint;attribute float size;varying vec3 C;void main(){gl_PointSize=size;C=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 C;void main(){vec2 p=(gl_PointCoord-.5)*2.;float r=length(p);float l=exp(-r*r*5.)*(1.-smoothstep(.70,1.,r));gl_FragColor=vec4(C,l);}',depthWrite:false,transparent:true,blending:T.AdditiveBlending}));
 stars.renderOrder=0;scene.add(stars);
 return {sky,stars};
}
// Persistent presentation-only wreckage: leave a broad clear center and two ways around.
function exitWreck(scene) {
 const root=new T.Group();root.visible=false;scene.add(root);
 const plate=new T.Shape();
 plate.moveTo(-.5,-.22);plate.lineTo(-.31,-.49);plate.lineTo(.36,-.41);plate.lineTo(.50,-.10);
 plate.lineTo(.28,.15);plate.lineTo(.39,.43);plate.lineTo(-.27,.49);plate.lineTo(-.49,.21);plate.closePath();
 const body=new T.ExtrudeGeometry(plate,{depth:.12,bevelEnabled:true,bevelSize:.034,bevelThickness:.021,bevelSegments:1});
 const ridge=new T.BoxGeometry(.71,.028,.017);
 const cast=new T.IcosahedronGeometry(.60,0);
 const alloy=new T.MeshStandardMaterial({color:0x536779,metalness:.56,roughness:.54,emissive:0x153c70,emissiveIntensity:.5,flatShading:true});
 const cold=new T.MeshStandardMaterial({color:0x6cbbec,metalness:.23,roughness:.38,emissive:0x286dbc,emissiveIntensity:.8,flatShading:true});
 const graphite=new T.MeshStandardMaterial({color:0x283746,metalness:.4,roughness:.66,emissive:0x19354e,emissiveIntensity:.38,flatShading:true});
 const trim=new T.MeshBasicMaterial({color:0x65a4d0,toneMapped:false});
 const rnd=randomFrom(630115),pieces=[];
 for(let i=0;i<96;i++){
  const big=i<14, side=i%2?1:-1, gap=31+rnd()*(big?105:170);
  const z=25+rnd()*405, y=(rnd()-.5)*(big?105:190);
  const ice=!big&&i%3===0;
  const obj=new T.Mesh(big?body:cast,big?alloy:ice?cold:graphite);
  if(big){
   for(const y of [-.23,-.10]){
    const line=new T.Mesh(ridge,trim);line.position.set(0,y,.144);line.rotation.z=.18;obj.add(line);
   }
  }
  root.add(obj);
  const size=big?8+rnd()*19:.8+rnd()*(ice?4.2:3);
  pieces.push({obj,base:new T.Vector3(END.x+side*gap,END.y+y,END.z+z),axis:new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),speed:.05+rnd()*.19,phase:rnd()*TAU,scale:new T.Vector3(size,size*(.4+rnd()*.75),size*(ice?1.5:.55+rnd()*.64))});
 }
 return (s,t)=>{
  root.visible=s.carrier.phase==='open';
  if(!root.visible)return;
  const easing=.18+.82*T.MathUtils.smoothstep(s.carrier.age,0,2.6);
  for(const p of pieces){
   p.obj.position.copy(p.base).addScaledVector(p.axis,Math.sin(t*.20+p.phase)*7.5);
   p.obj.quaternion.setFromAxisAngle(p.axis,p.phase+t*p.speed);
   p.obj.scale.copy(p.scale).multiplyScalar(easing);
  }
 };
}
function gateVisual(scene) {
 const group=new T.Group();group.position.copy(END);group.visible=false;scene.add(group);
 const time={value:0};
 const disk=new T.Mesh(new T.PlaneGeometry(GATE_RADIUS*2.78/.99,GATE_RADIUS*2.78/.99),shader([
 'varying vec2 Q;uniform float t;',noiseGL,
 'void main(){vec2 q=(Q-.5)*2.78;float r=length(q),a=atan(q.y,q.x);',
 'float w=a-r*7.9+t*.74;float spin=neb(vec2(cos(w),sin(w))*2.5+vec2(5.2*r,t*.11));',
 'float fil=sin(6.*w+spin*4.+r*4.5+t*.90);float arm=pow(max(0.,fil),4.2)*.65+spin*.35;',
 'float hot=exp(-pow((r-.91)*15.,2.));float blaze=exp(-pow((r-.99)*43.,2.));',
 'float fade=smoothstep(.33,.63,r)*(1.-smoothstep(.94,1.33,r));float inner=exp(-pow((r-.46)*29.,2.));',
 'vec3 base=vec3(.018,.057,.14);vec3 plasma=mix(vec3(.024,.22,.75),vec3(.26,.77,1.),clamp(arm+.23*hot,0.,1.));',
 'vec3 c=base+plasma*(.54*fade+.68*hot+1.25*blaze+2.4*fade*arm)+vec3(.17,.31,.58)*inner*(.25+arm);',
 'float disk=1.-smoothstep(.44,.56,r);c=mix(c,vec3(.005,.013,.044),disk*.93);',
 'float opacity=max(disk*.98,(fade*(.32+.85*arm)+.71*hot+.42*blaze));',
 'gl_FragColor=vec4(c,clamp(opacity,0.,1.));}'
 ].join('\n'),{t:time},{side:T.DoubleSide,transparent:true,depthWrite:false}));
 disk.renderOrder=5;group.add(disk);
 const pulse={value:0};
 const sealed=new T.Mesh(new T.PlaneGeometry(GATE_RADIUS*2.13,GATE_RADIUS*2.13),shader([
  'varying vec2 Q;uniform float t,hit;',
  'void main(){vec2 v=(Q-.5)*2.1;float r=length(v),a=atan(v.y,v.x);',
  'float mask=1.-smoothstep(.94,1.02,r);float rim=exp(-pow((r-.943)*54.,2.));',
  'float g=pow(abs(sin((v.x+v.y)*39.)),14.)*.55+pow(abs(sin((v.x-v.y)*39.)),14.)*.55;',
  'float scan=exp(-pow((v.y-sin(t*.9)*.83)*22.,2.));',
  'float sectors=pow(max(0.,cos(a*24.)),11.)*exp(-pow((r-.875)*48.,2.));',
  'float center=smoothstep(.25,.7,r);vec3 c=mix(vec3(.45,.19,.065),vec3(1.,.68,.29),rim*.58+scan*.23+hit*.42);',
  'gl_FragColor=vec4(c,mask*(.13+g*.27+scan*.18+sectors*.57+rim*.68+hit*.21)*(.73+.27*center));}'
 ].join('\n'),{t:time,hit:pulse},{side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false}));
 sealed.renderOrder=8;group.add(sealed);
 const lens=textureHalo(),mist=new T.Sprite(new T.SpriteMaterial({map:lens,color:0x247cff,opacity:.30,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 mist.scale.setScalar(GATE_RADIUS*5.8);mist.position.z=-.7;mist.renderOrder=4;group.add(mist);
 const rnd=randomFrom(4214), specs=[],n=600,xyz=new Float32Array(n*3), colors=new Float32Array(n*3);
 for(let i=0;i<n;i++){specs.push([rnd()*TAU,rnd(),rnd(),rnd()]);colors.set([.10+rnd()*.37,.42+rnd()*.47,.82+rnd()*.18],i*3);}
 const geom=new T.BufferGeometry();const at=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);geom.setAttribute('position',at);geom.setAttribute('color',new T.BufferAttribute(colors,3));
 const point=new T.Points(geom,new T.PointsMaterial({map:lens,color:0xffffff,size:1.45,vertexColors:true,transparent:true,opacity:.90,depthWrite:false,blending:T.AdditiveBlending}));
 point.frustumCulled=false;point.renderOrder=7;group.add(point);
 return (now,remaining,justHit,scale)=>{group.visible=scale>0;if(!group.visible)return;group.scale.setScalar(scale);time.value=now;sealed.visible=remaining>0;pulse.value=Math.exp(-justHit*4.5);for(let i=0;i<n;i++){const [phi,f,z,v]=specs[i], phase=(f+now*(.18+v*.10))%1, r=GATE_RADIUS*(.49+1.01*(1-phase)**.72), a=phi+now*(.35+.55*v)+phase*1.65;
  xyz.set([r*Math.cos(a),r*Math.sin(a),(z-.5)*22*(1-phase)+Math.sin(a*3.)*1.4],i*3);
 }at.needsUpdate=true;};
}
// A few small ice slivers anchored in world space. Recycle out of view at the
// boundary, without creating obstacles or following the player's rotation.
function makeFlecks(scene){
 const rng=randomFrom(1733),n=206;
 const origins=Array.from({length:n},()=>[rng()*114,rng()*114,rng()*114,.018+rng()**3*.111]);
 const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xa4c4ce}),n);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;scene.add(mesh);
 const o=new T.Object3D(),wrap=(x,c)=>x-114*Math.floor((x-c+57)/114);
 return (p,t)=>{
  let i=0;
  for(const [x,y,z,r] of origins){
   o.position.set(wrap(x,p.x),wrap(y,p.y),wrap(z,p.z));
   const d=o.position.distanceToSquared(p);
   if(d>56*56||d<8)continue;
   const a=r*T.MathUtils.smoothstep(d,8,38)*(1-T.MathUtils.smoothstep(d,1400,3100));
   o.scale.set(a,a*.36,a*1.7);o.rotation.set(x+.34*t,y+.65*t,z);
   o.updateMatrix();mesh.setMatrixAt(i++,o.matrix);
  }
  mesh.count=i;mesh.instanceMatrix.needsUpdate=true;
 };
}

function detailShip(body) {
 const armor=new T.MeshStandardMaterial({color:0x5e6e7d,roughness:.69,metalness:.58});
 const steel=new T.MeshStandardMaterial({color:0x87949d,roughness:.48,metalness:.72});
 const deep=new T.MeshStandardMaterial({color:0x1b2b39,roughness:.8,metalness:.46});
 const cyan=new T.MeshStandardMaterial({color:0x527670,emissive:0x208b97,emissiveIntensity:1.5});
 const chip=new T.MeshStandardMaterial({color:0x9d7150,roughness:.75,metalness:.48});
 function piece(g,m,x,y,z){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);body.add(mesh);return mesh;}
 const box=(m,x,y,z,w,h,d)=>piece(new T.BoxGeometry(w,h,d),m,x,y,z);
 const rnd=randomFrom(19);
 for(const side of [-1,1]){
  const strake=box(armor,side*.213,.293,-.63,.065,.022,.72);strake.rotation.y=-side*.21;
  const wire=box(deep,side*.166,.294,-.66,.017,.008,.68);wire.rotation.y=-side*.19;
  for(let i=0;i<8;i++){
   const z=-.38-i*.117,x=.309-i*.025;
   const hinge=box(steel,side*x,.292,z,.052,.011,.052); hinge.rotation.y=-side*.2;
   box(i%4?deep:cyan,side*(x+.033),.292,z+.010,.071,.008,.021);
   const bolt=piece(new T.CylinderGeometry(.012,.012,.014,6),deep,side*(x-.017),.302,z);
   bolt.rotation.y=.3+i*.42;
  }
  for(let i=0;i<24;i++){
   const z=-.08-rnd()*1.14,x=(.09+rnd()*.046)*(1+(z+1.25)*1.4);
   const scuff=box(i%3?deep:chip,side*x,.290+rnd()*.001,z,.009+rnd()*.022,.0014,.006+rnd()*.030);
   scuff.rotation.y=rnd()*.9;
  }
 }
 for(const side of [-1,1]){
  const rib=box(steel,side*.26,.298,-.63,.051,.021,.62);rib.rotation.y=-side*.24;
  for(let k=0;k<4;k++){
   const stripe=box(k%2?chip:deep,side*(.19-k*.018),.296,-1.065-k*.046,.075,.008,.023);stripe.rotation.y=side*.34;
  }
  box(cyan,side*.115,.300,-1.282,.044,.009,.082);
 }
 for(let j=0;j<4;j++)box(deep,0,.337,-.74-j*.043,.145-j*.016,.005,.014);
 for(const side of [-1,1]){
  const bright=box(steel,side*.072,.336,-1.07,.013,.006,.23);bright.rotation.y=side*.24;
 }
 // Inspection cover, ribbed rails, recessed fasteners and live coolant strips.
 const gold=new T.MeshStandardMaterial({color:0xff982f,metalness:.36,roughness:.52});
 const dark=new T.MeshStandardMaterial({color:0x0f1722,metalness:.41,roughness:.51});
 for(const mat of [armor,deep,chip,steel])plateFinish(mat,10);
 const studs=new T.CylinderGeometry(.007,.007,.003,8);
 for(const side of [-1,1]){
  const rail=(mat,x,y,z,w,h,d,angle=.47)=>{
   const r=box(mat,x*side,y,z,w,h,d);r.rotation.y=side*angle;return r;
  };
  rail(deep,.087,.338,-1.126,.049,.012,.265);
  rail(steel,.103,.344,-1.12,.008,.01,.251);
  rail(gold,.071,.345,-1.16,.019,.003,.136);
  for(let j=0;j<5;j++)rail(j===0?gold:armor,.093+j*.0104,.347,-1.106+j*.021,.027,.007,.011,-.03);
  for(let j=0;j<3;j++){
   const z=-1.161+j*.049,x=(.104+j*.027)*side;
   piece(studs,dark,x,.338,z);
   box(steel,x,.34,z,.009,.001,.0019).rotation.y=side*.42;
  }
  rail(deep,.141,.304,-1.253,.056,.023,.168,.33);
  rail(armor,.169,.314,-1.232,.011,.01,.143,.33);
  for(let j=0;j<6;j++)rail(j===5?steel:cyan,.119+j*.0074,.317,-1.315+j*.022,.033,.004,.012,-.08);
  rail(gold,.22,.291,-1.167,.012,.004,.144,.29);
 }
 box(dark,0,.338,-1.098,.087,.006,.127);
 box(armor,0,.342,-1.098,.082,.004,.122);
 box(dark,0,.345,-1.134,.071,.003,.03);
 for(let j=0;j<4;j++)box(steel,0,.347,-1.145+j*.007,.066,.002,.0026);
 const c=document.createElement('canvas');c.width=384;c.height=320;
 const a=c.getContext('2d');a.fillStyle='#dee2d9';a.font='bold 108px Consolas';a.fillText('VT-08',37,157);
 a.fillStyle='#ffaf48';a.fillRect(38,187,302,17);a.font='bold 44px monospace';a.fillText('NO STEP',40,260);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const decal=piece(new T.PlaneGeometry(.078,.071),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.86}),0,.345,-1.08);decal.rotation.x=-PI/2;
 bakeParts(body);
 return cyan;
}
export function createVisual(canvas) {
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 const nativeScale=Math.min(devicePixelRatio||1,1.38);renderer.setPixelRatio(nativeScale);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.localClippingEnabled=true;renderer.toneMappingExposure=1.43;
 const scene=new T.Scene();scene.fog=new T.FogExp2(0x080f20,.00094);
 const capital=makeCapital(scene),battle=combatVisual(scene,capital),mine=makeMine(scene),rift=makeRift(scene),orbitalProps=makeOrbitalProps(scene);
 const camera=new T.PerspectiveCamera(65,1,.11,13800);scene.add(camera);
 const env=createSky(scene), sat=saturn(scene);const satOffset=new T.Vector3(-880,1110,-4400),moonOffset=new T.Vector3(2560,521,-3960);
 sat.group.scale.setScalar(686);
 const moonGeo=roughRock(199,true);
 const moon=new T.Mesh(moonGeo,fracturedMaterial(true));moon.rotation.set(.5,1,-.7);moon.scale.setScalar(121);moon.material.fog=false;scene.add(moon);
 const hemi=new T.HemisphereLight(0xbbdfff,0x54536d,1.75);scene.add(hemi);
 const sun=new T.DirectionalLight(0xffe0be,3.05);sun.position.set(-360,450,-260);scene.add(sun);
 const fill=new T.DirectionalLight(0x447bce,1.18);fill.position.set(210,-100,320);scene.add(fill);
 const sunGlare=new T.Sprite(new T.SpriteMaterial({map:textureHalo(),color:0xffdcb0,opacity:.45,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 const glareOffset=new T.Vector3(-2430,1367,-4400);sunGlare.scale.setScalar(960);scene.add(sunGlare);
 const hatch=new T.PointLight(0x8be6ff,.60,15,2);hatch.position.set(0,.4,-.65);camera.add(hatch);
 const ship=makeShip(scene);
 // Keep thrust effects and player transform; replace the static body artwork.
 for(const o of ship.body.children)if(!ship.engines.includes(o))o.visible=false;
 const playerArt=artMesh(T,'player',{scale:.030});
 playerArt.rotation.y=PI;playerArt.position.set(0,-.58,-1.22);
 ship.body.add(playerArt);
 const warm=new T.Color(0xff7728);
 const lamp=new T.PointLight(0x83caff,0,3.3,1.6);lamp.position.set(0,.27,-2.25);ship.body.add(lamp);
 const animateGate=gateVisual(scene),animateWreck=exitWreck(scene);
 const o=new T.Object3D(), quat=new T.Quaternion(), camOffset=new T.Vector3(), xaxis=new T.Vector3(1,0,0), zaxis=new T.Vector3(0,0,1);
 const fieldKeys=['rock','ice','meteor'],fieldMeshes=fieldKeys.map(key=>{
  const art=artMesh(T,key,{detail:'field'});
  return [fieldShape(key).geometry,art.material[0]];
 });
 const rockGroups=[],flecks=makeFlecks(scene),counts=new Uint32Array(3);
 let fieldWorld=null;
 function syncField(s){
  if(fieldWorld===s)return;
  // Allocate for the whole fixed simulation if necessary, never hide a visible obstacle because a bucket filled.
  const caps=[0,0,0];
  for(const b of s.rocks)if(!b.object)caps[rockFieldKind(b)]++;
  for(let i=0;i<3;i++){
   const cap=Math.max(64,2**Math.ceil(Math.log2(caps[i]||1)));
   if(rockGroups[i]?.instanceMatrix.count>=cap)continue;
   if(rockGroups[i]){scene.remove(rockGroups[i]);rockGroups[i].dispose();}
   const set=new T.InstancedMesh(...fieldMeshes[i],cap);
   set.instanceMatrix.setUsage(T.DynamicDrawUsage);set.frustumCulled=false;set.count=0;
   set.name='RingArt field / '+fieldKeys[i];scene.add(set);rockGroups[i]=set;
  }
  fieldWorld=s;
 }
 let lastFlight=null,boost=0,heatBounce=0,oldPhase=null,lastKill=0,shake=0, width=0,height=0,adapted=nativeScale,slow=0,biasWait=0;const view=new T.Frustum(), proj=new T.Matrix4(), sphere=new T.Sphere();
 const mobile=()=>canvas.clientWidth<700;
 function hit(intensity){shake=Math.max(shake,intensity);}
 function render(s,t,dt,reduced=false) {
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  slow=slow*.965+.035*dt;biasWait+=dt;
  if(biasWait>1.25&&slow>.041&&adapted>.71){adapted=Math.max(.70,adapted*.84);renderer.setPixelRatio(adapted);biasWait=0;}
  if(biasWait>4.8&&slow<.021&&adapted<nativeScale){adapted=Math.min(nativeScale,adapted+.08);renderer.setPixelRatio(adapted);biasWait=0;}
  if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=mobile()?76:63;camera.updateProjectionMatrix();}
  if(s!==lastFlight){
   lastFlight=s;boost=heatBounce=shake=lastKill=0;oldPhase=null;
  }
  const targetSpeed=reduced?0:T.MathUtils.smoothstep(s.speed,6,59);
  boost+=(targetSpeed-boost)*(1-Math.exp(-dt*4.2));
  const fov=(mobile()?76:63)+boost*5.2;
  if(Math.abs(fov-camera.fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
  if(s.carrier.phase==='breaking'&&oldPhase!=='breaking')heatBounce=.21;
  if(s.carrier.phase==='breaking'&&s.carrier.age>.32&&s.carrier.age<.50)
   heatBounce=Math.max(heatBounce,1.68*(1-T.MathUtils.smoothstep(s.p.distanceTo(s.carrier.p),180,860)));
  if(lastKill!==s.killSerial){
   const explosion=s.effects.find(e=>e.type==='enemy'&&e.t<.19);
   if(explosion)heatBounce=Math.max(heatBounce,1-T.MathUtils.smoothstep(explosion.p.distanceTo(s.p),12,190));
  }
  oldPhase=s.carrier.phase;lastKill=s.killSerial;
  heatBounce*=Math.exp(-dt*4.1);
  playerArt.rotation.z=reduced?0:-s.bank*.56;
  ship.body.position.copy(s.p);ship.body.quaternion.copy(s.q);ship.body.visible=!s.playerExploded;
  const pulse=s.carrier.phase==='emerging'?Math.sin(PI*Math.min(s.carrier.age/1.13,1))*.105:0;
  const strength=reduced?0:Math.max(shake,pulse);shake*=Math.exp(-dt*5.7);
  camOffset.set(Math.sin(t*72)*strength*.11,.615+Math.cos(t*88)*strength*.07,-.52).applyQuaternion(s.q);
  camera.position.copy(s.p).add(camOffset);
  camera.quaternion.copy(s.q).multiply(quat.setFromAxisAngle(xaxis,-.014+Math.sin(t*93)*strength*.034));
  camera.quaternion.multiply(quat.setFromAxisAngle(zaxis,strength*Math.sin(t*64)*.041));
  camera.updateMatrixWorld();
  env.sky.position.copy(camera.position);env.stars.position.copy(camera.position);
  sat.group.position.copy(camera.position).add(satOffset);
  moon.position.copy(camera.position).add(moonOffset);
  sunGlare.position.copy(camera.position).add(glareOffset);
  sat.uniforms.uTime.value=t;
  flecks(camera.position,t);
  for(const [i,e] of ship.engines.entries())e.material.opacity=(i%2?.15:.73)*(.15+s.speed/MAX_SPEED*.85);
  lamp.color.setHex(0x83caff).lerp(warm,Math.min(heatBounce*2,1));
  lamp.intensity=.16+.18*s.speed/MAX_SPEED+s.fireFlash*2.8+heatBounce*2.45;
  hatch.intensity=.47+Math.max(0,s.fireFlash)*9;
  animateGate(t,gateOpen(s)?0:1,s.elapsed-s.gateDeniedAt,blueGateScale(s));
  animateWreck(s,t);
  proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);view.setFromProjectionMatrix(proj);
  syncField(s);counts.fill(0);
  for(const b of s.rocks){
   if(b.object)continue;
   const dist=camera.position.distanceToSquared(b.p),reach=b.r>15?2940:2260;
   if(dist>=reach*reach)continue;
   const visible=rockFieldVisibility(Math.sqrt(dist),b.r,b.p.x,b.meteor);
   if(visible<=0)continue;
   sphere.center.copy(b.p);sphere.radius=b.r*1.10*visible;if(!view.intersectsSphere(sphere))continue;
   const i=rockFieldKind(b),m=rockGroups[i],slot=counts[i]++;
   o.position.copy(b.p);rockPose(b,o.rotation);
   o.scale.setScalar(b.r*1.10*visible);o.updateMatrix();m.setMatrixAt(slot,o.matrix);
  }
  rockGroups.forEach((g,i)=>{g.count=counts[i];g.visible=g.count>0;
   if(g.visible){g.instanceMatrix.clearUpdateRanges();g.instanceMatrix.addUpdateRange(0,16*g.count);g.instanceMatrix.needsUpdate=true;}});
  mine(t,camera);rift(s,t,camera);orbitalProps(s,t,camera);capital(s,t,dt);battle.draw(s,camera);
  renderer.render(scene,camera);
 }
 const labelPoint=new T.Vector3(), labelSide=new T.Vector3();
 function projectContacts(s){
  return allCraft(s).map(e=>{
   if(!e?.alive)return null;
   const distance=e.p.distanceTo(camera.position);
   if(distance>445||distance<3.5)return null;
   labelSide.copy(e.p).sub(camera.position);
   if(labelSide.dot(new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion))<.5)return null;
   labelPoint.copy(e.p).project(camera);
   if(labelPoint.z<-1||labelPoint.z>1||Math.abs(labelPoint.x)>.95||Math.abs(labelPoint.y)>.89||!clearShot(camera.position,e.p,s.rocks))return null;
   return {kind:e.escape?'escape':e.reinforcement?'wing':'main',x:(labelPoint.x*.5+.5)*100,y:(.5-labelPoint.y*.5)*100,distance,aim:e.windup>0};
  });
 }
 return {render,hit,projectContacts};
}

function makeInterceptor(role='wing'){
 const tone=role==='wing'?0x82bfff:role==='escape'?0x67ffb0:0xff9054;
 const root=new T.Group();root.scale.setScalar(1.22);
 const fighter=artMesh(T,'enemy',{scale:[.023,.022,.023]});
 // Only emissive stripes and exhaust change hue; the alloy remains neutral.
 const light=fighter.material[1].clone();
 light.onBeforeCompile=sh=>{
  sh.uniforms.ident={value:new T.Color(tone)};
  sh.fragmentShader='uniform vec3 ident;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float lamp=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
   diffuseColor.rgb=mix(diffuseColor.rgb,ident*lamp,.91);
  `);
 };
 light.customProgramCacheKey=()=> 'interceptor-light';
 fighter.material=[fighter.material[0],light];
 fighter.rotation.y=PI;root.add(fighter);
 const halo=textureHalo(),hot=new T.MeshBasicMaterial({color:tone,toneMapped:false});
 const small=new T.CylinderGeometry(.029,.108,.63,12);
 for(const side of [-1,1]){
  const nav=new T.Sprite(new T.SpriteMaterial({map:halo,color:tone,opacity:.55,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  nav.position.set(side*1.53,.10,1.17);nav.scale.setScalar(1.01);nav.renderOrder=5;root.add(nav);
  const glow=new T.Sprite(new T.SpriteMaterial({map:halo,color:tone,opacity:.58,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  glow.position.set(side*.644,0,2.05);glow.scale.setScalar(1.07);root.add(glow);
  const jet=new T.Mesh(small,hot);jet.position.set(side*.644,0,2.27);jet.rotation.x=PI/2;jet.name=side<0?'port':'starboard';root.add(jet);
 }
 const flash=new T.Mesh(new T.SphereGeometry(.22,12,8),new T.MeshBasicMaterial({color:0xc9f6ff,toneMapped:false}));
 flash.position.set(0,.09,-2.00);flash.visible=false;flash.name='charge';root.add(flash);
 return {root,flash};
}
// Classify only newly emitted sparks, never alter the simulation or its effects.
const contacts=new WeakMap();
export function surfaceType(e,s){
 if(contacts.has(e))return contacts.get(e);
 const p=e.p,b=s.carrier;
 const onHull=(b.phase==='combat'||b.phase==='breaking')&&CARRIER_HULL.some(([x,y,z,a,h,d])=>
  Math.abs(p.x-b.p.x-x)<a+1.3&&Math.abs(p.y-b.p.y-y)<h+1.3&&Math.abs(p.z-b.p.z-z)<d+1.3);
 const kind=onHull?'armor':p.distanceToSquared(s.p)<16?'player':'rock';
 contacts.set(e,kind);
 return kind;
}
function combatVisual(scene,capital){
 const proto=['main','wing','escape'].map(role=>makeInterceptor(role).root);
 const foes=Array.from({length:ENEMY_COUNT+6},(_,i)=>{
  const root=proto[i<ENEMY_COUNT?0:i<ENEMY_COUNT+3?1:2].clone();scene.add(root);
  return {root,flash:root.getObjectByName('charge'),jets:['port','starboard'].map(k=>root.getObjectByName(k))};
 });
 const axis=new T.Vector3(0,1,0),o=new T.Object3D(),v=new T.Vector3(),d=new T.Vector3();
 function batch(g,mat,count){const mesh=new T.InstancedMesh(g,mat,count);mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh;}
 const tracerGeom=new T.CylinderGeometry(1,1,1,6);
 const bolt=batch(tracerGeom,new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),96);
 const halo=batch(tracerGeom,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.37,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}),96);
 halo.renderOrder=4;
 const corona=batch(new T.CylinderGeometry(1,.05,1,6),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.21,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),96);
 corona.renderOrder=3;
 const palette=SHOT_COLORS.map(row=>row.map(hex=>new T.Color(hex)));
 const pass=new T.Sprite(new T.SpriteMaterial({map:textureHalo(),color:0xff3e50,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false}));
 pass.visible=false;scene.add(pass);
 const recent=new WeakSet(),tempRot=new T.Quaternion(),local=new T.Vector3();let lastPass=-1,side=1,passY=0;
 const tail=batch(new T.CylinderGeometry(1,.045,1,7),new T.MeshBasicMaterial({color:0xc6eaff,transparent:true,opacity:.49,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),460);
 tail.renderOrder=3;
 function place(m,i,p,dir,r,len){o.position.copy(p);o.quaternion.setFromUnitVectors(axis,dir);o.scale.set(r,len,r);o.updateMatrix();m.setMatrixAt(i,o.matrix);}
 const lens=textureHalo(),fireLens=capitalFlameTexture(),fx=new Map();
 const pulseMat=new T.SpriteMaterial({map:fireLens,color:0xffa361,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 const flashMat=new T.SpriteMaterial({map:fireLens,color:0xffe6c3,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 const smokeMat=new T.SpriteMaterial({map:fireLens,color:0xb85d35,transparent:true,depthWrite:false,opacity:.3});
 const metal=[0x7f4740,0x646d76,0x2e333e,0x8bb7c8].map(color=>new T.MeshStandardMaterial({color,metalness:.48,roughness:.72,emissive:0x192838,emissiveIntensity:.34}));
 const shards=[new T.BoxGeometry(1,.15,.44),new T.BoxGeometry(.40,.38,.91),new T.CylinderGeometry(.28,.41,1.0,7),new T.TetrahedronGeometry(.65,0)];
 const sparkCount=62, sparkGeo=new T.BufferGeometry();
 sparkGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(sparkCount*3),3));
 const shockGeo=new T.RingGeometry(.67,1.05,72);
 const muzzle=new T.Sprite(new T.SpriteMaterial({map:lens,color:0x5baeff,depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false}));
 muzzle.renderOrder=9;scene.add(muzzle);
 function fxBuild(e,s,camera){
  const random=randomFrom(40121+e.event*4859), g=new T.Group(), pulse=new T.Sprite(pulseMat.clone()), core=new T.Sprite(flashMat.clone());
  g.add(pulse,core);
  const ring=new T.Mesh(shockGeo,shader(
   'varying vec3 P;uniform float alpha,seed;void main(){vec2 p=P.xy;float a=atan(p.y,p.x);float r=length(p);float edge=.88+.028*sin(a*7.+seed)+.018*cos(a*19.-seed);float f=exp(-pow(abs(r-edge)*21.,2.));float cloud=.36+.24*sin(a*11.+seed)+.18*cos(a*27.)+.17*sin(a*5.+.3);gl_FragColor=vec4(mix(vec3(.28,.07,.035),vec3(1.,.53,.25),cloud),alpha*cloud*f);}',
   {alpha:{value:0},seed:{value:random()*8.}},{transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  g.add(ring);
  const resolved=e.type==='enemy'||e.type==='player', scales=[];
  const armor=e.type==='spark'&&surfaceType(e,s)==='armor';
  const launch=e.type==='launch';
  if(!resolved){
   const tint=armor?0xff9c44:launch?0x74f5ff:0x83baff;
   pulse.material.color.setHex(tint);core.material.color.setHex(armor?0xfff2be:0xbdefff);
   pulse.material.map=lens;core.material.map=lens;
  }
  const smokes=resolved?Array.from({length:6},()=>{const spr=new T.Sprite(smokeMat.clone());g.add(spr);return spr;}):[];
  const pieces=resolved?Array.from({length:23},(_,i)=>{
   const m=new T.Mesh(shards[i%4],metal[i%4]);
   m.scale.setScalar((.19+random()*1.33)*(i<5?1.45:.67));
   const spin=new T.Vector3(random()*4-2,random()*4-2,random()*4-2),velocity=new T.Vector3(random()-.5,random()-.5,random()-.5).normalize().multiplyScalar(1.4+random()*9.5);
   g.add(m);return {m,spin,velocity};
  }):[];
  const geo=sparkGeo.clone(), a=geo.getAttribute('position');
  const velocities=Array.from({length:sparkCount},()=>new T.Vector3(random()-.5,random()-.5,random()-.5).normalize().multiplyScalar((resolved?7:3)+random()*(resolved?35:11)));
  const points=new T.Points(geo,new T.PointsMaterial({map:resolved?fireLens:lens,color:resolved?0xffc583:armor?0xffab43:0x8ad9ff,size:resolved?.95:armor?.83:.38,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  points.frustumCulled=false;g.add(points);
  smokes.forEach(()=>scales.push([random()*5-2.5,random()*4-2,random()*5-2.5,random()]));
  g.renderOrder=8;scene.add(g);const at=armor?capital.contact(e.p,camera):e.p;
  return {g,pulse,core,ring,smokes,pieces,velocities,scales,points,geo,a,at,armor,launch};
 }
 function draw(s,camera){
  for(const [i,m] of foes.entries()){
   const e=s.enemies[i]??s.carrier.wings.concat(s.carrier.escape)[i-ENEMY_COUNT];m.root.visible=!!e&&e.alive;if(!m.root.visible)continue;
   const sprint=e.escape&&s.carrier.phase==='pursuit'?Math.max(0,1-s.carrier.age/2):0;
   for(const jet of m.jets){
    jet.scale.y=.66+.16*Math.sin(s.elapsed*44+i)+sprint*3.3+Math.min(.7,e.v.length()*.012);
    jet.position.z=2.01+.315*jet.scale.y;
   }
   m.root.position.copy(e.p);m.root.quaternion.copy(e.q);m.flash.visible=e.windup>0;m.flash.scale.setScalar(.8+(.48-e.windup)*3.3);
  }
  muzzle.visible=s.fireFlash>0&&!s.playerExploded;
  if(muzzle.visible){muzzle.position.set(0,.47,-2).applyQuaternion(s.q).add(s.p);muzzle.scale.setScalar(.65+s.fireFlash*8);muzzle.material.opacity=s.fireFlash*9.8;}
  bolt.count=halo.count=corona.count=s.shots.length;
  tempRot.copy(camera.quaternion).invert();
  s.shots.forEach((q,i)=>{
   const colors=palette[Number(q.enemy)];
   bolt.setColorAt(i,colors[0]);halo.setColorAt(i,colors[1]);corona.setColorAt(i,colors[2]);
   const len=q.source==='carrier'?22:q.enemy?10.8:7.2;v.copy(q.p).addScaledVector(q.d,-len*.48);
   place(bolt,i,v,q.d,q.source==='carrier'?.23:q.enemy?.105:.065,len);
   const radius=q.source==='carrier'?.95:q.enemy?.44:.28;
   place(halo,i,v,q.d,radius,len*1.06);
   v.addScaledVector(q.d,-len*.20);
   place(corona,i,v,q.d,radius*1.86,len*1.4);
   if(!q.enemy||recent.has(q))return;
   local.subVectors(q.p,camera.position);
   const along=local.dot(q.d);
   if(along<0||along>q.speed*.126||local.addScaledVector(q.d,-along).lengthSq()>95)return;
   recent.add(q);
   local.applyQuaternion(tempRot);
   side=local.x<0?-1:1;passY=T.MathUtils.clamp(local.y*.088,-.42,.42);
   lastPass=s.elapsed;
  });
  const echo=s.elapsed-lastPass;
  pass.visible=echo>=0&&echo<.145;
  if(pass.visible){
   pass.position.set(side*camera.aspect*.56,passY,-1).applyQuaternion(camera.quaternion).add(camera.position);
   pass.material.opacity=.49*(1-echo/.145);pass.scale.set(.89,.13,1);
   pass.material.rotation=-side*passY;
  }
  bolt.instanceMatrix.needsUpdate=halo.instanceMatrix.needsUpdate=corona.instanceMatrix.needsUpdate=true;
   if(s.shots.length)bolt.instanceColor.needsUpdate=halo.instanceColor.needsUpdate=corona.instanceColor.needsUpdate=true;
  let n=0;
  for(const b of s.rocks)if(b.meteor && Math.abs(b.p.x)<2450 && b.p.distanceToSquared(camera.position)<1750**2 && n<tail.instanceMatrix.count){
   const edge=Math.min(1,(2450-Math.abs(b.p.x))/120);d.copy(b.drift).normalize();const len=(24+b.r*5.5)*edge;
   v.copy(b.p).addScaledVector(d,-len*.53);
   place(tail,n++,v,d,Math.max(.04,b.r*.31*edge),len);
  }
  tail.count=n;tail.instanceMatrix.needsUpdate=true;
  const alive=new Set();
  for(const event of s.effects){
   if(event.type==='capitalBurst'||event.t>(event.type==='spark'?.44:event.type==='launch'?.64:4.5))continue;
   alive.add(event);let x=fx.get(event);if(!x){x=fxBuild(event,s,camera);fx.set(event,x);}
   const t=event.t,long=event.type==='enemy'||event.type==='player';
   const strength=x.armor?3.1:x.launch?3.9:event.type==='player'?1.2:1;
   x.g.position.copy(x.at).addScaledVector(event.v,(1-Math.exp(-t*.36))*(long?2.1:0));
   x.core.material.opacity=Math.max(0,1-t*(long?3.1:7));x.core.scale.setScalar((long?6.5:1.25)*(1+t*3)*strength);
   x.pulse.material.opacity=Math.max(0,1-t*(long?1.3:5));x.pulse.scale.setScalar((long?9.0:1.4)*(1+t*3.9)*strength);
   x.ring.visible=long&&t<.64;x.ring.material.uniforms.alpha.value=long?Math.max(0,.89-t*1.35):0;x.ring.quaternion.copy(camera.quaternion);x.ring.scale.setScalar((1.6+t*24)*strength);
   if(x.launch){
    x.pulse.scale.set(16+t*16,5+t*9,1);
    x.pulse.material.opacity=Math.max(0,.71-1.15*t);
    x.g.position.addScaledVector(event.v,t*.55);
   }
   if(x.armor){
    x.pulse.material.map=fireLens;x.pulse.scale.setScalar(10+t*13);
    x.pulse.material.opacity=Math.max(0,.98-t*3.9);
   }
   x.smokes.forEach((m,i)=>{const [a,b,c,f]=x.scales[i];m.material.opacity=Math.max(0,.32-t*.23)*(1-f*.35);m.scale.setScalar(2+t*(8+f*6));m.position.set(a*(.3+t*5),b*(.3+t*5),c*(.3+t*5));});
   x.pieces.forEach(({m,spin,velocity})=>{m.position.copy(velocity).multiplyScalar(t);m.rotation.set(spin.x*t,spin.y*t,spin.z*t);});
   x.points.material.opacity=Math.max(0,1-t*(long?.68:2.5));x.points.visible=x.points.material.opacity>0;
   if(x.points.material.opacity>0){for(let i=0;i<sparkCount;i++)x.a.setXYZ(i,x.velocities[i].x*t*strength,x.velocities[i].y*t*strength,x.velocities[i].z*t*strength);x.a.needsUpdate=true;}
  }
  for(const [id,x] of fx)if(!alive.has(id)){scene.remove(x.g);x.geo.dispose();x.points.material.dispose();x.g.traverse(o=>{if(o.isSprite||o===x.ring)o.material.dispose();});fx.delete(id);}
 }
 return {draw};
}

export function makeMine(scene,at=STATION,{lite=false}={}){
 const root=new T.Group();root.position.copy(at);root.name='K-C17 Ring Mining';scene.add(root);
 const boxGeo=new T.BoxGeometry(1,1,1);
 const metal=new T.MeshStandardMaterial({color:0x839095,metalness:.59,roughness:.49,emissive:0x112030,emissiveIntensity:.32});
 metal.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 mineW;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',[
   '#include <begin_vertex>',
   'vec4 mineP=vec4(transformed,1.);',
   '#ifdef USE_INSTANCING',
   'mineP=instanceMatrix*mineP;',
   '#endif',
   'mineW=(modelMatrix*mineP).xyz;'
  ].join('\n'));
  s.fragmentShader='varying vec3 mineW;\n'+noiseGL+'\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',[
   '#include <color_fragment>',
   'vec3 p=mineW;',
   'float stains=noise(p.xz*.32+p.y*.11)*.46+noise(p.yz*.87-p.x*.32)*.31+noise(p.xy*2.1+p.z*.63)*.23;',
   'vec3 modP=abs(fract(p/vec3(7.4,6.1,9.6)+.5)-.5);',
   'float seams=max(max(smoothstep(.472,.497,modP.x),smoothstep(.468,.497,modP.y)),smoothstep(.474,.497,modP.z));',
   'float grain=noise(p.xz*vec2(4.7,21.)+p.yz*.8);',
   'float scorch=smoothstep(.37,.70,stains);',
   'float scar=smoothstep(.82,.97,noise(p.zx*vec2(1.25,2.78)+p.yy*.5))*smoothstep(.38,.70,noise(p.zy*.94));',
   'float sootline=pow(abs(sin(p.z*.155+.25*noise(p.xy*.42))),10.);',
   'float grooving=1.-.13*abs(sin(p.z*16.+p.y*8.));',
   'diffuseColor.rgb*=(.63+.61*stains-.23*seams+.15*grain-.21*sootline)*grooving;',
   'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.58,.40,.30),scorch*.82); diffuseColor.rgb+=vec3(.13,.105,.08)*scar;'
  ].join('\n'));
 };
 const soot=new T.MeshStandardMaterial({color:0x29343e,metalness:.60,roughness:.82});
 const rib=new T.MeshStandardMaterial({color:0x84929f,metalness:.54,roughness:.59});
 rib.onBeforeCompile=metal.onBeforeCompile;
 const high=new T.MeshStandardMaterial({color:0x636461,metalness:.42,roughness:.65});
 const paint=new T.MeshStandardMaterial({color:0x9b632b,metalness:.30,roughness:.7});
 const amber=new T.MeshBasicMaterial({color:0xffb26a,toneMapped:false});
 const blue=new T.MeshBasicMaterial({color:0x91dbff,toneMapped:false});
 const red=new T.MeshBasicMaterial({color:0xff6c58,toneMapped:false});
 const black=new T.MeshStandardMaterial({color:0x141923,metalness:.50,roughness:.59});
 function plain(m,x,y,z,a,b,c){const o=new T.Mesh(boxGeo,m);o.position.set(x,y,z);o.scale.set(a,b,c);root.add(o);return o;}
 function shape(g,m,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);root.add(o);return o;}
 for(const b of MINE)plain(b.mat==='plate'?metal:b.mat==='rib'?rib:soot,b.x,b.y,b.z,b.w,b.h,b.d);
 const rng=randomFrom(18171);
 for(const side of [-1,1]){
  for(let z=-89;z<=91;z+=12.8){
   plain(rib,side*26.85,0,z,2.7,48,2.4);plain(soot,side*28.2,0,z+.3,3.7,45,4.2);
   plain(black,side*27.26,-11,z+3.2,.85,9.2,5.8);
   for(let i=0;i<4;i++)plain(rib,side*26.75,-14+i*1.38,z+3.1,.31,.28,4.9);
   plain(rib,side*25.95,19.6,z+1.5,2.1,3.0,6.5);
   const flicker=rng()<.72; if(flicker)plain(iColor(side,z),side*24.87,19.1,z+1.3,.48,.43,5.6);
   plain(paint,side*27.45,13.5,z+4,.9,.78,4.5);
   if(z>78||z<-80)for(let i=0;i<5;i++){
    const mark=plain(i%2===0?paint:soot,side*27.3,-8+i*2.8,z-2,.58,2.5,4.2);mark.rotation.x=.32;
   }
   if((Math.round(z+89)/13|0)%3===0){const brace=plain(rib,side*36.55,23,z,9.7,4.5,2.6);brace.rotation.z=side*-.29;}
  }
  plain(soot,side*21.8,-22.6,-2,4.4,.52,177);plain(rib,side*21.8,-22.27,-2,.49,.16,177);
  for(let z=-76;z<85;z+=11)plain(z>45||z<-45?amber:blue,side*19.3,-22.79,z,.40,.27,1.4);
  for(let z=-71;z<62;z+=20){
   const tube=shape(new T.CylinderGeometry(.55,.48,15,8),side===1?paint:high,side*28,31,z);tube.rotation.x=Math.PI/2;
   plain(soot,side*27.9,32.3,z,3.6,2.6,2.8);
  }
  plain(black,side*31.1,0,97,2.15,36,3.9);
  plain(side===1?red:amber,side*30.4,3,99.07,1.05,20,.19);
  for(let i=0;i<7;i++)plain(paint,side*(22.5+i*.95),24.8,101,1.27,1.1,.26).rotation.z=-side*.34;
 }
 function iColor(side,z){return side===1&&z>40?amber:blue;}
 for(let z=-87;z<=85;z+=9.6)plain(rib,0,-22.57,z,38,.19,.55);
 for(let j=0;j<8;j++){
  const z=-39+j*8.6;
  const length=8+rng()*14;
  plain(j%2?rib:metal,-31+length/2,27.1,z,length,2.6,7.1).rotation.y=(rng()-.5)*.26;
  plain(metal,34-length/2,25.5,z+2,length,.98,6.4).rotation.z=(rng()-.5)*.5;
 }
 const pipeGeom=new T.CylinderGeometry(2.4,2.4,32,15);const barrelGeom=new T.CylinderGeometry(6.9,6.9,31,21);
 for(let j=0;j<3;j++){
  const tank=shape(barrelGeom,metal,-63+j*9.8,8.8,46);tank.rotation.x=Math.PI/2;
  const band=shape(new T.TorusGeometry(6.86,.56,7,24),soot,-63+j*9.8,8.8,54);
  const cap=shape(new T.CircleGeometry(5.2,20),soot,-63+j*9.8,8.8,61.51);
  plain(j%2?red:amber,-65+j*9.8,8.6,61.62,.54,3,.22);
 }
 for(let j=0;j<5;j++){
  const pipe=shape(pipeGeom,j%2?paint:soot,70+j*2,-2.4+j*3.05,-1);pipe.rotation.x=Math.PI/2;
 }
 for(let j=0;j<6;j++){
  plain(j%2?amber:blue,41.8,50.4+j*1.13,79.64,13.4,.43,.2);
  plain(rib,41.8,50.1+j*1.13,80.2,14.9,.18,1.15);
 }
 // Broken crane, external tubing and station ID plates.
 for(let j=0;j<8;j++)plain(j%3===0?paint:rib,52+j*5.5,7.7,29,7.1,.65,1.4).rotation.z=j%2?-.64:.64;
 const aerial=shape(new T.CylinderGeometry(.38,.72,29,8),rib,40,75,49);aerial.rotation.z=-.11;
 const beacon=shape(new T.SphereGeometry(.95,12,8),red,41.6,89.2,49);
 const wirePoints=[new T.Vector3(-23,27,19),new T.Vector3(-15,16,8),new T.Vector3(-11,12,-6),new T.Vector3(-5,18,-18),new T.Vector3(17,27,-25)];
 for(let i=0;i<3;i++){
  const curve=new T.CatmullRomCurve3(wirePoints.map(v=>v.clone().add(new T.Vector3(i*.77,i*.6,i*.5))));
  shape(new T.TubeGeometry(curve,20,.34,6,false),i===1?paint:black,0,0,0);
 }
 const labels=document.createElement('canvas');labels.width=512;labels.height=256;
 const labelCtx=labels.getContext('2d');labelCtx.strokeStyle='#c9a66a';labelCtx.fillStyle='#c9a66a';labelCtx.lineWidth=8;
 labelCtx.strokeRect(18,20,476,215);labelCtx.font='bold 94px Consolas';labelCtx.fillText('07  /',41,120);
 labelCtx.fillStyle='#91b6c6';labelCtx.font='bold 42px Consolas';labelCtx.fillText('ORE TRANSFER',43,188);
 const wallMap=new T.CanvasTexture(labels);wallMap.colorSpace=T.SRGBColorSpace;
 const wallmat=new T.MeshBasicMaterial({map:wallMap,transparent:true,opacity:.63,depthWrite:false,side:T.DoubleSide});
 for(const side of [-1,1]){
  shape(new T.PlaneGeometry(18,9),wallmat,side*27.77,8,59).rotation.y=-side*Math.PI/2;
  for(let i=0;i<13;i++){
   const z=-72+i*11.2;
   const level=i%3===0?-12:-17;
   plain(high,side*27.47,level,z,.25,.6,2.8);
   for(let j=0;j<4;j++)plain(soot,side*27.34,level-.08,z-1.05+j*.70,.35,.22,.18);
   if(i%3===0){
    const scar=plain(soot,side*27.62,-3+i*.42,z+4,.13,1.8+rng()*3,1+rng()*4);scar.rotation.x=rng()*2.7;
   }
  }
  const service=shape(new T.TubeGeometry(new T.CatmullRomCurve3([
   new T.Vector3(side*24,14,87),new T.Vector3(side*23.8,14,26),new T.Vector3(side*24.3,11,-17),
   new T.Vector3(side*23.7,13,-67),new T.Vector3(side*25.2,11,-94)]),38,.30,7,false),paint,0,0,0);
 }
 const panel=document.createElement('canvas');panel.width=768;panel.height=288;
 const ctx=panel.getContext('2d');ctx.fillStyle='#141e29';ctx.fillRect(0,0,768,288);
 ctx.strokeStyle='#9b744a';ctx.lineWidth=12;ctx.strokeRect(14,14,740,260);
 ctx.fillStyle='#e7c298';ctx.font='bold 106px Consolas';ctx.fillText('K–17',40,138);
 ctx.fillStyle='#a7bbce';ctx.font='bold 48px Consolas';ctx.fillText('RING MINING',43,212);
 for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#8a6944':'#312919';ctx.fillRect(467+i*32,72,29,139);}
 const id=new T.CanvasTexture(panel);id.colorSpace=T.SRGBColorSpace;
 const sign=new T.MeshBasicMaterial({map:id,color:0xb9bdc1,side:T.DoubleSide});shape(new T.PlaneGeometry(24,9),sign,0,25.8,100.9);
 const lens=textureHalo();
 const smallLights=[];
 for(const side of [-1,1])for(const z of [-78,-26,34,86,101]){
  const lamp=new T.Sprite(new T.SpriteMaterial({map:lens,color:z>80?0xf99a58:0x5ba5ff,opacity:.37,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  lamp.position.set(side*25.0,19,z);lamp.scale.setScalar(z>80?8.5:6.7);root.add(lamp);smallLights.push(lamp);
 }
 const shardGeo=new T.IcosahedronGeometry(1,0), random=randomFrom(921);
 const scraps=[];
 for(let k=0;k<24;k++){
  const s=shape(shardGeo,k%4===0?paint:soot,0,0,0,.4+random()*2.7,.33+random()*.80,.6+random()*2.7);
  scraps.push([s,k%2?42+random()*16:-46-random()*23,28+random()*20,(random()-.5)*117,random()*8]);
 }
 // Paired feed pipes, clamps, segmented hazard collars and maintenance lighting.
 if(lite){metal.onBeforeCompile=()=>{};rib.onBeforeCompile=()=>{};}
 else for(const m of [metal,rib,paint,high])plateFinish(m,.36);
 for(const side of [-1,1]){
  for(let j=0;j<3;j++){
   const x=side*(35.7+j*1.9);
   plain(j===0?paint:metal,x,25.4,2,1.5,2.3,175);
   for(let i=0;i<12;i++){
    const z=84-i*15;
    plain(soot,x,25.5,z,1.74,2.74,1.16);
    plain(i%3?rib:amber,x,26.98,z,1.33,.21,.69);
   }
  }
  for(let i=0;i<10;i++){
   const z=84-i*18;
   plain(high,side*39.5,2,z,4.3,44,2.4);
   plain(soot,side*42,2,z,1,38,1.4);
   plain(paint,side*42,3,z-9,1.6,2.1,24).rotation.x=(i%2?1:-1)*.75;
   plain(blue,side*42.81,18,z,.2,.67,1.6);
  }
  for(let i=0;i<9;i++){
   plain(i%2?paint:black,side*32,-18.8+i*4.5,100.4,6.4,2.1,.66).rotation.z=side*.27;
   plain(i%3?metal:amber,side*28.1,-18.8+i*4.5,100.5,.62,1.94,.68);
  }
 }
 // Batch static metal panels, trims and lights to keep the fly-through smooth.
 const byMaterial=new Map();
 for(const m of [...root.children])if(m.isMesh&&m.geometry===boxGeo){
  if(!byMaterial.has(m.material))byMaterial.set(m.material,[]);
  byMaterial.get(m.material).push(m);
 }
 for(const [m,list] of byMaterial){
  const batch=new T.InstancedMesh(boxGeo,m,list.length);
  list.forEach((mesh,i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);root.remove(mesh);});
  batch.computeBoundingSphere();root.add(batch);
 }
 return (t,camera)=>{
  root.visible=camera.position.distanceToSquared(root.position)<3600**2;
  if(!root.visible)return;
  beacon.scale.setScalar(1+Math.sin(t*4.5)**8*.7);
  smallLights.forEach((s,i)=>s.material.opacity=.28+(i%4===0&&Math.sin(t*2.3+i*3)>.97?.13:0));
  for(const [m,x,y,z,r] of scraps){m.position.set(x+Math.sin(t*.17+r)*2,y+Math.cos(t*.11+r)*3.1,z+Math.sin(t*.09+r)*2.1);m.rotation.set(r+t*.091,r*.5+t*.12,r+t*.08);}
 };
}
function makeRift(scene){
 const g=new T.Group();g.position.copy(RIFT);scene.add(g);
 const time={value:0},charge={value:0};
 const disk=new T.Mesh(new T.PlaneGeometry(286,310),shader([
  'varying vec2 Q;uniform float t,strength;',noiseGL,
  'void main(){vec2 q=(Q-.5)*2.;vec2 p=mat2(.822,-.569,.569,.822)*q;',
  'float ripple=neb(vec2(p.y*9.,p.x*8.+t*.26));',
  'float x=p.x+.21*sin(3.38*p.y+t*.19)+.067*cos(9.3*p.y-t*.42)+.038*sin(p.y*16.+t*.60);',
  'float y=p.y;float field=exp(-pow(abs(y)*1.235,5.0));',
  'float axis=exp(-pow(x*83.,2.));',
  'float seam=exp(-pow(x*24.,2.))*(.58+.42*sin(y*48.-t*2.4+ripple*6.));',
  'float halo=exp(-abs(x)*11.)*(.25+ripple*.75);',
  'float loops=0.;for(int i=0;i<5;i++){float k=float(i);float lane=.037+k*.124;float dev=abs(x+sin(p.y*(4.8+k*.9)+t*.45+k*.86)*.052);float bow=exp(-pow((dev-lane*(.23+.77*sqrt(max(0.,1.-p.y*p.y))))*(37.-k*3.),2.));loops+=bow*(.31+.68*noise(vec2(p.y*14.+k*7.,t*.42)))*(.38+(.62-k*.11));}',
  'float envelope=(1.-smoothstep(.67,1.,abs(y)))*(1.-smoothstep(.60,.95,abs(x)));',
  'float f=field*(axis*.84+seam*.57+halo*.30+loops*.39);',
  'vec3 c=vec3(.34,.13,.73)*(.36+halo*.57)+vec3(.32,.56,1.)*loops*.37+vec3(.98,.88,1.)*(axis*.52+seam*.56);',
  'gl_FragColor=vec4(c*(1.+strength*.60),clamp(f*envelope,0.,.94));}'
 ].join('\n'),{t:time,strength:charge},{side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 disk.renderOrder=3;g.add(disk);
 const dust=new T.BufferGeometry(),n=510,pos=new Float32Array(n*3),attrs=[];
 const rand=randomFrom(6403),pa=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);dust.setAttribute('position',pa);
 for(let i=0;i<n;i++)attrs.push([rand()*Math.PI*2,16+rand()**1.3*118,(rand()-.5)*69,.14+rand()*.65]);
 const points=new T.Points(dust,new T.PointsMaterial({map:textureHalo(),color:0xcca2ff,size:1.29,opacity:.69,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
 points.frustumCulled=false;points.renderOrder=4;g.add(points);
 return (s,t,camera)=>{
  g.visible=camera.position.distanceToSquared(RIFT)<2700**2;
  if(!g.visible)return;time.value=t;charge.value=s.rift;
  disk.quaternion.copy(camera.quaternion);
  for(let k=0;k<n;k++){
   const [a,r,y,v]=attrs[k],b=a+t*(.11+v*.42),z=r*(Math.sin(b)*.82);
   pa.setXYZ(k,Math.cos(b)*r*.49+y*.39,y+Math.sin(a*2+t*.24)*17,z);
  }
  pa.needsUpdate=true;
 };
}

function makeOrbitalProps(scene){
 const hull=new T.MeshStandardMaterial({color:0x8a9595,metalness:.61,roughness:.52,emissive:0x121f2e,emissiveIntensity:.3});
 const dark=new T.MeshStandardMaterial({color:0x263740,metalness:.46,roughness:.73});
 const iron=new T.MeshStandardMaterial({color:0x795b4a,metalness:.38,roughness:.77});
 const alloy=new T.MeshStandardMaterial({color:0xabb3bb,metalness:.64,roughness:.51});
 const solar=new T.MeshPhysicalMaterial({color:0x1a407a,metalness:.55,roughness:.37,clearcoat:.64});
 const amber=new T.MeshBasicMaterial({color:0xff8b54,toneMapped:false});
 const teal=new T.MeshBasicMaterial({color:0x70eeff,toneMapped:false});
 const grey=new T.MeshStandardMaterial({color:0x526470,metalness:.54,roughness:.67});
 for(const m of [hull,iron,grey,alloy])plateFinish(m,.56);
 const B=new T.BoxGeometry(1,1,1),beaconMap=textureHalo();
 const hullN=new T.CylinderGeometry(1,.87,1,14),ring=new T.TorusGeometry(1,.085,7,27);
 const dish=new T.LatheGeometry(Array.from({length:20},(_,i)=>{const r=i/19;return new T.Vector2(r,r*r*.53);}),40);
 const cracked=new T.IcosahedronGeometry(1,0);
 function mesh(g,m,x,y,z,a=1,b=1,c=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(a,b,c);return o;}
 function add(g,geo,m,x,y,z,a,b,c){const o=mesh(geo,m,x,y,z,a,b,c);g.add(o);return o;}
 function block(g,m,x,y,z,a,b,c){return add(g,B,m,x,y,z,a,b,c);}
 function device(type){
  const g=new T.Group();
  let beacon=null;
  if(type==='relay'||type==='array'||type==='wreck'||type==='depot'){
   const isDepot=type==='depot', size=isDepot?.31:type==='wreck'?.34:type==='array'?.27:.24;
   const art=artMesh(T,isDepot?'station':'relay',{scale:size});art.rotation.y=type==='wreck'?.61:type==='array'?-1.02:0;
   if(type==='wreck')art.rotation.z=.47;
   g.add(art);
  }else if(type==='crate'){
   block(g,iron,0,0,0,2.05,1.93,3.1);
   for(const a of [-1,1])for(const z of [-1,1])block(g,grey,a*1.03,0,z*1.4,.22,2.06,.37);
   block(g,amber,.74,.97,.55,.57,.045,.27);
  }else if(type==='panel'){
   block(g,solar,0,0,0,4.2,.39,2.55);
   for(let j=0;j<5;j++)block(g,grey,-1.8+j*.90,.21,0,.14,.18,2.57);
   block(g,iron,-1.78,0,0,.42,.73,2.60);
  }else{
   add(g,cracked,iron,0,0,0,1.95,.75,1.38);
   for(let k=0;k<4;k++){
    block(g,k%2?alloy:dark,-.83+k*.49,.35,.16,.106,.25,1.88).rotation.x=-.23+k*.17;
   }
   block(g,dark,-1,.31,-.15,.24,.56,2.26).rotation.z=.54;
   block(g,alloy,1.01,.54,.42,.13,.24,1.38).rotation.x=.74;
   block(g,grey,.45,.42,-.27,2.6,.23,.87).rotation.x=.22;
  }
  if(['depot','relay','array','wreck'].includes(type)){
   const x=type==='wreck'?-5:0,y=type==='depot'?13:type==='wreck'?9:18,z=type==='wreck'?-30:4;
   add(g,new T.SphereGeometry(.65,10,7),type==='wreck'?amber:teal,x,y,z);
   beacon=new T.Sprite(new T.SpriteMaterial({map:beaconMap,color:type==='wreck'?0xff9655:0x83e4ff,transparent:true,depthWrite:false,opacity:.7,blending:T.AdditiveBlending,toneMapped:false,fog:false}));
   beacon.position.set(x,y,z);beacon.scale.setScalar(9.4);g.add(beacon);
  }
  bakeParts(g);
  return {g,beacon};
 }
 const templates=new Map();
 function instance(type){
  if(!templates.has(type)){
   const src=device(type);if(src.beacon)src.beacon.name='nav-marker';
   templates.set(type,src.g);
  }
  const g=templates.get(type).clone(),beacon=g.getObjectByName('nav-marker');
  if(beacon)beacon.material=beacon.material.clone();
  return {g,beacon};
 }
 let prior=null;const objects=[];
 function sync(s,t,camera){
  if(prior!==s){for(const v of objects){scene.remove(v.g);v.beacon?.material.dispose();if(v.remote){scene.remove(v.remote);v.remote.material.dispose();}}objects.length=0;prior=s;
   for(const b of s.rocks){if(!b.object)continue;const model=instance(b.object);model.b=b;objects.push(model);scene.add(model.g);
    if(b.landmark){
     model.remote=new T.Sprite(new T.SpriteMaterial({map:beaconMap,color:b.object==='wreck'?0xe7885d:0x7ac6ee,transparent:true,depthWrite:false,opacity:.52,blending:T.AdditiveBlending,toneMapped:false,fog:false}));
     model.remote.scale.setScalar(24);model.remote.position.copy(b.p);scene.add(model.remote);
    }}
  }
  for(const {g,b,beacon,remote} of objects){
   const range=b.landmark?1220:680,d=b.p.distanceTo(camera.position);
   const vis=1-T.MathUtils.smoothstep(d,range-(b.landmark?260:180),range);
   g.visible=vis>0;
   if(remote){const strength=(1-vis)*(1-T.MathUtils.smoothstep(d,4680,5200));
    remote.visible=strength>0;remote.material.opacity=strength*(.24+.31*Math.sin(t*1.8+b.seed*.4)**8);}
   if(!g.visible)continue;
   const r=b.landmark?(b.object==='wreck'?.023:.002):.23;
   g.position.copy(b.p);g.rotation.set(b.seed*.047+t*r*.58,b.seed*.068+t*r,b.seed*.019+t*r*.51);
   g.scale.setScalar((b.landmark?1:b.r*.61)*vis);
   if(beacon){const v=.5+.5*Math.sin(t*4.4+b.seed*.62);beacon.material.opacity=.35+.44*v**6;beacon.scale.setScalar(10+5*v*v);}
  }
 }
 return sync;
}

function makeCapital(scene){
 const root=new T.Group();scene.add(root);
 const fore=new T.Group(),aft=new T.Group();root.add(fore,aft);
 const clip=new T.Plane(new T.Vector3(0,0,1),-PORTAL.z);
 const metal=new T.MeshStandardMaterial({color:0x7b8184,roughness:.67,metalness:.65});
 const armor=new T.MeshStandardMaterial({color:0x4c565f,roughness:.54,metalness:.52});
 const black=new T.MeshStandardMaterial({color:0x151d29,roughness:.78,metalness:.42});
 const copper=new T.MeshStandardMaterial({color:0x845748,roughness:.78,metalness:.43});
 const glass=new T.MeshStandardMaterial({color:0x343a4a,roughness:.20,metalness:.75,emissive:0x46381f,emissiveIntensity:.8});
 const led=new T.MeshBasicMaterial({color:0xffc08b,toneMapped:false});
 const aqua=new T.MeshBasicMaterial({color:0x87c8ee,toneMapped:false});
 const pin=new T.MeshBasicMaterial({color:0xff7051,toneMapped:false});
 const burn=new T.MeshBasicMaterial({color:0xff6728,toneMapped:false,transparent:true,opacity:.6});
 const colors=[metal,armor,black,copper,glass,led,aqua,pin,burn];
 const normal=new T.Vector3(),beam0=new T.Vector3(0,0,1);
 const edgeRng=randomFrom(45218);
 const box=new T.BoxGeometry(1,1,1);
 for(const mat of [metal,armor,copper,black])plateFinish(mat,.18,true);
 function add(g,geo,mat,x,y,z,a=1,b=1,c=1){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(a,b,c);g.add(m);return m;}
 function block(g,mat,x,y,z,w,h,d){return add(g,box,mat,x,y,z,w,h,d);}
 const wings=[new T.Group(),new T.Group()];root.add(...wings);
 const doors=[-1,1].map(k=>block(fore,metal,k*5.9,-2.0,121.05,11.82,8.35,.86));
 const breach=[fore,aft].map(g=>{const h=new T.Group();g.add(h);h.visible=false;
  for(let i=0;i<12;i++){
   const a=add(h,new T.TetrahedronGeometry(1,0),i%4===0?burn:black,(i-5.5)*8.0,-6+edgeRng()*14,(edgeRng()-.5)*12,4+edgeRng()*6,2+edgeRng()*6,3+edgeRng()*8);
   a.rotation.set(edgeRng()*3,edgeRng()*3,edgeRng()*3);
  }
  return h;
 });
 const lens=textureHalo();
 // Transverse hangar ribs, heat shields and wing roots. Front is +Z.

 const hazard=new T.MeshStandardMaterial({color:0xf4a35c,metalness:.4,roughness:.56});
 const bayLight=new T.MeshBasicMaterial({color:0xff582d,toneMapped:false});
 const molten=new T.MeshBasicMaterial({color:0xff6319,toneMapped:false});
 colors.push(hazard,bayLight);
 for(const [i,k] of [-1,1].entries()){
  const leaf=doors[i];
  for(let j=0;j<5;j++){
   block(leaf,armor,0,(j-2)*.188,.57,.974,.162,.16);
   block(leaf,j===2?bayLight:black,-k*.41,(j-2)*.188,.69,.074,.12,.13);
  }
  block(leaf,hazard,-k*.472,0,.60,.031,1,.11);
  bakeParts(leaf);
  for(let z=95;z<=119;z+=4){
   block(fore,armor,k*10.86,-1.95,z,1,9.6,.54);
   block(fore,aqua,k*10.27,-2.3,z,.18,6.1,.41);
   block(fore,led,k*4.7,2.83,z,5,.26,.45);
  }
 }
 const stress={value:0},clock={value:0};
 for(const [part,host] of [['fore',fore],['aft',aft],['left',wings[0]],['right',wings[1]]]){
  const skin=artMesh(T,'carrier',{section:part,scale:[1.06,1.18,1.15],clippingPlanes:[clip]});
  skin.material.forEach((m,i)=>{
   m.clippingPlanes=null;colors.push(m);
   const finish=m.onBeforeCompile;
   m.customProgramCacheKey=()=>i?'carrier-circuit-3':'carrier-scorch-3';
   m.onBeforeCompile=sh=>{
    sh.uniforms.loss=stress;sh.uniforms.clockTime=clock;
    if(i){
     sh.vertexShader='varying vec3 circuitPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncircuitPos=position;');
     sh.fragmentShader='varying vec3 circuitPos; uniform float loss,clockTime;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float branch=sin(floor(circuitPos.z*.085)+floor(circuitPos.x*.063)*5.);
      float dip=step(.5,loss)*step(.09,branch);
      float flicker=.28+.72*smoothstep(-.78,.22,sin(clockTime*14.+branch*5.)+sin(clockTime*8.1));
      float engine=1.-smoothstep(-78.,-65.,circuitPos.z);
      diffuseColor.rgb*=mix(1.,mix(.043,.34*flicker,step(.61,branch)),dip);
      diffuseColor.rgb*=mix(1.,flicker,engine*step(.5,loss));
     `);
    }else{
     finish(sh);
     sh.fragmentShader='uniform float loss,clockTime;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(loss>=.25){
       vec3 cp=artP;
       float scar=abs(abs(cp.x)-(.24*cp.z+11.)+9.*(artNoise(cp*.12)-.5)+2.*(ringArtWear-.5));
       float reach=smoothstep(5.,50.,cp.z)*(1.-smoothstep(80.,102.,cp.z));
       float ember=1.-smoothstep(.18,1.05,scar);
       float smolder=exp(-scar*.39)*reach;
       totalEmissiveRadiance+=vec3(1.,.154,.018)*smolder*(.19+ember*1.75)*step(.75,loss)*(.87+.13*sin(clockTime*9.));
       diffuseColor.rgb*=1.-.75*smolder;
      }
     `);
    }
   };
  });host.add(skin);
 }
 const deckRun=block(fore,black,0,-7.65,107,24,1.15,30);deckRun.rotation.x=-.04;
 for(const side of [-1,1]){
  const post=block(fore,metal,side*13.05,-2.42,120.8,1.85,10.8,2.4);post.rotation.z=side*.16;
  block(fore,led,side*12.24,-2.20,122.1,.32,7.65,.27);
  for(let j=0;j<5;j++)block(fore,hazard,side*10.72,-6.95,99+j*4.4,.59,.17,1.75);
 }
 block(fore,metal,0,-7.30,121.9,28,1.4,2.15);
 const readyCraft=makeInterceptor();
 fore.add(readyCraft.root);
 const bayWash=add(fore,new T.PlaneGeometry(22.5,9.1),new T.MeshBasicMaterial({color:0x559dc5,toneMapped:false}),0,-1.75,93.2);
 colors.push(bayWash.material);
 const bayMist=new T.Sprite(new T.SpriteMaterial({map:lens,color:0x5bdfff,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
 bayMist.position.set(0,-1.8,122);fore.add(bayMist);

 const mounts=TURRETS.map(([x,y,z],i)=>{
  const host=z>=0?fore:aft, floor=add(host,new T.CylinderGeometry(4.15,6.35,1.7,12),black,x,y-2,z);
  const tower=add(host,new T.CylinderGeometry(3.2,4.85,Math.max(3,(y-8)*.90),9),armor,x,(y+6)*.5,z);
  block(host,copper,x,y-7,z+3.8,8,.65,.55);
  const g=new T.Group();g.position.set(x,y,z);host.add(g);
  block(g,armor,0,0,0,7.5,3.7,8.7);
  const tubes=new T.CylinderGeometry(.79,1.4,13,9);
  for(const k of [-1,1])add(g,tubes,metal,k*2.05,.2,7.5).rotation.x=Math.PI/2;
  const flare=add(g,new T.SphereGeometry(1,13,9),aqua,0,.2,14);flare.visible=false;
    // Connect every pivot to its actual deck height with a flared armoured collar.
   const deck=i<2?4:i<4?11:3;
   if(i<2){
    const base=new T.Vector3(Math.sign(x)*28,deck,z-13),at=new T.Vector3(x,y-3.6,z);
    const strut=add(host,new T.CylinderGeometry(3.5,5.1,base.distanceTo(at),7),black,
      (base.x+at.x)*.5,(base.y+at.y)*.5,(base.z+at.z)*.5);
    strut.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),at.sub(base).normalize());
   }else block(host,black,x,(deck+y-2)*.5,z,12,y-2-deck,13);
  block(host,metal,x,y-4.2,z,10.3,1.75,12.9);
  block(host,hazard,x,y-4.3,z+7.56,10,.54,.24);
  block(host,aqua,x,y-6,z+7.12,7,.51,.26);
  for(const k of [-1,1]){
   block(g,metal,k*4.27,.42,-.5,2.25,5.4,8.5);
   block(g,pin,k*4.1,.63,3.91,1.1,.77,.39);
   for(let j=0;j<3;j++)block(g,black,k*4.2,3.15,j*1.91-2.5,2,.42,1.03);
   add(g,new T.CylinderGeometry(1.16,1.1,2.1,10),black,k*2.05,.2,13.2).rotation.x=Math.PI/2;
   add(g,new T.TorusGeometry(.81,.145,5,12),copper,k*2.05,.2,14.32);
  }
  bakeParts(g,[flare]);
  return {g,flare,floor};
 });
 for(const g of [aft,fore,...wings])bakeParts(g,doors);
 const portal=new T.Group();portal.position.copy(PORTAL);scene.add(portal);
 const shock=new T.Mesh(new T.RingGeometry(.76,1,96),shader(`
  varying vec3 P;uniform float energy;
  void main(){
   float r=length(P.xy);
   float arc=exp(-abs(r-.88)*38.);
   gl_FragColor=vec4(.92,.28,.13,energy*arc);
  }`,{energy:{value:0}},{transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
 shock.position.copy(PORTAL);scene.add(shock);
 const ts={value:0},flare={value:0};
 const g0=new T.Mesh(new T.PlaneGeometry(RED_RIFT_PLANE,RED_RIFT_PLANE),shader([
  'varying vec2 Q;uniform float t,flare;',noiseGL,
  'void main(){vec2 p=(Q-.5)*'+RED_RIFT_UV_SPAN.toFixed(2)+';float r=length(p);float a=atan(p.y,p.x);',
  'vec2 d=vec2(cos(a-5.2*r+t*.63),sin(a-5.2*r+t*.63));',
  'float vapor=neb(d*3.1+vec2(7.*r,t*.19));',
  'float w=r+.063*(vapor-.5)+.009*sin(a*9.-t*3.);',
  'float arc=neb(d*vec2(12.,8.)+vec2(r*25.,vapor*4.));',
  'float lane=exp(-abs(w-.926)*9.6);float rim=exp(-abs(w-'+RED_RIFT_RIM.toFixed(2)+')*82.);',
  'float thread=pow(max(0.,cos(7.*a-58.*r+vapor*8.+t*3.)),9.);',
  'float plasma=lane*(.09+vapor*.87+arc*arc+thread*.56);',
  'float hole=1.-smoothstep(.79,.95,w);',
  'vec3 c=vec3(.017,.004,.018)+vec3(1.53,.085,.019)*plasma;',
  'c+=vec3(1.,.58,.19)*rim*(.75+arc)+vec3(1.,.37,.19)*pow(plasma,3.)*.43;',
  'c+=vec3(.39,.029,.04)*arc*smoothstep(.42,.93,w)*hole;',
  'float alpha=max(hole,clamp(lane*1.72+thread*.36+arc*.21,0.,1.)*(1.-smoothstep(1.05,1.39,r)));',
  'gl_FragColor=vec4(c*(.96+.1*flare),alpha);}'
 ].join('\n'),{t:ts,flare},{side:T.DoubleSide,transparent:true,depthWrite:false}));
 g0.renderOrder=3;portal.add(g0);
 const redHalo=new T.Sprite(new T.SpriteMaterial({map:lens,color:0xff302c,opacity:.42,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 redHalo.scale.setScalar(565);redHalo.position.z=-2;redHalo.renderOrder=2;portal.add(redHalo);
 const n=440,dust=new T.BufferGeometry(),pcloud=new Float32Array(n*3),attr=new T.BufferAttribute(pcloud,3).setUsage(T.DynamicDrawUsage),orb=[];
 dust.setAttribute('position',attr);
 for(let i=0;i<n;i++)orb.push([edgeRng()*TAU,.56+edgeRng()*.85,(edgeRng()-.5)*43,edgeRng()]);
 const sparks=new T.Points(dust,new T.PointsMaterial({map:lens,color:0xf68855,size:1.83,transparent:true,opacity:.83,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 sparks.frustumCulled=false;sparks.renderOrder=6;portal.add(sparks);
 const fireLens=capitalFlameTexture();
 const flames=plumeTexture();
 const arcs=[],sparksRandom=randomFrom(2381);
 const surfaceScan=new T.Raycaster();
 const panels=fore.children.filter(o=>o.userData.ringArtAsset==='carrier');
 fore.updateWorldMatrix(true,true);
 for(const [x,y,level] of [[-25,4,1],[33,1,2],[-19,-4,3],[20,6,3]]){
  surfaceScan.set(new T.Vector3(x,y,160),new T.Vector3(0,0,-1));
  const at=surfaceScan.intersectObjects(panels,false)[0]?.point;
  if(!at)continue;
  const g=new T.Group();g.position.copy(at);g.position.z+=1;fore.add(g);
  const plasma=new T.Sprite(new T.SpriteMaterial({map:flames,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  g.add(plasma);
  const beam=new T.Sprite(new T.SpriteMaterial({map:lens,color:0xff822b,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  beam.position.z=1;g.add(beam);
  const lines=new T.BufferGeometry(),a=new T.Float32BufferAttribute(new Float32Array(6*14),3);
  a.setUsage(T.DynamicDrawUsage);lines.setAttribute('position',a);
  const jets=Array.from({length:14},()=>new T.Vector3((sparksRandom()-.5)*15,sparksRandom()*10-2,sparksRandom()*8+3));
  const shower=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xffc672,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  shower.frustumCulled=false;g.add(shower);
  arcs.push({g,plasma,beam,a,jets,level});
 }
 const heat=new T.SpriteMaterial({map:flames,transparent:true,depthWrite:false,toneMapped:false});
 const hotSpots=[
  [-20,5,106],[24,-4,112],[0,11,87],[-42,13,37],[48,3,24],[-8,18,5],
  [36,4,-4],[-42,-5,-9],[0,19,-22],[-53,10,-44],[14,3,6]
 ];
 const fires=hotSpots.map(([x,y,z],i)=>{
  const host=z>=0?fore:aft;
  const sprite=new T.Sprite(heat.clone());
  host.add(sprite);sprite.renderOrder=4;
  sprite.position.set(x,y,z);
  const glow=new T.Sprite(new T.SpriteMaterial({map:fireLens,color:0xff832d,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
  host.add(glow);glow.renderOrder=5;
  return {sprite,glow,x,y,z,delay:i<2?i*.12:.34+(i-2)*.224};
 });
 const core=new T.Sprite(new T.SpriteMaterial({map:fireLens,color:0xffdfac,depthWrite:false,transparent:true,toneMapped:false,blending:T.AdditiveBlending}));
 const streak=core.clone();streak.material=core.material.clone();root.add(core,streak);
 core.position.set(0,6,124);streak.position.copy(core.position);
 core.renderOrder=streak.renderOrder=7;
 const flash=new T.PointLight(0xff803e,0,300,1.35);root.add(flash);
 // Four principal hull sections plus an instanced field of rotating hot ribs.
 const fragments=new T.InstancedMesh(box,armor,68),dummy=new T.Object3D();
 fragments.frustumCulled=false;root.add(fragments);
 const fragmentMotion=Array.from({length:fragments.count},(_,i)=>{
  const k=i%2?1:-1;
  fragments.setColorAt(i,new T.Color([0xd0a586,0xa7bfd4,0x8294ac,0xff7336][i%4]));
  return {origin:new T.Vector3(k*edgeRng()*58,edgeRng()*19-10,edgeRng()*64-23),
   velocity:new T.Vector3(k*(8+edgeRng()*42),edgeRng()*65-32,edgeRng()*53-21),
   spin:new T.Vector3(edgeRng()*4-2,edgeRng()*4-2,edgeRng()*4-2),
   scale:new T.Vector3(.7+edgeRng()*3,.35+edgeRng()*1.1,2+edgeRng()*11)};
 });
 const rupture=[];
 for(const host of [fore,aft]){
  const group=new T.Group();host.add(group);rupture.push(group);
  for(let j=0;j<28;j++){
   const x=edgeRng()*84-42,y=edgeRng()*19-9;
   block(group,j%3===0?black:molten,x,y,(host===fore?-1:1)*(4+edgeRng()*4),
         1+edgeRng()*6,.4+edgeRng()*1.1,2+edgeRng()*8).rotation.x=edgeRng()*2-1;
  }
  bakeParts(group);
 }
 let priorClip=false,lastSpawn=0,launchTime=-10,blastStart=null,activeCarrier;
 const surface=new T.Raycaster(),dir=new T.Vector3(),plating=[];
 for(const part of [fore,aft,...wings])part.traverse(o=>{if(o.isMesh&&!o.material.transparent)plating.push(o);});
 // The coarse hit boxes are unchanged. Seat contact flashes on the visible plating.
 function contact(point,camera){
  root.updateWorldMatrix(true,true);
  dir.subVectors(point,camera.position);
  const dist=dir.length();dir.normalize();
  surface.set(camera.position,dir);surface.near=Math.max(0,dist-44);surface.far=dist+16;
  const hit=surface.intersectObjects(plating,false).find(({object})=>{
   for(let o=object;o;o=o.parent)if(!o.visible)return false;
   return true;
  });
  return hit?hit.point.addScaledVector(dir,-.65):point;
 }
 const update=(s,t,dt)=>{
  const b=s.carrier, entry=b.phase==='emerging',combat=b.phase==='combat',destroy=b.phase==='breaking'||b.phase==='pursuit'||b.phase==='open';
  root.visible=entry||combat||destroy;
  if(!root.visible){portal.visible=shock.visible=false;return;}
  root.position.copy(b.p);
  if(priorClip!==entry){priorClip=entry;for(const m of colors){m.clippingPlanes=entry?[clip]:null;m.needsUpdate=true;}}
  const age=entry?b.age:(combat?8.7+b.age:99);
  const wake=entry?Math.sin(PI*Math.min(1,b.age/1.13)):0;
  shock.visible=wake>0;shock.scale.setScalar(28+225*(1-Math.min(1,b.age/1.13))**2);
  shock.material.uniforms.energy.value=wake*.48;
  if(entry)redHalo.material.rotation=t*.37;
  const a=age<1.1?T.MathUtils.smoothstep(age,.10,1.1):1-T.MathUtils.smoothstep(age,8.28,9.55);
  portal.visible=a>.008;portal.scale.setScalar(Math.max(.01,a));ts.value=t;flare.value=Math.sin(t*2.8)*.4+.6;
  redHalo.material.opacity=a*.33+wake*.46;redHalo.quaternion.identity();
  if(portal.visible)for(let j=0;j<n;j++){
   const [phi,r,z,w]=orb[j],x=phi+t*(.26+w*.11),rh=130*r*(.96+.04*Math.cos(t*3.1+w*71));
   attr.setXYZ(j,Math.cos(x)*rh,Math.sin(x)*rh,z+Math.sin(x*3.)*10);
  }
  if(portal.visible)attr.needsUpdate=true;
  if(activeCarrier!==b){
   activeCarrier=b;lastSpawn=0;launchTime=-10;blastStart=null;
  }
  if(destroy&&blastStart===null)blastStart=s.elapsed-(b.phase==='breaking'?b.age:2.56+b.age);
  const broken=destroy?s.elapsed-blastStart:0;
  const damage=damageStage(b.hp);
  clock.value=t;stress.value=damage*.25;
  for(const [i,{g,plasma,beam,a,jets,level}] of arcs.entries()){
   g.visible=damage>=level&&broken<1.38;
   if(!g.visible)continue;
   const beat=t*1.17+i*.481,cycle=beat%1;
   const k=(1-T.MathUtils.smoothstep(broken,.12,1.38))*(.83+.17*Math.sin(39*beat));
   const lit=damage>=3,flash=Math.max(0,1-cycle*3.8);
   plasma.visible=lit;plasma.scale.set(12*k,17*k,1);plasma.material.rotation=.28*Math.sin(t+i);
   plasma.material.opacity=.9*k;
   beam.scale.setScalar((lit?31:16)*k);beam.material.opacity=(.21+.68*flash+(lit?.40:0))*k;
   jets.forEach((v,j)=>{
    const p=Math.min(1,Math.max(0,(cycle-j*.016)*1.92)),l=p+Math.sin(p*PI)*.14;
    a.setXYZ(j*2,v.x*p,v.y*p,v.z*p);a.setXYZ(j*2+1,v.x*l,v.y*l,v.z*l);
   });
   a.needsUpdate=true;
  }
  const drift=Math.max(0,broken-.36);
  const split=1-Math.exp(-drift*1.34), spread=split+.022*Math.min(30,drift);
  fore.position.set(36*spread,-45*spread,36*spread);
  fore.rotation.set(-.43*spread,.44*spread,-.59*spread);
  aft.position.set(-42*spread,38*spread,-31*spread);
  aft.rotation.set(.36*spread,-.47*spread,.35*spread);
  wings.forEach((g,i)=>{
   const k=i?1:-1;
   g.position.set(k*65*spread, k*14*spread, -16*spread);
   g.rotation.set(-k*.41*spread,k*.38*spread,k*.82*spread);
  });
  breach.forEach(x=>x.visible=drift>0);
  rupture.forEach(x=>x.visible=drift>0);
  molten.color.setRGB(1,.29,.019).multiplyScalar(.06+.94*Math.exp(-drift*.35));
  burn.opacity=.09+.79*Math.exp(-drift*.29);
  fragments.visible=drift>0&&drift<30;
  if(fragments.visible){
   const travel=drift*.34+1.05*(1-Math.exp(-drift*1.4));
   fragmentMotion.forEach(({origin,spin,scale,velocity},i)=>{
    dummy.position.copy(origin).addScaledVector(velocity,travel);
    dummy.rotation.set(spin.x*drift,spin.y*drift,spin.z*drift);
    dummy.scale.copy(scale).multiplyScalar(1-T.MathUtils.smoothstep(drift,22,30));
    dummy.updateMatrix();fragments.setMatrixAt(i,dummy.matrix);
   });
   fragments.instanceMatrix.needsUpdate=true;
  }
  if(b.launched!==lastSpawn){launchTime=s.elapsed;lastSpawn=b.launched;}
  const since=s.elapsed-launchTime,until=b.nextSpawn-b.age;
  const free=b.wings.findIndex(e=>!e?.alive);
  const standby=combat&&free>=0&&until<1.95;
  const open=standby?1-T.MathUtils.smoothstep(until,.65,1.86):combat?1-T.MathUtils.smoothstep(since,.64,1.76):0;
  doors.forEach((m,i)=>m.position.x=(i?1:-1)*(5.9+open*9.96));
  bayLight.color.setHex(open>.03?(Math.sin(t*13)>0?0xff5526:0xffc773):0x8fcdf4);
  bayMist.visible=open>.02;
  bayMist.scale.set(31*open,13,1);bayMist.material.opacity=.42*open;
  readyCraft.root.visible=standby;
  if(standby){
   const travel=Math.pow(Math.max(0,1-until/1.75),3.2);
   readyCraft.root.position.set((b.launched%3-1)*5,-2+7*T.MathUtils.smoothstep(travel,.935,1),101+25*travel);
   readyCraft.root.rotation.y=PI+(free-1)*.21;
  }
  for(const [i,x] of mounts.entries()){
   if(!destroy){
    normal.copy(s.p).sub(b.p).sub(x.g.position);
    normal.y=Math.max(-58,Math.min(105,normal.y));
    x.g.quaternion.setFromUnitVectors(beam0,normal.normalize());
   }
   x.flare.visible=combat&&b.turrets[i].flash>0;
   x.flare.scale.setScalar(1.2+b.turrets[i].flash*18);
  }
  for(const [i,f] of fires.entries()){
   const age=broken-f.delay, {sprite,glow}=f;
   sprite.visible=glow.visible=destroy&&age>=0&&age<11;
   if(!sprite.visible)continue;
   const grow=1-Math.exp(-age*6.7);
   const scale=(i===2?74:35+7*(i%4))*grow*(.42+.58*Math.exp(-age*.36));
   sprite.position.set(f.x+Math.sin(i)*age*1.9,f.y+age*2.1,f.z+grow*13);
   glow.position.copy(sprite.position);
   sprite.scale.setScalar(scale*(.96+.061*Math.sin(t*15+i)));
   sprite.material.rotation=i*3.3+age*(i%2?.42:-.52);
   sprite.material.opacity=(1-T.MathUtils.smoothstep(age,1,11))*.97;
   glow.scale.setScalar(scale*1.98);
   glow.material.opacity=sprite.material.opacity*(.63+.13*Math.sin(t*12+i));
  }
  const blast=destroy?T.MathUtils.smoothstep(broken,.30,.41)*Math.exp(-Math.max(0,broken-.41)*5.2):0;
  core.visible=streak.visible=blast>.005;core.scale.setScalar(172+drift*91);
  core.material.opacity=blast;streak.material.opacity=blast*.84;streak.scale.set(370,12+drift*18,1);
  flash.position.set(0,9,126-drift*37);
  flash.intensity=entry?0:destroy?2350*blast+340*Math.exp(-broken*.79):
   damage*(39+16*Math.sin(t*18.2))+(s.elapsed-(s.carrier.impactAt??-3)<.09?170:0);
 };
 update.contact=contact;
 return update;
}

// A turbulent emissive cloud, generated once. Changing the map radius and
// exposing a darker rim gives a burning core without a full-screen overlay.
function plumeTexture() {
 const rnd=randomFrom(32959),c=document.createElement('canvas');c.width=c.height=192;
 const ctx=c.getContext('2d'),data=ctx.createImageData(192,192),a=data.data;
 const grid=Float32Array.from({length:65536},()=>rnd());
 const smooth=t=>t*t*(3-2*t),at=(x,y)=>grid[(x&255)+((y&255)<<8)];
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
 }
 for(let y=0,i=0;y<192;y++)for(let x=0;x<192;x++,i+=4){
  const r=Math.hypot(x-96,y-96)/96;
  let f=0;
  for(let k=1;k<=32;k*=2)f+=Math.abs(noise(x*k/31,y*k/31)-.5)/Math.pow(k,.61);
  const hot=T.MathUtils.clamp(1.04-r*1.23+(f-.43)*1.52,0,1);
  a[i]=76+179*Math.min(1,hot*1.9);a[i+1]=18+237*hot**1.77;a[i+2]=14+225*hot**4;
  a[i+3]=255*T.MathUtils.smoothstep(hot,.02,.42)*(1-T.MathUtils.smoothstep(r,.53,1));
 }
 ctx.putImageData(data,0,0);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function capitalFlameTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
 for(const [p,color] of [[0,'rgba(255,250,232,1)'],[.13,'rgba(255,245,218,.96)'],[.26,'rgba(255,185,108,.53)'],[.49,'rgba(245,97,33,.29)'],[.72,'rgba(204,57,16,.11)'],[1,'rgba(191,49,12,0)']])g.addColorStop(p,color);
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
