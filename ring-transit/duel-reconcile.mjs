const NEUTRAL=Object.freeze({yaw:0,pitch:0,thrust:false,fire:false});
const STEP=1/60, MAX_REPLAY=700, KEEP=2400;
const samePoseInput=(a,b)=>a.yaw===b.yaw&&a.pitch===b.pitch&&a.thrust===b.thrust;
const copyControls=x=>({yaw:x?.yaw||0,pitch:x?.pitch||0,thrust:!!x?.thrust,fire:false});

export class DuelInputHistory{
 constructor(seed=Math.floor((globalThis.performance?.timeOrigin??Date.now())*1024)){
  this.nextSeq=seed;this.clear();
 }
 clear(){this.sent=[];this.changes=[];this.latest=NEUTRAL;}
 change(input,at){
  const next=copyControls(input);
  if(!samePoseInput(next,this.latest)){this.changes.push({at,input:next});this.latest=next;}
  this.trim(at);
 }
 mark(input,at){
  this.change(input,at);
  const seq=++this.nextSeq;this.sent.push({seq,at});this.trim(at);return seq;
 }
 trim(now){
  while(this.sent.length>1&&(this.sent.length>128||this.sent[0].at<now-KEEP))this.sent.shift();
  while(this.changes.length>1&&(this.changes.length>128||this.changes[1].at<now-KEEP))this.changes.shift();
 }
 // The state already contains inputAge milliseconds under the acknowledged
 // input. Replay the tail only, including local changes not on the wire yet.
 replay(ack,age,now,integrate){
  const entry=this.sent.find(x=>x.seq===ack);
  if(!entry||!Number.isFinite(age)||age<0)return null;
  const from=Math.min(now,entry.at+age);
  if(now-from>MAX_REPLAY)return null;
  this.integrate(from,now,integrate);
  return {from,replayedMs:now-from};
 }
 // Both the live camera and replay use the same time slices. A press and
 // release entirely between two animation frames still has a duration.
 integrate(from,now,integrate){
  let cursor=from, input=NEUTRAL;
  const run=(to)=>{
   let d=Math.max(0,to-cursor)/1000;
   while(d>1e-7){const h=Math.min(d,STEP);integrate(h,input);d-=h;}
   cursor=to;
  };
  for(const c of this.changes){
   if(c.at<=from){input=c.input;continue;}
   if(c.at>now)break;
   run(c.at);input=c.input;
  }
  run(now);
 }
}
