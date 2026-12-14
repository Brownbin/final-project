// 在正交投影下核对四周留白，避免横向冲刺、抬镜、弹出的爆米花被裁切。
export function fitZoom(model,camera,zoom){
 model.updateWorldMatrix(true,true)
 let halfW=0,halfH=0
 model.traverseVisible(o=>{
  if(!o.isMesh)return
  const m=o.matrixWorld.elements,p=o.geometry.attributes.position
  const oy=m[13]-camera.position.y
  const ox=m[12]-camera.position.x
  const points=p.array
  for(let i=0;i<points.length;i+=3){
   const x=points[i],y=points[i+1],z=points[i+2]
   halfW=Math.max(halfW,Math.abs(m[0]*x+m[4]*y+m[8]*z+ox))
   halfH=Math.max(halfH,Math.abs(m[1]*x+m[5]*y+m[9]*z+oy))
  }
 })
 return Math.min(zoom,.947*camera.top/halfH,.947*camera.right/halfW)
}
