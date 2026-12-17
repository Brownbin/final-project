import * as T from './vendor/three.module.min.js';
import {artGeometry} from './visual-assets.mjs';

// The renderer and the collision solver share one origin, orientation and scale.
// Support planes enclose the field mesh, including its tips. This also sweeps
// fast-moving meteors instead of testing the ship only at the end of the step.
const bounds=new Map(),basis=new T.Euler(),rotation=new T.Quaternion();
const point=new T.Vector3(),delta=new T.Vector3(),local=new T.Vector3();
export const fieldName=b=>b.meteor?'meteor':b.ice?'ice':'rock';
export function rockPose(b,out){
 const t=b.fieldTime||0;
 return out.set(b.seed*.63+t*.094+(b.spinAngle||0),b.seed*.71+t*.055,b.seed*.42+t*.032);
}
export function fieldShape(key){
 if(bounds.has(key))return bounds.get(key);
 const geometry=artGeometry(T,key,'full','field').clone();
 geometry.clearGroups();const {center,radius}=geometry.boundingSphere.clone();
 geometry.translate(-center.x,-center.y,-center.z);
 geometry.scale(1/radius,1/radius,1/radius);
 const pos=geometry.attributes.position,planes=[];
 function support(n){
  let w=-Infinity;
  for(let i=0;i<pos.count;i++)w=Math.max(w,local.fromBufferAttribute(pos,i).dot(n));
  planes.push({n,w:w*1.1});
 }
 for(const face of [new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)]){
  support(face);support(face.clone().negate());
 }
 for(let i=0;i<90;i++){
  const n=new T.Vector3().setFromSphericalCoords(1,Math.acos((i+.5)/90),2.39996323*i);
  support(n);support(n.clone().negate());
 }
 const data={planes,geometry};bounds.set(key,data);return data;
}

// Input vectors are rock-relative and expressed in world axes. The caller
// provides the broad phase. A positive radius expands each plane for a probe.
export function sweepField(b,start,travel,pad,normal){
 const planes=fieldShape(fieldName(b)).planes;
 rotation.setFromEuler(rockPose(b,basis)).invert();
 point.copy(start).applyQuaternion(rotation);
 delta.copy(travel).applyQuaternion(rotation);
 let enter=0,leave=1,closest=-Infinity,face=null;
 for(const {n,w} of planes){
  const gap=n.dot(point)-w*b.r-pad, speed=n.dot(delta);
  if(gap>0){
   if(speed>=0)return Infinity;
   const t=-gap/speed;
   if(t>enter){enter=t;face=n;}
  }else{
   if(speed>0)leave=Math.min(leave,-gap/speed);
   if(!enter&&gap>closest){closest=gap;face=n;}
  }
  if(enter>leave)return Infinity;
 }
 if(normal)normal.copy(face).applyQuaternion(rotation.invert());
 return enter;
}
