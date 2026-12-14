// 八大行星 | +Y 向上，+Z 朝镜头，球半径 1。Node.js 22+
import * as T from '../vendor/three.module.min.js'
import {GLTFExporter} from '../vendor/GLTFExporter.js'
import {writeFile} from 'node:fs/promises'
globalThis.FileReader=class{async readAsArrayBuffer(b){this.result=await b.arrayBuffer();this.onloadend()}}
const {sin,cos,PI,sqrt,exp}=Math, tau=2*PI
const V=(...args)=>new T.Vector3(...args), Z=V(0,0,1)
const sides=[-1,1], zero=[0,0,0]
const cache=new Map()
function mat(hex,roughness=.43,metalness=.04){
 const name=hex+'_'+roughness+'_'+metalness
 if(!cache.has(name))cache.set(name,new T.MeshStandardMaterial({name,color:hex,roughness,metalness}))
 return cache.get(name)
}
function glow(color){return new T.MeshBasicMaterial({color,name:'Glow'+color})}
const gold=mat('#ffb02c',.3,.35), sunny=mat('#ffe88b',.3,.18),white=glow('#fffef6'),ivory=mat('#fff7e9'),
 ink=mat('#241839'),ruby=mat('#571236'), pink=mat('#ff687a'), rose=mat('#ff8188'),chrome=mat('#c1d2e7',.28,.4),steel=mat('#6579a2',.26,.48)
const ball=new T.SphereGeometry(1,32,20)
function add(g,o,name,p=zero){
 o.name=name; o.position.set(...p); g.add(o);return o
}
function group(g,n,p){return add(g,new T.Group(),n,p)}
function mesh(g,n,geo,m,p){return add(g,new T.Mesh(geo,m),n,p)}
function oval(g,n,p,s,m){
 const o=mesh(g,n,ball,m,p);o.scale.set(...s);return o
}
function bead(g,n,p,r,m){return oval(g,n,p,[r,r,r],m)}
function tor(g,n,p,r,w,m){return mesh(g,n,new T.TorusGeometry(r,w,12,72),m,p)}
function rod(g,n,p,top,base,h,m){return mesh(g,n,new T.CylinderGeometry(top,base,h,56),m,p)}
function tube(g,n,points,w,m,caps=true,loop=false){
 const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),loop)
 const tube=mesh(g,n,new T.TubeGeometry(curve,Math.max(16,points.length*4),w,10,loop),m)
 if(caps&&!loop)for(const p of [points[0],points.at(-1)])bead(g,n+'Tip',p,w,m)
 return tube
}
function outline(pts,k=.18){
 const s=new T.Shape()
 pts.forEach(([x,y],i)=>{
  const mix=([a,b])=>[x+(a-x)*k,y+(b-y)*k]
  if(!i)s.moveTo(...mix(pts.at(-1)))
  else s.lineTo(...mix(pts[i-1]))
  s.quadraticCurveTo(x,y,...mix(pts[(i+1)%pts.length]))
 })
 s.closePath();return s
}
function solid(g,n,pts,p,m,d=.04,b=.012,k=.16){
 const shape=Array.isArray(pts)?outline(pts,k):pts
 return mesh(g,n,new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:b,bevelSize:b,bevelSegments:4,curveSegments:6,steps:1}),m,p)
}
const star=(r,a=PI/2,k=.52)=>Array.from({length:10},(_,i)=>{
 const t=a+i*PI/5,l=i%2?r*k:r;return [l*cos(t),l*sin(t)]
})
const on=(x,y,d=0)=>[x,y,sqrt(Math.max(0,1-x*x-y*y))+d]
function spot(g,n,x,y,w,h,d,m,th=.022){
 const o=oval(g,n,on(x,y,d),[w,h,th],m)
 o.quaternion.setFromUnitVectors(Z,V(...on(x,y)).normalize());return o
}
const arc=(g,n,pts,w,m,d=.02)=>tube(g,n,pts.map(([x,y])=>on(x,y,d)),w,m)
// 轮廓细分并投影到球面。地貌采用经纬度，表情采用正面投影。
function patch(g,n,shape,m,d,geo=false){
 const s=new T.ShapeGeometry(Array.isArray(shape)?outline(shape,.15):shape,6)
 const pts=s.attributes.position,ids=s.index.array,xyz=[],norm=[],indices=[],lookup=new Map()
 const max=geo?5.4:.052
 function tri(a,b,c){
  if(Math.max(a.distanceTo(b),a.distanceTo(c),b.distanceTo(c))>max){
   const l=a.distanceTo(b),m=b.distanceTo(c),n=c.distanceTo(a)
   if(m>=l&&m>=n)[a,b,c]=[b,c,a]
   else if(n>=l&&n>=m)[a,b,c]=[c,a,b]
   const mid=a.clone().lerp(b,.5)
   tri(a,mid,c);tri(mid,b,c);return
  }
  for(const {x,y} of [a,b,c]){
   const i=x*PI/180,j=y*PI/180
   const id=Math.round(x*1e5)+':'+Math.round(y*1e5)
   if(lookup.has(id)){indices.push(lookup.get(id));continue}
   indices.push(xyz.length/3);lookup.set(id,xyz.length/3)
   const p=geo?[cos(j)*sin(i),sin(j),cos(j)*cos(i)]:on(x,y)
   norm.push(...p);xyz.push(...p.map(q=>q*(1+d)))
  }
 }
 for(let i=0;i<ids.length;i+=3)tri(...[0,1,2].map(j=>V().fromBufferAttribute(pts,ids[i+j])))
 const out=new T.BufferGeometry()
 out.setIndex(indices)
 out.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 out.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 mesh(g,n,out,m)
}
function globe(g,colors,field){
 const geometry=new T.SphereGeometry(1,128,108),c=[],palette=colors.map(v=>new T.Color(v))
 const pos=geometry.attributes.position
 for(let i=0;i<pos.count;i++){
  const {x,y,z}=V().fromBufferAttribute(pos,i)
  const t=T.MathUtils.clamp(field(x,y,z),0,.99999)*(palette.length-1), j=Math.floor(t)
  const col=palette[j].clone().lerp(palette[j+1],t-j)
  col.multiplyScalar(Math.min(1,.88+.12*y+.07*z))
  c.push(col.r,col.g,col.b)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(c,3))
 mesh(g,'Globe',geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.51,name:'Atmosphere'}))
}
function blush(g,x,y,w=.12){
 for(const s of sides){
  spot(g,'Rouge',s*x,y,w,.064,.006,rose,.017)
  for(const j of [-.024,.024]){
   const a=s*x+j
   arc(g,'Shine',[[a-.009,y-.018],[a+.009,y+.018]],.007,mat('#ffd2b6'),.028)
  }
 }
}
function hand(g,n,p,m,side){
 const h=group(g,n,p)
 oval(h,'Palm',[0,0,0],[.145,.152,.115],m)
 for(let i=0;i<3;i++)oval(h,'Finger',[side*.032,.06-i*.059,.061],[.104-.01*i,.052,.067],m)
 oval(h,'Thumb',[-side*.084,.036,.086],[.061,.092,.069],m).rotation.z=side*.45
 return h
}
let tracks=[]
function key(o,kind,times,values){
 const name=o.name+'.'+kind
 if(kind==='quaternion'){
  tracks.push(new T.QuaternionKeyframeTrack(name,times,values.flatMap(a=>o.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(...a))).toArray())))
 }else{
  const v=values.flatMap(a=>kind==='position'?o.position.clone().add(V(...a)).toArray():[a,a,a])
  tracks.push(new T.VectorKeyframeTrack(name,times,v))
 }
}
const spin=(o,t,v)=>key(o,'quaternion',t,v)
const tilt=(o,t,v)=>spin(o,t,v.map(z=>[0,0,z]))
const move=(o,t,v)=>key(o,'position',t,v)
const show=(o,t,v)=>{o.scale.setScalar(.001);key(o,'scale',t,v.map(x=>Math.max(.001,x)))}
async function build(id,fn,action,duration){
 const scene=new T.Scene(),floating=group(scene,'Float'),body=group(floating,'Character')
 const ts=Array.from({length:49},(_,i)=>i/48),time=ts.map(t=>4.4*t)
 tracks=[]
 move(floating,time,ts.map(t=>[0,.052*sin(t*tau),0]))
 spin(floating,time,ts.map(t=>[0,.026*sin(t*tau),.017*sin(t*tau)]))
 const idle=new T.AnimationClip('Idle',4.4,tracks)
 tracks=[]
 fn(body)
 const clip=new T.AnimationClip(action,duration,tracks)
 scene.traverse(o=>o.geometry?.deleteAttribute('uv'))
 const data=await new GLTFExporter().parseAsync(scene,{binary:true,trs:true,animations:[idle,clip]})
 await writeFile(new URL('../models/'+id+'.glb',import.meta.url),new Uint8Array(data))
 console.log(id,data.byteLength,action,tracks.length)
}

function earth(body){
 const earth=group(body,'Earth')
 earth.rotation.z=-.055
 globe(earth,['#1233a8','#0758df','#098cfc','#32c9ff','#92ecff'],(x,y,z)=>.48+.45*y+.065*sin(10*y+2*x+z))
 const continents=group(earth,'Continents'),leaf=mat('#62c456'),lime=mat('#95db55'),forest=mat('#29ad76')
 const land=(name,pts,m=leaf)=>patch(continents,name,pts,m,name==='Africa'?.009:.005,true)
 land('NorthAmerica',[[-145,59],[-130,71],[-94,75],[-74,67],[-52,61],[-39,57],[-31,43],[-21,42],[-26,32],[-40,28],[-43,17],[-56,9],[-55,-2],[-48,-11],[-58,-8],[-70,5],[-86,8],[-98,29],[-123,36],[-116,53]],leaf)
 land('Greenland',[[-34,72],[-7,76],[7,63],[-2,52],[-17,51],[-19,62]],lime)
 land('SouthAmerica',[[-56,-9],[-37,-13],[-24,-25],[-17,-27],[-20,-40],[-32,-46],[-37,-65],[-51,-69],[-47,-44],[-65,-29]],leaf)
 land('Eurasia',[[13,56],[25,69],[48,66],[65,76],[114,64],[144,56],[171,49],[151,37],[155,14],[133,19],[112,-8],[95,9],[86,2],[74,17],[58,6],[52,19],[38,25],[31,36],[21,34],[25,45]],lime)
 land('Africa',[[51,13],[65,19],[85,7],[82,-5],[91,-14],[72,-31],[63,-43],[53,-37],[52,-24],[38,-21],[37,-13],[47,-7],[44,0]],leaf)
 land('Australia',[[105,-21],[136,-12],[155,-34],[144,-47],[128,-43],[119,-35],[99,-38]],forest)
 land('Antarctica',[[-175,-77],[-124,-71],[-85,-81],[-16,-70],[21,-77],[80,-69],[114,-79],[174,-72],[175,-89],[-175,-89]],mat('#cafaff'))
 for(const [x,y,w] of [[-.66,.57,.17],[.51,.69,.205],[-.68,-.52,.19],[.54,-.55,.18],[.08,-.85,.16],[-.24,.87,.12]]){
  const c=group(earth,'Cloud',on(x,y,.018))
  c.quaternion.setFromUnitVectors(Z,V(...on(x,y)))
  for(const [dx,dy,r] of [[0,0,1],[-.6,.08,.37],[.04,.18,.49],[.55,.07,.33]]){
   oval(c,'Mist',[dx*w,dy*w,0],[w*r,w*(r===1?.21:r*.75),w*.29],mat('#e4faff'))
  }
 }
 const face=group(earth,'Face'),eyes=group(face,'MoonEyes')
 for(const s of sides){
  arc(eyes,'Crescent',[[s*.133,.094],[s*.205,.201],[s*.301,.224],[s*.384,.19],[s*.446,.107]],.033,ink)
 }
 blush(face,.467,-.068)
 const mouth=new T.Shape()
 mouth.moveTo(-.223,-.081);mouth.bezierCurveTo(-.17,-.02,.08,-.119,.202,-.042)
 mouth.bezierCurveTo(.289,-.028,.195,-.363,.02,-.365)
 mouth.bezierCurveTo(-.157,-.386,-.24,-.136,-.223,-.081)
 patch(face,'Laugh',mouth,ruby,.006)
 const tongue=new T.Shape()
 tongue.moveTo(-.135,-.262);tongue.bezierCurveTo(-.081,-.186,.076,-.188,.147,-.25)
 tongue.bezierCurveTo(.102,-.384,-.061,-.382,-.135,-.262)
 patch(face,'Tongue',tongue,pink,.012)
 const time=[0,.17,.37,.54,.71,.86,1.11,1.39]
 move(body,time,[zero,[0,-.055,0],[0,.127,0],[0,.07,0],[0,.115,0],[0,.048,0],[0,-.018,0],zero])
 tilt(earth,time,[0,.06,-.1,-.01,.088,.04,-.036,0])
 key(eyes,'scale',[0,.19,.25,.91,.97,1.39],[1,1,.001,.001,1,1])
 for(const s of sides){
  const eye=group(face,'StarEye'+s,on(s*.286,.156,.042))
  eye.quaternion.setFromUnitVectors(Z,V(...eye.position).normalize())
  oval(eye,'Eye',[0,0,0],[.138,.167,.044],ink)
  solid(eye,'Star',star(.094),[.009,.008,.046],sunny,.007,.005)
  bead(eye,'Spark',[.073,.091,.034],.019,white)
  show(eye,[0,.18,.304,.385,.87,1.008,1.39],[0,0,1.12,1,1,0,0])
  const tool=group(body,s===-1?'Knife':'Fork',[s*1.015,-.171,.594])
  tool.rotation.z=-s*.135
  hand(tool,'Mitten',[0,0,.048],mat('#ecf5ff'),s)
  rod(tool,'Handle',[0,.075,-.043],.039,.052,.61,steel)
  bead(tool,'End',[0,-.225,-.043],.052,chrome)
  rod(tool,'Neck',[0,.31,-.043],.04,.04,.28,chrome)
  rod(tool,'Collar',[0,.188,-.043],.054,.054,.045,gold)
  if(s<0){
   solid(tool,'DinnerKnife',[[-.03,.34],[-.055,.91],[-.01,.969],[.056,.934],[.13,.76],[.133,.48],[.057,.367]],[0,0,-.066],chrome,.045,.016,.29)
   tube(tool,'Polish',[[.08,.476,-.001],[.106,.638,-.001],[.07,.832,-.001]],.008,ivory)
  }else{
   solid(tool,'ForkBase',[[-.024,.355],[-.123,.483],[-.124,.554],[.124,.554],[.123,.483],[.024,.355]],[0,0,-.06],chrome,.043,.012)
   for(let i=-3;i<=3;i+=2){
    const x=i*.037
    tube(tool,'Tine',[[x,.536,-.043],[x,.704,-.063],[x,.888,.005]],.023,chrome)
   }
  }
  move(tool,time,[zero,[s*.014,-.105,0],[-s*.016,.265,.04],[0,.129,.04],[-s*.012,.254,.03],[0,.114,0],[0,-.032,0],zero])
  tilt(tool,time,[0,.13*s,-.086*s,.093*s,-.094*s,.068*s,-.017*s,0])
 }
}

function mars(body){
 const head=group(body,'Mars')
 head.rotation.z=.065
 globe(head,['#88293b','#cb3a2d','#ef5035','#ff7547','#ffab68'],(x,y,z)=>.51+.39*y+.073*sin(12*y+6*x+cos(z*10))+.03*sin(25*x+6*z))
 const dark=mat('#bf4127'),clay=mat('#e55c31'),skin=mat('#ff7643'),copper=mat('#f59851',.35,.22)
 const cap=[]
 for(let x=-180;x<=180;x+=9)cap.push([x,61+3*sin(x*.12)+2*cos(x*.21)])
 for(let i=0;i<cap.length-1;i++)patch(head,'IceCap',[cap[i],cap[i+1],[cap[i+1][0],90],[cap[i][0],90]],mat('#ffe4cb'),.01,true)
 patch(head,'Marineris',[[-102,-16],[-86,-11],[-67,-21],[-48,-21],[-28,-34],[-20,-44],[6,-49],[17,-60],[-12,-55],[-37,-42],[-46,-33],[-86,-29]],dark,.007,true)
 patch(head,'Volcanoes',[[33,53],[65,44],[69,29],[88,27],[121,38],[116,9],[77,8],[66,16],[47,22],[50,32],[31,42]],dark,.007,true)
 patch(head,'Highlands',[[22,-31],[45,-16],[60,-23],[88,-16],[132,-29],[115,-53],[72,-50],[53,-38],[41,-39]],clay,.007,true)
 for(const [lon,lat,r] of [[-45,32,.076],[-64,29,.108],[-55,20,.041],[38,39,.04],[51,27,.095],[41,-25,.107],[30,-32,.048],[-50,-18,.083],[-22,-37,.072],[82,6,.09],[140,20,.145],[118,-32,.16],[-114,38,.11],[-138,-16,.2],[174,-26,.086],[148,4,.071]]){
  const a=lon*PI/180,b=lat*PI/180,P=V(cos(b)*sin(a),sin(b),cos(a)*cos(b))
  const pit=group(head,'Crater',P.toArray())
  pit.quaternion.setFromUnitVectors(Z,P)
  oval(pit,'Basalt',[0,0,.004],[r,r,.012],dark)
  tor(pit,'Lip',[0,0,.002],r,.14*r,clay)
 }
 const face=group(head,'Face'),goggles=group(head,'Goggles')
 const rubber=mat('#322034'),frame=mat('#454561',.32,.32)
 const strap=tor(goggles,'Strap',[0,.089,0],.976,.051,rubber)
 strap.rotation.x=PI/2;strap.scale.z=2.25
 const lens=new T.MeshStandardMaterial({name:'IceGlass',transparent:true,opacity:.21,color:'#6cdcff',roughness:.17,metalness:.08,depthWrite:false})
 for(const s of sides){
  const eye=group(face,'FocusedEye'+s,on(.299*s,.058,.026))
  eye.rotation.y=s*.25
  oval(eye,'Liner',[0,0,0],[.199,.168,.044],ink)
  oval(eye,'White',[0,-.006,.016],[.185,.151,.05],ivory)
  oval(eye,'Iris',[-s*.028,-.008,.065],[.104,.125,.031],mat('#682f23'))
  oval(eye,'Pupil',[-s*.023,.006,.081],[.087,.104,.027],ink)
  bead(eye,'Gleam',[-s*.023-.029,.047,.107],.028,white)
  const brow=group(face,'Brow'+s)
  arc(brow,'Frown',[[s*.067,.365],[s*.2,.404],[s*.334,.452],[s*.435,.512]],.037,mat('#421826'),.036)
  const framePoints=[[.044,.21],[.139,.258],[.39,.287],[.566,.288],[.63,.209],[.646,.067],[.57,-.099],[.417,-.165],[.21,-.155],[.091,-.067],[.047,.074]]
  const path=framePoints.map(([x,y])=>[s*x,y,1.151-.591*x*x])
  tube(goggles,'Seal',path.map(([x,y,z])=>[x,y,z-.049]),.082,rubber,false,true)
  tube(goggles,'Rim',path,.052,frame,false,true)
  tube(goggles,'Inset',path.map(([x,y,z])=>[x,y,z+.043]),.015,chrome,false,true)
  const sheet=new T.SphereGeometry(1,40,22)
  const pos=sheet.attributes.position
  for(let i=0;i<pos.count;i++){
   const x=s*.341+.294*pos.getX(i)
   pos.setXYZ(i,x,.066+.221*pos.getY(i),1.141-.59*x*x+.025*pos.getZ(i))
  }
  sheet.computeVertexNormals()
  sheet.normalizeNormals()
  mesh(goggles,'Visor',sheet,lens)
  tube(goggles,'Glint',[[s*.47,.219,1.032],[s*.516,.181,1.004],[s*.555,.128,.985]],.012,white)
  const hinge=group(goggles,'Hinge',[s*.697,.087,.757])
  hinge.rotation.y=s*.68
  solid(hinge,'Buckle',[[-.075,-.134],[.075,-.134],[.075,.134],[-.075,.134]],[0,0,-.042],copper,.077,.018)
  for(const y of [-.072,.072])bead(hinge,'Pin',[0,y,.046],.025,chrome)
  move(brow,[0,.31,.65,.98,1.48],[zero,[0,s<0?.055:-.018,0],[0,.062,0],[0,.027,0],zero])
 }
 tube(goggles,'Bridge',[[-.077,.154,1.139],[0,.184,1.16],[.077,.154,1.139]],.049,frame)
 arc(face,'Pout',[[-.144,-.351],[-.069,-.317],[.022,-.336],[.106,-.305],[.149,-.326]],.021,ruby)
 const tool=group(body,'WrenchHand',[1,-.225,.52])
 tool.rotation.z=-.259
 hand(tool,'Grip',[0,0,.04],skin,1)
 solid(tool,'Spanner',[[-.07,-.278],[.07,-.278],[.054,.409],[.087,.516],[-.087,.516],[-.054,.409]],[0,0,-.073],chrome,.071,.019)
 tube(tool,'Groove',[[0,.18,.002],[0,.432,.002]],.021,steel)
 tor(tool,'RingEnd',[0,-.316,-.043],.074,.036,chrome)
 const jaw=group(tool,'Jaw',[0,.58,-.061]);jaw.rotation.z=-.16
 solid(jaw,'Steel',[[0,-.147],[-.108,-.117],[-.177,-.03],[-.179,.085],[-.128,.166],[-.083,.182],[-.083,.024],[0,-.037],[.083,.024],[.083,.182],[.128,.166],[.179,.085],[.177,-.03],[.108,-.117]],[0,0,-.022],chrome,.081,.014,.13)
 const mitt=hand(body,'LiftHand',[-.901,-.352,.512],skin,-1)
 const t=[0,.28,.46,.68,.801,1.08,1.287,1.48]
 move(goggles,t,[zero,[0,-.113,.016],[0,-.121,.014],[0,.071,-.003],[0,.066,0],[0,-.009,0],[0,.005,0],zero])
 tilt(goggles,t,[0,.073,.1,-.014,0,0,0,0])
 move(mitt,t,[zero,[.221,-.051,.4],[.456,-.043,.643],[.459,.238,.669],[.467,.219,.61],[.196,.013,.536],[-.027,-.009,.034],zero])
 tilt(mitt,t,[0,-.11,-.37,-.54,-.42,-.1,.05,0])
 spin(head,t,[zero,[.091,-.077,0],[.072,-.05,0],[-.058,.038,-.065],[-.034,.03,-.047],[.038,0,.02],[-.016,0,0],zero])
 tilt(tool,t,[0,-.053,-.041,.201,.15,-.039,.024,0])
 move(tool,t,[zero,[.014,-.039,0],[.012,0,0],[.016,.118,0],[.016,.096,0],[.01,-.007,0],[0,.016,0],zero])
}

function uranus(body){
 const orb=group(body,'Uranus')
 orb.rotation.z=.249
 const aqua=mat('#7deedc'),indigo=mat('#352364',.36),plum=mat('#221742'),purple=mat('#9752db',.28,.15)
 globe(orb,['#138197','#0dcbbd','#5ce9da','#96f8e1','#d4fffa'],(x,y,z)=>.47+.35*y+.098*sin(23*y+2*x+2*z)+.049*sin(51*y+5*x-3*z)+.036*sin(83*y+x-5*z))
 const ring=group(body,'MintRing',[0,-.326,0])
 ring.rotation.set(.218,0,.155,'ZXY')
 tor(ring,'AquaEdge',zero,1.355,.023,mat('#64faff',.26)).rotation.x=PI/2
 tor(ring,'Starlight',zero,1.361,.015,glow('#a4fffc')).rotation.x=PI/2
 const face=group(orb,'Face')
 for(const s of sides){
  const eye=group(face,'Wonder'+s,on(.307*s,.114,.021))
  eye.quaternion.setFromUnitVectors(Z,V(...eye.position).normalize())
  oval(eye,'Iris',zero,[.168,.181,.053],mat('#112746',.25))
  oval(eye,'Turquoise',[0,-.041,.008],[.154,.139,.055],mat('#128da3',.27))
  oval(eye,'Pupil',[0,.02,.028],[.131,.137,.055],mat('#091935',.31))
  oval(eye,'Halo',[.006,-.12,.048],[.071,.03,.011],glow('#83fff1'))
  bead(eye,'Catchlight',[-.061,.075,.071],.044,white)
  bead(eye,'Tiny',[.023,.049,.079],.018,white)
  arc(face,'Brow',[[.247*s,.401],[.311*s,.412],[.391*s,.384]],.015,ink)
 }
 arc(face,'Kitten',[[-.093,-.075],[-.073,-.112],[-.032,-.112],[0,-.078],[.04,-.109],[.078,-.106],[.095,-.071]],.014,ruby)
 blush(face,.437,-.116,.106)
 const hat=group(orb,'TopHat',[-.264,.898,.062])
 hat.rotation.z=.171
 oval(hat,'Brim',zero,[.541,.056,.477],plum)
 tor(hat,'Binding',[0,0,0],.508,.019,purple).rotation.x=PI/2
 rod(hat,'Crown',[0,.18,0],.366,.302,.386,indigo)
 tor(hat,'Lip',[0,.371,0],.353,.02,mat('#6544a4')).rotation.x=PI/2
 rod(hat,'Ribbon',[0,.097,0],.333,.318,.102,purple)
 tor(hat,'Cord',[0,.05,0],.318,.009,gold).rotation.x=PI/2
 const moon=new T.Shape()
 moon.moveTo(.04,.151);moon.bezierCurveTo(-.149,.205,-.218,-.085,-.035,-.143)
 moon.bezierCurveTo(.039,-.165,.12,-.116,.138,-.055)
 moon.bezierCurveTo(.011,-.114,-.077,.076,.04,.151)
 solid(hat,'Moon',moon,[0,.227,.363],gold,.027,.009).rotation.z=.24
 const wand=group(body,'MagicWand',[.902,-.058,.621])
 wand.rotation.z=-.254
 rod(wand,'Handle',[0,.201,-.016],.031,.043,.761,purple)
 for(const y of [-.185,.157,.516])rod(wand,'Ferrule',[0,y,-.016],.048,.048,.048,gold)
 const tip=group(wand,'StarTip',[0,.665,-.015])
 solid(tip,'Star',star(.186),[0,0,-.044],gold,.08,.021)
 solid(tip,'Heart',star(.125),[0,0,.042],sunny,.012,.008)
 hand(wand,'Fingers',[0,0,.053],aqua,1)
 const wave=group(body,'Wave',[-.884,-.115,.73])
 oval(wave,'Palm',zero,[.161,.115,.106],aqua)
 for(let j=0;j<4;j++)oval(wave,'Digit',[-.112+j*.047,.092+.026*sin(j),0],[.042,.086,.053],aqua).rotation.z=.37
 oval(wave,'Thumb',[.106,.024,.044],[.068,.076,.059],aqua)
 wave.rotation.z=.55
 const t=[0,.245,.516,.693,.938,1.235,1.572]
 tilt(wand,t,[0,-.363,.526,.186,-.036,.073,0])
 move(wand,t,[zero,[.03,-.117,.02],[-.054,.204,.15],[.036,.141,.072],[.012,.065,.013],[0,-.013,0],zero])
 tilt(tip,t,[0,-.42,1.01,1.682,2.74,4.75,tau])
 tilt(wave,t,[0,.11,-.176,.264,-.38,.194,0])
 move(wave,t,[zero,[0,-.04,0],[-.047,.17,0],[-.046,.148,0],[-.053,.138,0],[0,.041,0],zero])
 spin(orb,t,[zero,[.037,.037,.11],[-.054,-.072,-.193],[-.079,.012,-.088],[.054,0,.058],[.037,.021,-.026],zero])
 tilt(hat,t,[0,.073,-.19,.049,-.052,.028,0])
 move(hat,t,[zero,zero,[0,.077,0],[0,.019,0],zero,zero,zero])
 tilt(ring,t,[0,.035,-.177,-.088,.065,.012,0])
 for(let i=0;i<5;i++){
  const sparkle=group(body,'Charm'+i,[.729,.808,.656])
  const x=1.283-i*.202,y=[.67,1.034,1.219,1.081,1.264][i]
  const size=[.066,.091,.062,.086,.054][i]
  solid(sparkle,'Twinkle',star(size,PI/2,.39),[0,0,0],i%2?glow('#ffdd7c'):white,.019,.005)
  const k=.45+i*.042,ts=[0,k,k+.24,k+.49,k+.77,1.572]
  move(sparkle,ts,[zero,zero,[(x-.729)*.82,(y-.808)*.73,.051],[x-.729,y-.808,.047],[x-.76,y-.755,.043],zero])
  show(sparkle,ts,[0,0,1.12,.88,0,0]);tilt(sparkle,ts,[0,0,.471,1.243,2.38,0])
 }
}
await build('earth',earth,'Feast',1.39)
await build('mars',mars,'Repair',1.48)
await build('uranus',uranus,'Magic',1.572)



// 四位新角色，按局部坐标设置动作枢轴。
function disc(g,n,p,r,h,m){
 const a=rod(g,n,p,r,r,h,m);a.rotation.x=PI/2;return a
}
function roundEye(g,n,x,y,w,h,gaze,iris){
 const e=group(g,n,on(x,y,.017))
 e.quaternion.setFromUnitVectors(Z,V(...e.position).normalize())
 oval(e,'Edge',[0,0,-.002],[w+.012,h+.014,.047],ink)
 oval(e,'Sclera',[0,-.005,.012],[w,h,.056],ivory)
 const pupil=group(e,n+'Look',[gaze[0],gaze[1],.063])
 oval(pupil,'Iris',zero,[w*.616,h*.713,.03],iris)
 oval(pupil,'Pupil',[0,.012,.014],[w*.485,h*.588,.032],ink)
 bead(pupil,'Glint',[-w*.199,h*.302,.044],.031,white)
 bead(pupil,'GlintMini',[w*.212,-h*.093,.043],.013,white)
 return pupil
}
function twinkle(g,name,p,r,color){
 const a=group(g,name,p)
 const shape=Array.from({length:8},(_,j)=>[r*cos(j*PI/4)*(j%2?.285:.81),r*sin(j*PI/4)*(j%2?.285:1)])
 solid(a,'Diamond',shape,zero,color,.012,.004,.11)
 return a
}
function mercury(body){
 const head=group(body,'Mercury')
 head.rotation.set(.005,.092,-.107)
 const pewter=mat('#9f8490'),rim=mat('#cfaca2'),glove=mat('#f0c9ad')
 globe(head,['#695d78','#b09089','#d9b6a5','#f7e3d4'],(x,y,z)=>.525+.308*y+.043*sin(19*x+3*sin(17*y+6*z))+.035*sin(28*y+4*z)+.017*cos(84*z+76*x))
 const holes=group(head,'Craters')
 for(const [lon,lat,r] of [[-55,26,.153],[-34,45,.094],[-14,57,.127],[-70,-9,.076],[-38,-26,.091],[-4,-42,.091],[25,-30,.081],[-19,-38,.047],[57,27,.101],[28,54,.062],[-65,48,.06],[-42,17,.041],[24,-41,.054],[-97,34,.17],[130,49,.122],[97,-15,.135],[162,11,.201],[-128,-3,.118],[74,-27,.095],[62,-8,.05],[97,38,.071],[-153,-42,.191],[-131,-30,.045],[115,-51,.15],[-83,-25,.11],[170,-20,.067]]){
  const a=lon*PI/180,b=lat*PI/180,v=V(cos(b)*sin(a),sin(b),cos(a)*cos(b))
  const crater=group(holes,'Crater',v.toArray())
  crater.quaternion.setFromUnitVectors(Z,v)
  oval(crater,'Basin',[0,0,.004],[r,r,.015],pewter)
  tor(crater,'Rim',[0,0,-.13*r*r],r,.137*r,rim)
  const points=Array.from({length:9},(_,j)=>[r*.8*cos(.35+j*.29),r*.8*sin(.35+j*.29),.012])
  tube(crater,'Shade',points,.083*r,mat('#876d79'))
 }
 const face=group(head,'Face')
 const ts=[0,.18,.39,.53,.72,.89,1.025,1.24,1.49]
 for(const s of sides){
  const pupil=roundEye(face,'WatchEye'+s,.3*s,s===1?.205:.157,.181,s===1?.201:.172,[.049,.002],mat('#804735'))
  move(pupil,ts,[zero,[.008,-.042,0],[.009,-.046,0],[.015,-.034,0],[.014,.014,0],[.01,.013,0],zero,zero,zero])
 }
 arc(face,'BrowLow',[[-.445,.408],[-.363,.382],[-.18,.337],[-.146,.349]],.025,ink)
 arc(face,'BrowHigh',[[.151,.435],[.221,.5],[.327,.521],[.401,.496]],.027,ink)
 spot(face,'Gasp',.076,-.139,.115,.168,.017,ruby,.04)
 spot(face,'Tongue',.076,-.221,.083,.055,.056,pink,.013)
 blush(face,.411,-.094,.08)
 const drop=group(face,'Sweat',on(-.619,-.035,.035))
 drop.rotation.z=.18
 oval(drop,'Drop',[0,-.008,.01],[.059,.076,.05],mat('#36bbff',.25))
 rod(drop,'Taper',[0,.054,.011],.002,.057,.144,mat('#36bbff',.25))
 bead(drop,'Reflection',[-.022,.014,.055],.015,white)
 move(drop,ts,[zero,[0,-.027,0],[0,-.066,0],[0,-.094,0],[0,.036,.011],[0,.048,0],[0,.013,0],zero,zero])
 const fist=hand(body,'RunnerFist',[-.776,-.418,.686],glove,-1)
 const watch=group(body,'Stopwatch',[.907,-.063,.754])
 watch.rotation.z=-.114
 disc(watch,'Back',zero,.291,.091,steel)
 disc(watch,'Dial',[0,0,.062],.257,.047,ivory)
 tor(watch,'Bezel',[0,0,.083],.272,.027,chrome)
 tor(watch,'Inner',[0,0,.09],.246,.008,steel)
 tor(watch,'Loop',[0,.405,0],.066,.017,chrome)
 rod(watch,'Button',[0,.333,0],.06,.043,.075,steel)
 rod(watch,'Knob',[0,.364,0],.064,.064,.027,chrome)
 const key=group(watch,'SideButton',[.219,.226,0]);key.rotation.z=-.72
 rod(key,'Key',zero,.041,.036,.083,chrome)
 for(let j=0;j<12;j++){
  const tick=group(watch,'Tick')
  tick.rotation.z=j*PI/6
  rod(tick,'Index',[0,.204,.094],.008,.009,j%3?.033:.058,ink)
 }
 const needle=group(watch,'SecondHand',[0,0,.111])
 needle.rotation.z=-.87
 tube(needle,'Needle',[[0,-.04,0],[0,.187,0]],.011,mat('#fa323a'))
 tube(watch,'MinuteHand',[[0,0,.092],[-.106,.066,.092]],.013,ink)
 bead(watch,'Pin',[0,0,.12],.025,gold)
 hand(watch,'WatchGrip',[.194,-.263,.049],glove,1)
 tilt(needle,ts,[0,-.9,-2.11,-3.23,-4.43,-5.18,-6,-6.25,-tau])
 move(watch,ts,[zero,[-.074,-.132,.206],[-.048,-.211,.319],[-.063,-.126,.232],[-.006,.105,0],[.016,.11,0],[.016,.072,0],[.004,-.013,0],zero])
 tilt(watch,ts,[0,.165,.29,.226,-.074,-.063,.052,-.014,0])
 spin(head,ts,[zero,[.151,.102,-.061],[.203,.139,-.154],[.089,.061,.011],[-.077,.021,-.162],[.002,.032,-.091],[0,.015,-.048],[0,0,.024],zero])
 move(body,ts,[zero,[-.045,0,0],[-.087,-.033,0],[-.121,-.087,0],[.188,.09,0],[.224,.071,0],[.146,.021,0],[-.026,-.01,0],zero])
 move(fist,ts,[zero,[-.048,.06,0],[-.142,.11,0],[-.107,.074,0],[.202,.148,.156],[.05,-.077,.102],[-.119,.04,.008],[.06,0,0],zero])
 for(let i=0;i<3;i++){
  const line=group(body,'Rush'+i,[-1.078,.24-i*.217,0])
  tube(line,'Trail',[[-.283,0,0],[.167,.064,0]],.015,glow('#9cdfff'))
  show(line,[0,.555,.696,.83,1.08,1.49],[0,0,1,.88,0,0])
 }
}
function venus(body){
 const head=group(body,'Venus')
 head.rotation.z=.159
 globe(head,['#d07332','#f59132','#ffbe44','#ffda74','#fff3b8','#ffffde'],(x,y,z)=>{
  const lat=y+.065*sin(3.6*x+3*z+4*y)+.031*sin(7*x-2*z+4*y)
  return .56+.228*y+(.18+.074*cos(5*z))*sin(15*lat)+.06*sin(28*lat+1.1)
 })
 const cream=mat('#ffecb6')
 for(const [i,lat] of [-.698,-.45,.55,.775].entries()){
  const pts=Array.from({length:42},(_,j)=>{
   const a=j*tau/42,h=lat+.04*sin(3*a+i)+.064*cos(a*5+.7*i),r=sqrt(1-h*h)
   return [r*sin(a),h,r*cos(a)]
  })
  tube(head,'CreamSwirl',pts,i%2?.029:.043,cream,false,true)
 }
 const face=group(head,'Face')
 const t=[0,.245,.457,.591,.774,.953,1.198,1.535]
 for(const s of sides){
  const eye=group(face,'Glamour'+s,on(.298*s,.139,.027))
  eye.rotation.y=.295*s
  const open=group(eye,'Lidded'+s)
  oval(open,'Ivory',zero,[.191,.13,.053],ivory)
  oval(open,'Iris',[.047,.005,.046],[.094,.116,.036],mat('#944817'))
  oval(open,'Pupil',[.049,.013,.066],[.071,.094,.03],ink)
  bead(open,'Gleam',[.023,-.023,.097],.022,white)
  oval(open,'GoldenLid',[0,.083,.059],[.198,.094,.059],mat('#ffbd47'))
  tube(open,'Liner',[[-.19*s,.043,.077],[-.11*s,.031,.097],[0,.017,.118],[.129*s,.02,.102],[.21*s,.069,.068]],.019,ink)
  for(let i=0;i<2;i++)tube(open,'Lash',[[s*(.133+i*.038),.034+i*.019,.09],[s*(.18+i*.031),.082+i*.022,.08]],.011,ink)
  if(s===-1){
   const wink=group(eye,'Flirt')
   tube(wink,'Wink',[[-.214,-.018,.02],[-.129,.064,.03],[.004,.088,.034],[.15,.022,.021]],.024,ink)
   tube(wink,'Lash',[[-.16,.038,.02],[-.212,.08,.016]],.014,ink)
   const blink=[0,.428,.514,.789,.871,1.535]
   key(open,'scale',blink,[1,1,.001,.001,1,1])
   show(wink,blink,[0,0,1,1,0,0])
  }
  arc(face,'Brow',[[s*.175,.359],[s*.293,.418],[s*.408,.391]],.017,mat('#894124'))
 }
 blush(face,.505,-.067,.093)
 arc(face,'Smirk',[[-.11,-.128],[-.015,-.162],[.093,-.154],[.171,-.091]],.022,ruby)
 arc(face,'Lip',[[.019,-.179],[.056,-.176],[.095,-.164]],.012,pink)
 const m=group(body,'Vanity',[1.007,-.274,.543])
 m.rotation.set(.027,-.392,-.188)
 rod(m,'Handle',[0,.022,0],.056,.047,.494,gold)
 bead(m,'Jewel',[0,-.225,0],.066,gold)
 const glass=group(m,'Mirror',[0,.556,0])
 disc(glass,'GoldBack',zero,.326,.085,gold)
 tor(glass,'Filigree',[0,0,.051],.286,.036,sunny)
 disc(glass,'Glass',[0,0,.054],.259,.03,mat('#c4caee',.19,.18))
 for(let i=0;i<2;i++){
  const e=group(glass,'Reflection',[0,0,.074]);e.rotation.z=-.71
  const x=i?.078:-.066
  tube(e,'Highlight',[[x,-.198,0],[x,.187,0]],i?.017:.041,glow('#fff7f5'))
 }
 solid(glass,'Crest',star(.134),[0,0,-.073],sunny,.024,.012)
 hand(m,'Grip',[0,0,.074],mat('#ffcf65'),1)
 const pose=hand(body,'Pose',[-.681,-.437,.693],mat('#ffd67b'),-1)
 const glint=twinkle(glass,'MirrorFlash',[.227,.273,.183],.14,glow('#fffbbc'))
 show(glint,[0,.34,.548,.841,1.126,1.535],[0,0,1,.65,0,0])
 tilt(glint,t,[0,0,.082,.556,.931,1.57,1.8,2])
 move(m,t,[zero,[-.044,.17,.04],[-.091,.303,.11],[-.09,.331,.085],[-.12,.32,.135],[-.039,.218,.092],[.018,.075,.013],zero])
 spin(m,t,[zero,[0,-.24,.053],[0,-.469,.095],[0,-.347,.133],[0,-.569,.11],[0,-.249,-.034],[0,-.096,-.071],zero])
 spin(head,t,[zero,[-.036,.138,-.042],[-.085,.201,-.119],[-.102,.23,-.048],[-.083,.204,.057],[0,.139,.087],[0,.061,.012],zero])
 move(pose,t,[zero,[.066,.072,.05],[.21,.11,.175],[.297,.229,.216],[.301,.232,.213],[.216,.173,.193],[.044,.048,.083],zero])
}


function jupiter(body){
 const head=group(body,'Jupiter')
 head.rotation.z=.118
 globe(head,['#ae502c','#ce6531','#eda453','#f9c38a','#ffddb1','#fff1d2','#fff9e6'],(x,y,z)=>{
  const j=y+.018*cos(4*x+z+2*y)+.026*sin(6*x+6*y-2*z)+.009*sin(15*x+24*y)
  return .6+.11*y+.253*sin(17*j+1.31)+.096*sin(35*j+.2)+.045*sin(74*j+.4*x)
 })
 // 大红斑由同心的弧面色带组成。
 const lat=-.48,lon=-.441
 for(const [r,m] of [[1,'#e8843c'],[.84,'#f6aa55'],[.718,'#d45827'],[.6,'#ef7d35'],[.46,'#c74522'],[.28,'#d65a22']]){
  const pts=Array.from({length:36},(_,i)=>{
   const a=tau*i/36
   return [lon+.218*r*cos(a)+.014*r*sin(2*a),lat+.135*r*sin(a)-.029*r*cos(a)]
  })
  patch(head,'RedSpot',pts,mat(m),.006+(1-r)*.014)
 }
 const face=group(head,'Face')
 for(const s of sides){
  const eye=group(face,'RoundEye'+s,on(.301*s,.245,.014))
  eye.rotation.y=s*.305
  oval(eye,'Eye',zero,[.136,.143,.052],ink)
  bead(eye,'Sparkle',[-.041,.046,.049],.033,white)
  bead(eye,'Catchlight',[.025,.009,.052],.015,white)

 }
 blush(face,.486,.011,.098)
 const mouth=new T.Shape()
 mouth.moveTo(-.23,.054);mouth.bezierCurveTo(-.187,.084,.037,.017,.224,.085)
 mouth.bezierCurveTo(.305,.091,.212,-.31,.007,-.323)
 mouth.bezierCurveTo(-.154,-.33,-.289,.032,-.23,.054)
 patch(face,'BellyLaugh',mouth,ruby,.006)
 const grin=new T.Shape()
 grin.moveTo(-.205,.05);grin.bezierCurveTo(-.114,.04,.046,.014,.211,.072)
 grin.bezierCurveTo(.157,-.057,-.154,-.074,-.205,.05)
 patch(face,'Teeth',grin,ivory,.014)
 const tongue=new T.Shape()
 tongue.moveTo(-.13,-.23);tongue.bezierCurveTo(-.083,-.142,.09,-.126,.146,-.205);tongue.bezierCurveTo(.09,-.328,-.023,-.358,-.13,-.23)
 patch(face,'Tongue',tongue,pink,.015)
 const pail=group(body,'PopcornTub',[.662,-.338,.933])
 pail.rotation.z=-.179
 const red=mat('#e72b42')
 rod(pail,'Bucket',zero,.303,.225,.454,ivory)
 for(let i=0;i<9;i++){
  mesh(pail,'Stripe',new T.CylinderGeometry(.306,.228,.45,7,1,true,i*tau/9,PI/9),red)
 }
 for(const [y,r] of [[.227,.307],[-.221,.226]])tor(pail,'Rim',[0,y,0],r,.015,ivory).rotation.x=PI/2
 disc(pail,'Seal',[0,0,.268],.119,.019,gold).rotation.x=PI/2-.17
 solid(pail,'Star',star(.087),[0,0,.283],ivory,.016,.006).rotation.x=.17
 const popcorn=group(pail,'Popcorn'),butter=mat('#ffe397'),toast=mat('#ffc557')
 const small=new T.SphereGeometry(1,11,8)
 function kernel(g,n,p,size){
  const puff=group(g,n,p)
  for(const [x,y,z,r,m] of [[0,0,0,.057,toast],[-.039,.021,0,.045,ivory],[.027,.032,.026,.05,butter],[.029,-.005,-.044,.042,ivory],[-.014,.045,-.019,.044,butter]]){
   mesh(puff,'Flake',small,m,[x*size,y*size,z*size]).scale.setScalar(r*size)
  }
  return puff
 }
 for(let i=0;i<29;i++){
  const a=i*2.39996,r=.265*sqrt(i/29)
  kernel(popcorn,'Puff'+i,[r*cos(a),.383-1.83*r*r+.024*sin(i*7),r*sin(a)],.88+.18*sin(i*11)).rotation.y=i
 }
 const flying=kernel(pail,'Airborne',[.071,.411,.015],1.17)
 const gloves=mat('#ffd597')
 hand(pail,'HugL',[-.294,-.014,.139],gloves,-1)
 hand(pail,'HugR',[.295,-.004,.156],gloves,1)
 const t=[0,.113,.242,.344,.475,.65,.806,1.04,1.33,1.56]
 tilt(head,t,[0,-.077,.089,-.083,.11,-.049,.024,0,0,0])
 move(head,t,[zero,[0,-.072,0],[0,.074,0],[0,-.062,0],[0,.09,0],[0,-.023,0],[0,.021,0],zero,zero,zero])
 tilt(pail,t,[0,-.042,.051,-.043,.109,.05,-.009,-.021,.014,0])
 move(pail,t,[zero,[0,-.07,0],[.012,.058,0],[0,-.03,0],[.05,.117,0],[0,-.013,0],[.014,.027,0],[0,.041,0],[0,-.018,0],zero])
 const jump=[0,.413,.56,.732,.862,1.014,1.182,1.264,1.358,1.486,1.56]
 move(flying,jump,[zero,zero,[.139,.454,.062],[.259,.759,.111],[.328,.859,.162],[.278,.77,.125],[.169,.485,.086],[.119,.246,.057],[.014,.002,0],[.007,.091,.017],zero])
 tilt(flying,jump,[0,0,.845,1.93,2.661,3.776,4.86,5.53,6.127,6.222,tau])
 for(let i=0;i<2;i++){
  const spark=twinkle(body,'Pop'+i,[1.054+i*.124,.932-i*.19,.91],.06+i*.012,sunny)
  show(spark,[0,.686,.894,1.094,1.56],[0,0,1,0,0])
 }
}

function neptune(body){
 const head=group(body,'Neptune')
 head.rotation.z=.073
 globe(head,['#142473','#0a37a7','#1c52dc','#316cec','#73acff','#91d9ff'],(x,y,z)=>{
  const lat=y+.046*sin(3*x+5*z+y)+.014*cos(13*x-4*y)
  return .443+.314*y+.054*sin(lat*22)+.043*sin(lat*46)+.063*sin(9*z+5*y)
 })
 for(let i=0;i<4;i++){
  const h=[.64,.745,-.432,-.632][i]
  const a=[-.66,.25,-1.41,1.15][i]
  const pts=Array.from({length:21},(_,j)=>{
   const v=a+j*.066,y=h+.035*sin(5*v+i)+.02*cos(9*v),r=sqrt(1-y*y)
   return [r*sin(v),y,r*cos(v)]
  })
  tube(head,'Wind',pts,.013+.006*(i%2),mat(i<2?'#99d8ff':'#4373e7'))
 }
 const face=group(head,'Face')
 const t=[0,.177,.409,.558,.696,.948,1.16,1.32,1.62,1.92]
 for(const s of sides){
  const look=roundEye(face,'Observer'+s,.31*s,.191,.159,.167,[.048,.048],mat('#2c4199'))
  move(look,t,[zero,[.002,-.029,0],[-.014,-.06,0],[-.026,-.049,0],[-.022,-.029,0],[.005,.003,0],[.007,-.007,0],[0,-.04,0],[0,-.024,0],zero])
  arc(face,'Brow',[[s*.193,.424],[s*.289,.454],[s*.393,.451]],.016,mat('#122869'))
 }
 blush(face,.475,-.079,.084)
 spot(face,'Oh',.079,-.125,.063,.089,.015,ruby,.027)
 spot(face,'Tongue',.079,-.165,.043,.034,.042,pink,.014)
 // 望远镜沿局部 +Y 轴展开，镜身旋转时两只手跟随。
 const scope=group(body,'Telescope',[.312,-.54,.981])
 scope.rotation.set(.306,.034,-1.068,'ZXY')
 const brass=mat('#ffbb48',.285,.39),navy=mat('#22205c',.33,.19),blue=mat('#3053b6')
 rod(scope,'Eyecup',zero,.077,.093,.139,navy)
 rod(scope,'Slide',[0,.183,0],.088,.071,.303,brass)
 rod(scope,'Tube',[0,.523,0],.142,.108,.511,blue)
 rod(scope,'Barrel',[0,.878,0],.24,.175,.473,navy)
 for(const [h,r,d] of [[.044,.097,.036],[.295,.132,.057],[.62,.16,.058],[.671,.184,.04],[1.109,.242,.104]]){
  rod(scope,'Collar',[0,h,0],r,r,d,brass)
  tor(scope,'Rim',[0,h+.5*d,0],r,.009,sunny).rotation.x=PI/2
 }
 rod(scope,'GlassSeat',[0,1.162,0],.202,.197,.013,ink)
 oval(scope,'BlueLens',[0,1.17,0],[.188,.051,.188],mat('#1ebffa',.14,.22))
 oval(scope,'Gleam',[.083,1.213,.037],[.059,.008,.025],white).rotation.y=-.519
 const blueHand=mat('#4e86ff')
 hand(scope,'GripA',[.067,.21,.108],blueHand,-1).rotation.z=.79
 hand(scope,'GripB',[.121,.589,.137],blueHand,1).rotation.z=.82
 const flash=twinkle(scope,'Discovery',[-.194,1.197,.229],.122,glow('#fff4aa'))
 show(flash,[0,.686,.895,1.085,1.264,1.92],[0,0,1,.51,0,0])
 tilt(flash,t,[0,0,0,0,.1,.747,1.548,1.617,1.617,1.617])
 move(scope,t,[zero,[-.062,.064,.079],[.062,.529,.175],[.021,.671,.167],[.042,.677,.143],[.069,.708,.169],[.059,.677,.178],[.046,.539,.132],[-.043,.14,.077],zero])
 spin(scope,t,[zero,[.11,0,.074],[.287,0,.047],[.33,0,-.186],[.336,0,-.23],[.178,0,-.037],[.218,0,-.11],[.22,0,-.165],[.101,0,-.083],zero])
 spin(head,t,[zero,[.041,0,-.014],[.057,.039,-.105],[.061,.066,-.124],[.064,.062,-.124],[-.024,.088,-.069],[.012,.081,-.076],[.025,.032,-.052],[0,-.012,.054],zero])
 spin(body,t,[zero,zero,[0,.045,0],[0,.133,0],[0,.172,0],[0,-.224,.048],[0,-.106,0],[0,.033,0],[0,.052,0],zero])
}
await build('mercury',mercury,'Rush',1.49)
await build('venus',venus,'Wink',1.535)
await build('jupiter',jupiter,'Pop',1.56)
await build('neptune',neptune,'Discover',1.92)


function saturn(player){
 const M=(color,metalness=.03,roughness=.43)=>mat(color,roughness,metalness)
 const plate=(g,n,pts,p,h,b,m,k=.16)=>solid(g,n,pts,p,m,h,b,k)
 const gold=M('#ffb526',.28,.29), light=M('#ffe390',.26,.28),
 velvet=M('#312044',.14,.39), violet=M('#624297',.24,.32),
 plum=M('#1f132e'), ink=M('#321629'), red=M('#ef2638',.16,.28),
 cherry=M('#a81230',.25,.3), ivory=M('#fff3d2'), metal=M('#e6d9e5',.48,.28), hand=M('#ffbd4c')
 const head=group(player,'Head'); head.rotation.z=.158
 const globe=new T.SphereGeometry(1,112,128), colors=[]
 const bands=['#dd783c','#ffa152','#ffc272','#ea8e42','#ffca74','#ffd885','#ffac4c','#ffd37b','#ffd77d','#ffca6b','#ffe59a','#ffba58','#ffe9a2','#fff0b4','#ffc264','#ffe596','#ffce74','#ffedb8','#fff4c4'].map(x=>new T.Color(x))
 for(let i=0;i<globe.attributes.position.count;i++){
  const {x,y,z}=V().fromBufferAttribute(globe.attributes.position,i)
  const t=(y+1)*8.85+.10*sin(6*x+3*z+8*y)+.04*sin(13*y+6*z-2*x)
  const v=Math.min(17.99,Math.max(0,t)),j=Math.floor(v)
  const c=bands[j].clone().lerp(bands[j+1],T.MathUtils.smoothstep(v-j,.21,.78))
  const shade=(a,b,w)=>Math.exp(-((x-a)**2+(y-b)**2)/w)
  c.multiplyScalar(1-.26*shade(.89,.17,.091)-.26*shade(-.89,.17,.091)-(z>0?.23*shade(-.16,-.48,.18):0))
  colors.push(c.r,c.g,c.b)
 }
 globe.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 mesh(head,'Globe',globe,new T.MeshStandardMaterial({vertexColors:true,roughness:.54,name:'HoneyBands'}))
 const rings=group(player,'Rings',[0,-.435,0])
 rings.rotation.set(.392,0,.169,'ZXY')
 function band(a,b,h,m,i){
  const path=[[a,-h*.85],[a+.002,-h],[b-.002,-h],[b,-h*.85],[b,h*.85],[b-.002,h],[a+.002,h],[a,h*.85],[a,-h*.85]].map(q=>new T.Vector2(...q))
  const geometry=new T.LatheGeometry(path,144);geometry.computeVertexNormals();mesh(rings,'Band'+i,geometry,m)
 }
 ;[[1.025,1.079,.009,gold],[1.079,1.10,.012,light],[1.10,1.195,.012,M('#e38e44',.24)],[1.20,1.32,.017,light],[1.32,1.35,.016,gold],[1.35,1.42,.015,M('#ffda86',.23)],[1.453,1.51,.014,gold],[1.51,1.543,.013,light]].forEach((args,i)=>band(...args,i))
 for(const [i,r] of [1.026,1.20,1.416,1.54].entries())tor(rings,'Edge'+i,zero,r,.013,light).rotation.x=PI/2
 const face=group(head,'Face')
 spot(face,'EyeBorder',-.30,.17,.177,.196,.006,ink,.043)
 spot(face,'Sclera',-.30,.161,.16,.17,.022,ivory,.041)
 spot(face,'Iris',-.262,.163,.111,.15,.048,M('#864027'),.036)
 spot(face,'Pupil',-.253,.185,.096,.128,.063,M('#32152a'),.032)
 spot(face,'Gleam',-.295,.252,.042,.043,.089,white,.017)
 spot(face,'Spark',-.206,.132,.018,.018,.086,white,.013)
 arc(face,'Wink',[[.194,.125],[.26,.189],[.35,.21],[.436,.178],[.476,.124]],.031,ink)
 arc(face,'Lash',[[.419,.187],[.455,.196],[.471,.218]],.015,ink)
 arc(face,'BrowL',[[-.483,.462],[-.42,.49],[-.357,.49],[-.284,.454]],.019,ink)
 arc(face,'BrowR',[[.205,.412],[.26,.398],[.408,.505],[.47,.496]],.021,ink)
 blush(face,.54,-.045,.126)
 function smile(n,commands,d,m){
  const path=new T.Shape();path.moveTo(...commands[0]);commands.slice(1).forEach(p=>path.bezierCurveTo(...p));patch(face,n,path,m,d)
 }
 smile('Smile',[[-.162,-.064],[-.132,-.029,.015,-.163,.155,-.047],[.211,.008,.193,-.257,.021,-.261],[-.106,-.268,-.187,-.096,-.162,-.064]],.003,M('#661634'))
 smile('Tongue',[[-.086,-.198],[-.083,-.161,.021,-.132,.117,-.195],[.078,-.26,-.028,-.264,-.086,-.198]],.006,M('#ff6172'))
 smile('Teeth',[[-.112,-.079],[-.046,-.101,.028,-.119,.122,-.079],[.098,-.137,-.08,-.143,-.112,-.079]],.006,ivory)
 const phones=group(head,'Headphones')
 for(const [i,r] of [1.029,1.105,1.158].entries()){
  const pts=Array.from({length:27},(_,j)=>{const a=.33+j*(PI-.66)/26;return [r*cos(a),r*sin(a),.05+.216*cos(a)**6]})
  tube(phones,'Arch'+i,pts,[.065,.058,.02][i],[plum,violet,M('#b68aef')][i])
 }
 for(const side of [-1,1]){
  const cup=group(phones,'Earpiece'+side,[side*.858,.168,.343])
  cup.rotation.set(-.10,side*.95,.01)
  oval(cup,'Cushion',[0,0,.005],[.301,.356,.143],plum)
  disc(cup,'Cup',[0,0,.124],.288,.121,velvet)
  tor(cup,'Trim',[0,0,.18],.26,.034,gold)
  oval(cup,'Enamel',[0,0,.197],[.25,.25,.072],violet)
  plate(cup,'Badge',star(.13,PI/2),[0,0,.260],.012,.009,gold)
  oval(cup,'Hinge',[0,.286,.036],[.114,.084,.106],gold)
 }
 const music=group(player,'Instrument',[-.245,-.565,1.04])
 music.rotation.set(-.07,.19,.382,'ZXY')
 const guitar=group(music,'Guitar'),body=star(.405,.27,.535)
 plate(guitar,'RedStar',body,[0,0,-.068],.1,.024,cherry,.135)
 plate(guitar,'CherryTop',body,[0,0,.029],.022,.019,red,.135)
 plate(guitar,'Pickguard',star(.286,.27,.51),[0,0,.071],.007,.008,ivory,.13)
 const bar=(n,x,y,z,w,h,d,m)=>mesh(guitar,n,new T.BoxGeometry(w,h,d),m,[x,y,z])
 bar('Maple',.753,0,.015,1.12,.137,.083,gold)
 bar('Fingerboard',.752,0,.062,1.15,.115,.029,velvet)
 for(let i=0;i<14;i++)bar('Fret'+i,.22+.035*i+.0029*i*i,0,.081,.009,.114,.007,metal)
 plate(guitar,'Headstock',[[-.105,.061],[.02,.102],[.245,.102],[.27,.013],[.20,-.059],[-.105,-.061]],[1.266,0,-.022],.077,.015,red,.31)
 for(let i=0;i<4;i++){const x=1.302+.057*i;oval(guitar,'Tuner'+i,[x,.122,.012],[.023,.032,.023],gold);disc(guitar,'Post'+i,[x,.046,.071],.018,.016,metal)}
 bar('Bridge',-.128,0,.095,.042,.17,.028,metal)
 for(const x of [.025,.132]){bar('Pickup'+x,x,0,.091,.044,.141,.018,plum);for(let s=0;s<5;s++)disc(guitar,'Pole'+x+'_'+s,[x,s*.024-.048,.104],.006,.006,metal)}
 for(let s=0;s<5;s++)bar('String'+s,.585,s*.021-.042,.115,1.465,.005,.005,ivory)
 for(const [x,y] of [[-.18,-.176],[-.149,-.12],[.096,-.164]]){disc(guitar,'Knob',[x,y,.088],.028,.036,gold);disc(guitar,'Core',[x,y,.109],.017,.009,plum)}
 const fretting=group(music,'ChordHand',[.841,-.076,.034])
 oval(fretting,'Palm',[0,-.022,0],[.151,.143,.121],hand)
 oval(fretting,'Thumb',[.028,.104,-.085],[.073,.078,.075],hand)
 for(let i=0;i<3;i++){const x=.075*(i-1);oval(fretting,'Finger'+i,[x,.012+.019*cos(i-1),.116],[.052,.102,.063],hand).rotation.z=.21}
 const pick=group(music,'StrumHand',[-.301,.241,.143])
 oval(pick,'Glove',[0,0,-.076],[.129,.135,.146],hand)
 oval(pick,'Palm',[.073,-.046,.024],[.146,.124,.108],hand)
 for(let i=0;i<3;i++)oval(pick,'Finger'+i,[.115+.045*i,-.133+.033*i,.046],[.048,.078,.061],hand).rotation.z=.56
 oval(pick,'Thumb',[.158,.016,.088],[.092,.061,.062],hand).rotation.z=-.48
 plate(pick,'Plectrum',[[-.03,.05],[.052,.028],[.026,-.063]],[.221,-.1,.036],.013,.004,violet,.25)
 const times=[0,.115,.208,.335,.465,.69,.94,1.12]
 move(pick,times,[zero,[-.035,.059,0],[.032,.064,.017],[.135,-.265,.024],[.122,-.264,.012],[.046,-.148,.092],[-.01,.015,.022],zero])
 spin(pick,times,[zero,[0,0,.26],[0,0,.17],[0,0,-.52],[0,0,-.66],[0,0,-.28],[0,0,.06],zero])
 spin(head,times,[zero,[-.074,0,.056],[-.094,.02,.062],[.123,.052,-.043],[.161,.044,-.084],[.043,.018,-.014],[-.033,0,.027],zero])
 spin(music,times,[zero,[0,0,-.034],[0,0,-.043],[0,0,.072],[0,0,.088],[0,0,.02],[0,0,-.008],zero])
 spin(player,times,[zero,[0,-.048,.02],[0,-.064,.025],[0,.091,-.038],[0,.116,-.046],[0,.025,0],[0,-.019,.009],zero])
}
await build('saturn',saturn,'Strum',1.12)

