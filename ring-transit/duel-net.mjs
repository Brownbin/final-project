const minmax=(x,min,max)=>Math.min(max,Math.max(min,x));
const FRAME_HISTORY=120;
export class MatchNetStats {
 constructor(){this.reset();}
 reset(){this.rtt=null;this.jitter=0;this.echo=-1;this.frames=[];}
 recordEcho(stamp,now){
  if(!Number.isFinite(stamp)||stamp<=this.echo)return false;
  if(!this.recordRtt(now-stamp))return false;
  this.echo=stamp;return true;
 }
 recordRtt(ms){
  if(!Number.isFinite(ms)||ms<0||ms>4000)return false;
  if(this.rtt===null)this.rtt=ms;
  else{
   this.jitter=.86*this.jitter+.14*Math.abs(ms-this.rtt);
   this.rtt=.84*this.rtt+.16*ms;
  }
  return true;
 }
 recordFrame(ms){
  if(!Number.isFinite(ms)||ms<=0||ms>1000)return;
  this.frames.push(ms);if(this.frames.length>FRAME_HISTORY)this.frames.shift();
 }
 frameSummary(){
  const n=this.frames.length;if(!n)return {fps:null,p95:null};
  const samples=[...this.frames].sort((a,b)=>a-b);
  return {fps:Math.round(1000*n/this.frames.reduce((a,b)=>a+b,0)),p95:Math.round(samples[Math.ceil(n*.95)-1])};
 }
}
export class RemoteFlightBuffer {
 constructor(){this.clear();}
 clear(){this.frames=[];this.period=50;this.jitter=0;this.cursor=null;this.lastRender=null;}
 get delay(){return minmax(this.period*1.75+this.jitter*3+14,95,300);}
 push(serverMs,arrival,ship){
  if(!Number.isFinite(serverMs)||!Number.isFinite(arrival)||!ship)return false;
  const last=this.frames.at(-1);
  if(last&&serverMs<=last.serverMs)return false;
  if(last){
   const simulated=serverMs-last.serverMs;
   const arrived=arrival-last.arrival;
   this.period=.90*this.period+.10*minmax(simulated,20,120);
   this.jitter=.83*this.jitter+.17*Math.min(100,Math.abs(arrived-simulated));
  }
  this.frames.push({serverMs,arrival,ship});
  if(this.frames.length>26)this.frames.shift();
  return true;
 }
 sample(now){
  const latest=this.frames.at(-1);
  if(!latest)return null;
  const goal=latest.serverMs+Math.max(now-latest.arrival,0)-this.delay;
  if(this.cursor===null)this.cursor=goal;
  else{
   const dt=Math.max(0,now-this.lastRender);
   // Slew the playback rate, not the clock. A late packet must not stop the
   // ship for a frame, and a burst must not make it jump to the newest pose.
   const offset=goal-(this.cursor+dt);
   const speed=minmax(1+offset/550,.88,1.12);
   const target=dt>400||offset>500?Math.max(this.cursor,goal):this.cursor+dt*speed;
   this.cursor=Math.min(target,latest.serverMs+100);
  }
  this.lastRender=now;
  while(this.frames.length>2&&this.frames[1].serverMs<=this.cursor)this.frames.shift();
  const a=this.frames[0],b=this.frames[1];
  if(b&&this.cursor<b.serverMs){
   return {ship:a.ship,next:b.ship,blend:minmax((this.cursor-a.serverMs)/(b.serverMs-a.serverMs),0,1),ahead:0};
  }
  const end=b||a;
  return {ship:end.ship,next:null,blend:0,ahead:minmax((this.cursor-end.serverMs)/1000,0,.10)};
 }
}
