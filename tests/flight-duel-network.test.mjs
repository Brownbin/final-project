import test from 'node:test';
import assert from 'node:assert/strict';
import {MatchNetStats,RemoteFlightBuffer} from '../ring-transit/duel-net.mjs';
const ship=x=>({p:[x,0,0],q:[0,0,0,1],v:[100,0,0]});
test('batched server echoes are not counted as several RTT probes',()=>{
 const n=new MatchNetStats();
 assert.equal(n.recordEcho(100,150),true);
 assert.equal(n.recordEcho(100,200),false);
 assert.equal(n.recordEcho(90,300),false);
 assert.equal(n.rtt,50);
 assert.equal(n.recordEcho(250,320),true);
 assert.ok(n.rtt>50&&n.rtt<70);
 for(let i=0;i<100;i++)n.recordFrame(16.67);
 for(let i=0;i<8;i++)n.recordFrame(80);
 assert.equal(n.frameSummary().p95,80);
 assert.ok(n.frameSummary().fps>40&&n.frameSummary().fps<60);
});
test('packet bunching and stale snapshots never rewind remote game time',()=>{
 const buf=new RemoteFlightBuffer();const samples=[];
 const seq=[[0,30],[50,98],[100,176],[200,250],[150,255],[250,313],[300,430],[350,431],[400,432],[450,496]];
 let i=0;
 for(let now=35;now<800;now+=13){
  while(i<seq.length&&seq[i][1]<=now){
   const [server,arrival]=seq[i++],accepted=buf.push(server,arrival,ship(server/10));
   if(server===150)assert.equal(accepted,false);
  }
  const r=buf.sample(now);
  const x=r.next?r.ship.p[0]+(r.next.p[0]-r.ship.p[0])*r.blend:r.ship.p[0]+100*r.ahead;
  samples.push(x);
 }
 assert.ok(samples.every((v,i)=>!i||v>=samples[i-1]-1e-6),samples.join(','));
 assert.ok(samples.at(-1)>40);
 assert.ok(buf.delay>95);
 assert.ok(samples.at(-1)<=55);
});
test('a stopped stream freezes beyond the bounded extrapolation window',()=>{
 const b=new RemoteFlightBuffer();
 b.push(0,0,ship(0));b.push(50,50,ship(5));b.sample(60);
 for(let t=75;t<900;t+=15)b.sample(t);
 assert.ok(b.sample(1000).ahead<=.1);
 const a=b.sample(1100),z=b.sample(1800);
 assert.deepEqual(a,z);
});
