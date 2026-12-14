import {fitZoom} from './fit.js'
import * as T from './vendor/three.module.min.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
const assets=window.planetAssets||{}
const el=id=>document.getElementById(id)
const canvas=el('view'),stage=el('stage'),reset=el('reset'),still=el('still')
import {roles} from './roles.js'
import {software} from './software.js'
const url=(id,ext)=>assets[id+'.'+ext]||'models/'+id+'.'+ext
let seed=81
const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
for(let i=0;i<310;i++){
 const dot=document.createElement('b')
 const x=rand()*100,y=rand()*100
 const big=i<26 && y>12 && y<72 && Math.abs(x-50)>22
 const size=big?7+rand()*9:rand()*2.2+.5
 if(big)dot.className='big'
 dot.style.cssText='left:'+x+'%;top:'+y+'%;width:'+size+'px;height:'+size+'px;color:'+(i%4?'#aacfff':'#ffdc9c')+';opacity:'+(big?.95:.19+rand()*.69)
 if(y<12 || (y>65 && Math.abs(x-50)<36))dot.style.opacity*=.34
 el('sky').append(dot)
}
const camera=new T.OrthographicCamera(-2,2,2,-2,.1,50)
const scene=new T.Scene(),pivot=new T.Group(),ray=new T.Raycaster()
camera.position.set(0,.055,8)
scene.add(pivot,new T.HemisphereLight(0xfff8ff,0xd9c4ff,1.5))
function light(color,power,x,y,z){
 const lamp=new T.DirectionalLight(color,power)
 lamp.position.set(x,y,z)
 scene.add(lamp)
}
light(0xffefdf,1.91,-4,6,4)
light(0xffd7a6,2.45,-4,3,-3)
light(0xaaa6ff,3.28,3,2,-4)
light(0xdeeaff,.82,4,1,3)
let renderer,id,model,mixer,action,drag,yaw=0,pitch=0,before,serial=0
const loader=new GLTFLoader(),cache=new Map()
const tabs=[...document.querySelectorAll('nav button')]
for(const button of tabs)button.querySelector('img').src=url(button.dataset.id,'png')
function fit(){
 const w=stage.clientWidth,h=stage.clientHeight
 if(!renderer||!id||!w||!h)return
 const ratio=w/h
 const ext=Math.max(roles[id][3],roles[id][4]/ratio)
 camera.top=ext;camera.bottom=-ext;camera.right=ext*ratio;camera.left=-camera.right
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(2,Math.max(1.5,window.devicePixelRatio)))
 renderer.setSize(w,h,false)
}
function draw(time){
 const dt=before===undefined?0:Math.min((time-before)/1000,.1)
 before=time
 mixer.update(dt)
 pivot.rotation.set(pitch,yaw,0)
 const side=Math.abs(Math.sin(yaw)), vertical=Math.abs(Math.sin(pitch))
 camera.zoom=fitZoom(model,camera,1/(1+.39*vertical+.084*side))
 camera.updateProjectionMatrix()
 renderer.render(scene,camera)
}
function status(message){
 el('status').textContent=message
 el('status').hidden=!message
 el('help').hidden=!!message
 still.hidden=!message
 reset.disabled=canvas.hidden=!!message
}
function fallback(){
 renderer?.setAnimationLoop(null)
 status('3D 暂不可用 · 静态预览')
}
function front(){drag=null;yaw=pitch=0}
async function select(key){
 if(!Object.hasOwn(roles,key))key='saturn'
 const ticket=++serial
 id=key
 renderer?.setAnimationLoop(null)
 mixer?.stopAllAction()
 pivot.clear();model=null;action=null;front()
 const [name,title,verb]=roles[key]
 el('name').textContent=name;el('title').textContent=title;el('act').textContent=verb
 el('tag').textContent=key.toUpperCase()
 still.src=url(key,'png');still.alt=name+' · '+title
 for(const button of tabs)button.setAttribute('aria-pressed',button.dataset.id===key)
 status('正在加载 3D 模型…')
 try{
  if(!renderer){
   const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
   renderer=context?new T.WebGLRenderer({canvas,context,antialias:true,alpha:true}):software(canvas)
  }
  if(!cache.has(key)){
   const source=url(key,'glb')
   const ready=assets[key+'.glb']?loader.parseAsync(Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer,''):loader.loadAsync(source)
   cache.set(key,ready)
  }
  const gltf=await cache.get(key)
  if(ticket!==serial)return
  model=gltf.scene;pivot.add(model)
  mixer=new T.AnimationMixer(model)
  mixer.clipAction(gltf.animations[0]).play()
  action=mixer.clipAction(gltf.animations[1]).setLoop(T.LoopOnce,1)
  fit();before=undefined;draw(0);before=undefined;status('')
  renderer.setAnimationLoop(draw)
 }catch(error){
  cache.delete(key)
  if(ticket===serial)fallback()
  console.warn(error)
 }
}
function perform(){if(action&&!action.isRunning())action.reset().play()}
function hit(e){
 if(!model)return false
 const r=canvas.getBoundingClientRect()
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
 return ray.intersectObject(model,true).length>0
}
canvas.addEventListener('pointerdown',e=>{
 if(drag||!e.isPrimary||e.button!==0)return
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false,inside:hit(e)}
 if(e.isTrusted)canvas.setPointerCapture(e.pointerId)
})
function rotate(e){
 if(drag?.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)>6)drag.moved=true
 if(!drag.moved)return
 const scale=4.6/Math.min(canvas.clientWidth,canvas.clientHeight)
 yaw=drag.yaw+dx*scale
 pitch=T.MathUtils.clamp(drag.pitch+dy*scale,-1.05,1.05)
}
canvas.addEventListener('pointermove',rotate)
canvas.addEventListener('pointerup',e=>{
 if(drag?.id!==e.pointerId)return
 rotate(e)
 if(!drag.moved&&drag.inside&&hit(e))perform()
 drag=null
})
for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
 if(drag?.id===e.pointerId)drag=null
})
canvas.addEventListener('keydown',e=>{
 if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)perform()}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 if(e.key==='ArrowRight')yaw+=.16
 if(e.key==='ArrowLeft')yaw-=.16
 if(e.key==='ArrowUp')pitch=Math.max(-1.05,pitch-.12)
 if(e.key==='ArrowDown')pitch=Math.min(1.05,pitch+.12)
})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();++serial;fallback()})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
el('play').onclick=perform
reset.onclick=front
new ResizeObserver(fit).observe(stage)
for(const tab of tabs)tab.onclick=()=>{if(id!==tab.dataset.id)location.hash=tab.dataset.id}
window.addEventListener('hashchange',()=>select(location.hash.slice(1)))
select(location.hash.slice(1))
