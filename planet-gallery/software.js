// 简单的正交三角形光栅器。直接绘制 GLB 网格，和 WebGL 版本共用动画与相机。
import {Matrix3} from './vendor/three.module.min.js'
const lut=Float32Array.from({length:4097},(_,i)=>{
 const x=i/4096;return 255*(x<.0031308?x*12.92:1.055*x**(1/2.4)-.055)
})
const srgb=x=>lut[Math.min(4096,Math.max(0,x*4096|0))]
export class Raster{
 constructor(){
  this.nm=new Matrix3()
  this.work=new Float32Array(6*20000)
  this.pass=[]
 }
 size(w,h,pixels){
  this.w=w;this.h=h;this.out=pixels
  this.depth=new Float32Array(w*h)
 }
 render(scene,camera){
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  this.scale=this.h*.5*camera.zoom/camera.top
  this.cy=this.h*.5+camera.position.y*this.scale
  this.cx=this.w*.5
  this.out.fill(0)
  this.depth.fill(-10)
  this.pass.length=0
  scene.traverseVisible(o=>{
   if(!o.isMesh)return
   if(o.material.transparent)this.pass.push(o)
   else this.paint(o)
  })
  for(const o of this.pass)this.paint(o)
 }
 paint(o){
  const geo=o.geometry,m=o.material,a=o.matrixWorld.elements, n=this.nm.getNormalMatrix(o.matrixWorld).elements
  const attrs=geo.attributes,p=attrs.position.array,norm=attrs.normal.array,colors=attrs.color?.array
  if(this.work.length<p.length*2)this.work=new Float32Array(2*p.length)
  const v=this.work,s=this.scale,base=m.color,shine=.13+.28*(m.metalness||0),lit=!m.isMeshBasicMaterial
  for(let i=0,k=0;i<p.length;i+=3,k+=6){
   let x=p[i],y=p[i+1],z=p[i+2]
   v[k]=this.cx+s*(a[0]*x+a[4]*y+a[8]*z+a[12])
   v[k+1]=this.cy-s*(a[1]*x+a[5]*y+a[9]*z+a[13])
   v[k+2]=a[2]*x+a[6]*y+a[10]*z+a[14]
   x=norm[i];y=norm[i+1];z=norm[i+2]
   let u=n[0]*x+n[3]*y+n[6]*z,b=n[1]*x+n[4]*y+n[7]*z,c=n[2]*x+n[5]*y+n[8]*z
   const len=1/Math.sqrt(u*u+b*b+c*c+1e-12)
   u*=len;b*=len;c*=len
   let r=colors?colors[i]:base.r,g=colors?colors[i+1]:base.g,bl=colors?colors[i+2]:base.b
   if(lit){
    const key=Math.max(0,-u*.485+b*.728+c*.485)
    const fill=Math.max(0,u*.743+b*.185+c*.557)
    const hot=Math.max(0,-u*.284+b*.42+c*.862)
    const spec=hot**42*shine
    const rim=Math.max(0,.06+.73*u+.41*b-.61*c)**2
    const edge=Math.max(0,-.7*u+.66*b-.38*c)**2
    const l=.338+.126*b+.605*key+.218*fill
    r=r*(l+.075*key+.53*edge)+spec+rim*.25+edge*.34
    g=g*(l+.045*b+.27*edge)+spec+rim*.22+edge*.24
    bl=bl*(l+.108-.047*key+.172*rim)+spec+rim*.52+edge*.135
   }
   v[k+3]=srgb(r);v[k+4]=srgb(g);v[k+5]=srgb(bl)
  }
  const idx=geo.index?.array,count=idx?idx.length:p.length/3
  const pixels=this.out,depth=this.depth,width=this.w,height=this.h,opacity=m.opacity
  for(let i=0;i<count;i+=3){
   const A=(idx?idx[i]:i)*6,B=(idx?idx[i+1]:i+1)*6,C=(idx?idx[i+2]:i+2)*6
   const x=v[A],y=v[A+1],xb=v[B],yb=v[B+1],xc=v[C],yc=v[C+1]
   const bx=xb-x,by=yb-y,cx=xc-x,cy=yc-y,det=bx*cy-cx*by
   if(det>=-.00001)continue
   const x0=Math.max(0,Math.ceil(Math.min(x,xb,xc))),x1=Math.min(width-1,Math.floor(Math.max(x,xb,xc)))
   const y0=Math.max(0,Math.ceil(Math.min(y,yb,yc))),y1=Math.min(height-1,Math.floor(Math.max(y,yb,yc)))
   if(x0>x1||y0>y1)continue
   const dx=cy/det,dy=-cx/det,ex=-by/det,ey=bx/det
   for(let j=y0;j<=y1;j++){
    let u=dx*(x0-x)+dy*(j-y),w=ex*(x0-x)+ey*(j-y),k=width*j+x0
    for(let q=x0;q<=x1;q++,k++,u+=dx,w+=ex){
     const t=1-u-w
     if(u<-.000001||w<-.000001||t<-.000001)continue
     const z=t*v[A+2]+u*v[B+2]+w*v[C+2]
     if(z<=depth[k])continue
     depth[k]=z
     const off=k*4
     const red=t*v[A+3]+u*v[B+3]+w*v[C+3]
     const green=t*v[A+4]+u*v[B+4]+w*v[C+4]
     const blue=t*v[A+5]+u*v[B+5]+w*v[C+5]
     if(opacity>=1){
      pixels[off]=red;pixels[off+1]=green;pixels[off+2]=blue
     }else{
      pixels[off]=pixels[off]*(1-opacity)+red*opacity
      pixels[off+1]=pixels[off+1]*(1-opacity)+green*opacity
      pixels[off+2]=pixels[off+2]*(1-opacity)+blue*opacity
     }
     pixels[off+3]=255
    }
   }
  }
 }
}
export function software(canvas){
 const ctx=canvas.getContext('2d'),ras=new Raster()
 let image,frame=0
 return {
  setPixelRatio(){},
  setSize(w,h){
   const k=Math.min(1.45,780/Math.max(w,h))
   canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)
   image=ctx.createImageData(canvas.width,canvas.height)
   ras.size(canvas.width,canvas.height,image.data)
  },
  setAnimationLoop(callback){
   cancelAnimationFrame(frame)
   if(!callback)return
   let last=-100
   const tick=t=>{
    if(t-last>=32){callback(t);last=t}
    frame=requestAnimationFrame(tick)
   }
   frame=requestAnimationFrame(tick)
  },
  render(scene,camera){ras.render(scene,camera);ctx.putImageData(image,0,0)}
 }
}
