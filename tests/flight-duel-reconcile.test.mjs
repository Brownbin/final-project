import test from 'node:test';
import assert from 'node:assert/strict';
import {DuelInputHistory} from '../ring-transit/duel-reconcile.mjs';
import {acceptDuelInput,advance,newRound,roundSnapshot,predictFlight} from '../ring-transit/duel-core.mjs';
import {Vector3,Quaternion} from '../ring-transit/vendor/three.module.min.js';
const control=(yaw=0,thrust=false)=>({yaw,pitch:0,thrust,fire:false});
test('numbered input is acknowledged only after simulation, stale and duplicates do not refresh it',()=>{
 const r=newRound(1000);r.status='active';
 const a=r.ships[0];
 assert.ok(acceptDuelInput(a,control(1),1000,11));
 assert.equal(roundSnapshot(r).ships[0].inputAck,0);
 assert.equal(acceptDuelInput(a,control(-1),1010,10),false);
 assert.equal(acceptDuelInput(a,control(-1),1020,11),false);
 assert.equal(a.lastInput,1000);
 r.clock=1025;advance(r,.025,[]);
 assert.equal(roundSnapshot(r).ships[0].inputAck,11);
 assert.equal(roundSnapshot(r).ships[0].inputAge,25);
 assert.ok(a.q.y<0);
 assert.ok(acceptDuelInput(r.ships[1],control(1),1020)); // old peer
 r.clock=1050;advance(r,.025,[]);
 assert.equal(roundSnapshot(r).ships[0].inputAge,50);
});
test('replay excludes time already accounted for and includes a quick unsent reversal',()=>{
 const h=new DuelInputHistory(0);
 const seq=h.mark(control(1),100);
 h.change(control(-1),180);h.mark(control(-1),200);
 h.change(control(0),245);
 const totals={1:0,'-1':0,0:0};
 const t=h.replay(seq,50,280,(dt,x)=>totals[x.yaw]+=dt*1000);
 assert.deepEqual(t,{from:150,replayedMs:130});
 assert.ok(Math.abs(totals[1]-30)<1e-8);
 assert.ok(Math.abs(totals[-1]-65)<1e-8);
 assert.ok(Math.abs(totals[0]-35)<1e-8);
 assert.equal(h.replay(seq,50,944,()=>{throw Error('stale replay should be rejected')}),null);
});
test('delayed and bunched server snapshots preserve locally reversed heading',()=>{
 const h=new DuelInputHistory(0),r=newRound(0);r.status='active';
 const q0=new Quaternion(),p0=new Vector3();
 const expected={p:p0.clone(),q:q0.clone(),v:p0.clone(),hp:100,cd:0,impactCd:0,hit:0};
 const pending=[],returns=[];let accepted=0,frames=0,skipped=0,maxError=0;
 for(let t=10;t<=6000;t+=10){
  const ctrl=control(Math.floor(t/310)%2===0?1:-1);
  h.change(ctrl,t);
  // Capture frequent changes, 20 Hz heartbeat, 80 ms each way.
  if(t===10||t%50===0||t%310===0)pending.push({at:t+80,input:ctrl,seq:h.mark(ctrl,t)});
  while(pending.length&&pending[0].at<=t){const p=pending.shift();acceptDuelInput(r.ships[0],p.input,p.at,p.seq);}
  r.clock=t;advance(r,.01,[]);predictFlight(expected,.01,ctrl,[]);
  if(t%50===0)returns.push({arrives:t+90+(t%400<150?270:0),snapshot:roundSnapshot(r)});
  for(let i=returns.length-1;i>=0;i--){
   if(returns[i].arrives>t)continue;
   const {snapshot}=returns.splice(i,1)[0];
   if(snapshot.simMs<=accepted){skipped++;continue;}accepted=snapshot.simMs;
   const s=snapshot.ships[0],out={p:p0.clone().fromArray(s.p),q:q0.clone().fromArray(s.q),v:p0.clone().fromArray(s.v),hp:100,cd:0,impactCd:0,hit:0};
   const result=h.replay(s.inputAck,s.inputAge,t,(dt,input)=>predictFlight(out,dt,input,[]));
   if(!result||t<600)continue;
   maxError=Math.max(maxError,out.q.angleTo(expected.q));frames++;
  }
 }
 assert.ok(frames>65&&skipped>10);
 assert.ok(maxError<.19,'maximum angular prediction error: '+maxError);
});
test('live flight preserves a tap between frames and agrees with acknowledgement replay',()=>{
 const h=new DuelInputHistory(0),seq=h.mark(control(),100);
 h.change(control(1,true),122);
 h.change(control(),128);
 const live=newRound().ships[0],reference=newRound().ships[0];
 for(const [a,b] of [[100,117],[117,133],[133,150]]){
  h.integrate(a,b,(dt,key)=>predictFlight(live,dt,key));
 }
 h.replay(seq,0,150,(dt,key)=>predictFlight(reference,dt,key));
 assert.ok(Math.abs(live.q.y+Math.sin(1.40*.006/2))<1e-8);
 assert.ok(live.p.z<930);
 assert.ok(reference.q.angleTo(live.q)<1e-7);
 assert.ok(reference.p.distanceTo(live.p)<.001);
});
