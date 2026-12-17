// Original procedural mission score. All instruments and effects use local Web Audio;
// no media fetches, recorded samples, gameplay timers, or changes to the flight simulation.
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const hz=n=>440*2**((n-69)/12);
const CUES={
 survey:{
  bpm:66, chords:[[38,53,57,60],[34,50,53,57],[31,50,55,58],[33,52,55,60]],
  tune:[[2,69],[6,72],[10,74],[15,69],[21,77],[25,72],[29,67]], bass:[0,8], pulse:[]
 },
 intercept:{
  bpm:104,chords:[[38,53,57,60],[41,53,57,64],[36,52,55,62],[33,52,55,60]],
  tune:[[2,69],[3,72],[6,74],[9,69],[13,77],[18,76],[19,72],[23,74],[27,69],[30,72]],
  bass:[0,3,6,8,11,14],pulse:[0,7,8,13]
 },
 carrier:{
  bpm:82,chords:[[31,43,46,50],[32,44,47,50],[29,41,44,48],[31,43,45,50]],
  tune:[[0,62],[4,65],[8,67],[12,62],[17,70],[22,65],[26,67],[30,61]],
  bass:[0,2,6,8,10,14],pulse:[0,5,8,12,15]
 },
 pursuit:{
  bpm:124,chords:[[38,53,57,60],[43,55,58,62],[41,53,57,64],[36,52,55,62]],
  tune:[[0,69],[2,72],[3,74],[6,77],[9,69],[11,74],[13,77],[14,79],[18,77],[19,76],[21,72],[24,74],[27,69],[29,72],[31,74]],
  bass:[0,2,4,6,8,10,12,14],pulse:[0,3,6,8,11,14]
 },
 arrival:{bpm:72,chords:[[38,50,57,62],[43,55,59,62],[41,53,57,64],[38,50,57,66]],
  tune:[[0,69],[3,72],[6,74],[11,78],[16,81],[20,76],[24,74]], bass:[0],pulse:[]}
};
export function missionAudioMode(flight,victory=false){
 if(victory)return 'arrival';
 const p=flight?.carrier?.phase;
 if(p==='open')return 'coast';
 if(p==='breaking'||p==='pursuit')return 'pursuit';
 if(p==='emerging'||p==='combat')return 'carrier';
 if(p==='dormant'&&(flight.enemies??[]).some(e=>e?.alive && (e.alert===true || (e.p&&flight.p&&
  (e.p.x-flight.p.x)**2+(e.p.y-flight.p.y)**2+(e.p.z-flight.p.z)**2<550**2))))return 'intercept';
 return 'survey';
}

export function createMissionAudio(ctx,bus){
 const score=ctx.createGain(), effects=ctx.createGain();
 score.gain.value=0;effects.gain.value=0;
 score.connect(bus);effects.connect(bus);
 // A pair of no-feedback reflections keeps the bells from sounding like UI beeps.
 const echo=ctx.createDelay(.50), returnGain=ctx.createGain(), echoTone=ctx.createBiquadFilter();
 echo.delayTime.value=.216;returnGain.gain.value=.18;
 echoTone.type='lowpass';echoTone.frequency.value=1180;
 echo.connect(echoTone).connect(returnGain).connect(score);
 const echo2=ctx.createDelay(.50), return2=ctx.createGain();
 echo2.delayTime.value=.351;return2.gain.value=.11;echo2.connect(return2).connect(score);
 let mode='survey',ch=null,next=0,step=0,lastChange=-100,lastSkim=-100,skimHigh=false,lastHit=-100,flight=null;
 let audible=false,enabledLast=false,effectLast=false,all=new Set();
 function soft(param,value,t,hold=.10){param.cancelScheduledValues(t);param.setTargetAtTime(value,t,hold);}
 function channel(t,initial=0){
  const g=ctx.createGain();g.gain.setValueAtTime(initial,t);g.connect(score);
  return {g,count:0,retired:false};
 }
 function finish(v){if(!all.delete(v))return;for(const node of v.nodes)node.disconnect();if(v.lane&&!--v.lane.count&&v.lane.retired)v.lane.g.disconnect();}
 function note({t,f,to=f,dur,peak,attack=.025,type='sine',pan=0,cut=0,lane=ch,reflection=0}){
  if(peak<.00015)return;
  const o=ctx.createOscillator(), e=ctx.createGain();o.type=type;
  o.frequency.setValueAtTime(f,t);
  if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t+dur*.84);
  const attackEnd=t+Math.min(attack,dur*.51);
  e.gain.setValueAtTime(.00007,t);e.gain.linearRampToValueAtTime(peak,attackEnd);
  e.gain.exponentialRampToValueAtTime(.00007,t+dur);
  const nodes=[o,e];let out=o;
  if(cut){const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=cut;filter.Q.value=.36;out.connect(filter);out=filter;nodes.push(filter);}
  out.connect(e);out=e;
  if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);out.connect(p);out=p;nodes.push(p);}
  out.connect(lane?lane.g:effects);
  if(reflection){const g=ctx.createGain();g.gain.value=reflection;out.connect(g);g.connect(echo);g.connect(echo2);nodes.push(g);}
  const v={o,nodes,lane,t};if(lane)lane.count++;
  all.add(v);o.onended=()=>finish(v);o.start(t);o.stop(t+dur+.025);
 }
 function playStep(c,i,t){
  const beat=60/c.bpm, motif=i%32, chord=c.chords[(i>>3)%4];
  const quiet=mode==='survey'||mode==='arrival';
  if(i%8===0){
   // Open-fifth and color tones, with opposite slow attacks rather than a raw square chord.
   for(let j=1;j<4;j++){
    const f=hz(chord[j]),pan=[0,-.55,.46,.08][j];
    note({t:t+j*.037,f,dur:beat*4.75,attack:beat*.95,peak:quiet?.027:.021,pan,reflection:.14});
    note({t:t+j*.037+.073,f:f*(j===2?.998:1.003),type:'triangle',cut:490,dur:beat*3.8,attack:beat*1.45,peak:.010,pan:-pan*.65});
   }
  }
  if(c.bass.includes(i%16)){
   const f=hz(chord[0]-(mode==='carrier'&&i%8===0?12:0));
   note({t,f,dur:beat*(quiet?3.9:1.30),attack:quiet?.24:.033,peak:quiet?.048:.063,type:'triangle',cut:310});
  }
  const inst=c.tune.find(p=>p[0]===motif);
  if(inst){
   const f=hz(inst[1]),pan=Math.sin(motif*1.69)*.52;
   note({t,f,dur:beat*(quiet?3.65:1.82),attack:quiet?.066:.018,peak:quiet?.041:.038,pan,reflection:.42});
   note({t:t+.011,f:f*2.001,dur:beat*.77,attack:.008,peak:quiet?.008:.010,pan:-pan*.38,reflection:.31});
  }
  if(c.pulse.includes(i%16)){
   const strike=i%8===0;
   note({t,f:strike?103:141,to:strike?38:64,dur:beat*(strike?.72:.32),peak:strike?.058:.022});
   if(mode==='pursuit'||mode==='intercept')note({t:t+.01,f:hz(chord[1]+(i%3===0?12:0)),type:'triangle',cut:960,dur:beat*.37,peak:.021,pan:i%2===0?-.25:.25});
  }
 }
 function retire(lane,t){
  if(!lane)return;
  lane.retired=true;soft(lane.g.gain,0,t,.22);
  for(const v of all)if(v.lane===lane&&v.t>t)v.o.stop(Math.max(t+.006,v.t));
  if(!lane.count)lane.g.disconnect();
 }
 function stop(t){audible=false;retire(ch,t);ch=null;next=t;step=0;}
 function reset(){
  const t=ctx.currentTime;stop(t);
  for(const v of all){v.o.stop(t+.01);finish(v);}
  flight=null;lastChange=lastSkim=lastHit=-100;skimHigh=false;enabledLast=effectLast=false;mode='survey';
  soft(score.gain,0,t,.025);soft(effects.gain,0,t,.021);
 }
 function change(track,t,first){
  retire(ch,t);ch=channel(t);soft(ch.g.gain,track==='arrival'?.86:1,t,first?.26:.31);
  mode=track;step=0;next=t+(first?.045:.070);lastChange=t;
 }
 function flyby(strength,pan,t){
  const f=clamp(strength,.1,1),side=clamp(pan,-.8,.8);
  note({t,f:138+f*200,to:49,dur:.39,attack:.045,peak:.13*f,type:'triangle',cut:300,lane:null,pan:side});
  note({t:t+.04,f:474+f*225,to:92,dur:.32,attack:.032,peak:.043*f,type:'sawtooth',cut:630,lane:null,pan:side*.77});
  note({t:t+.086,f:584,to:152,dur:.23,attack:.037,peak:.034*f,type:'triangle',cut:890,lane:null,pan:-side*.4});
 }
 function hit({kind='armor',strength=1,pan=0}={}){
  if(!effectLast||ctx.state!=='running')return;
  const t=ctx.currentTime;
  if(t-lastHit<.070)return;lastHit=t;
  const f=clamp(strength,.07,1), hard=kind==='armor'||kind==='fighter';
  if(hard){
   for(const [from,to,dur,peak,skew,delay] of [[1511,1230,.20,.050,-.14,0],[2270,2123,.087,.028,.21,.006],[901,725,.25,.024,.34,.009]]){
    note({t:t+delay,f:from,to,dur,peak:peak*f,pan:pan+skew,lane:null,reflection:0,attack:.002});
   }
  }else{
   note({t,f:462,to:226,dur:.14,peak:.067*f,lane:null,type:'triangle',pan,attack:.003});
   note({t:t+.014,f:1160,to:829,dur:.12,peak:.027*f,lane:null,pan:-pan*.45,attack:.004});
  }
 }
 function update({flight:sim,active=false,enabled=true,victory=false}={}){
  if(!sim)return;
  const t=ctx.currentTime;
  if(sim!==flight){reset();flight=sim;}
  const plays=Boolean(enabled&&(active||victory)&&ctx.state==='running'),cues=Boolean(plays&&active);
  if(plays!==enabledLast){soft(score.gain,plays?.56:0,t,plays?.25:.038);enabledLast=plays;}
  if(cues!==effectLast){soft(effects.gain,cues?.81:0,t,cues?.09:.024);effectLast=cues;}
  if(!plays){if(audible)stop(t);return;}
  const track=missionAudioMode(sim,victory);
  if(!audible||track!==mode&&(t-lastChange>.5||track==='arrival'||track==='carrier')){
   change(track,t,!audible);audible=true;
  }
  if(mode!=='coast'){
   const c=CUES[mode],period=30/c.bpm;
   if(next<t-.25)next=t+.028;
   while(next<t+.125&&(mode!=='arrival'||step<32)){
    playStep(c,step,next);step++;next+=period;
   }
  }
  if(cues){
   const skim=sim.skim||0,elapsed=sim.elapsed||0,speed=sim.speed||0;
   if(!skimHigh&&skim>.29&&speed>16&&elapsed-lastSkim>1.12){
    lastSkim=elapsed;
    flyby(clamp(.45+skim*.43+(speed-16)*.008,0,1),(sim.skimSide||0)*.75,t);
   }
   if(skim>.29)skimHigh=true;else if(skim<.14)skimHigh=false;
  }
 }
 return {update,hit,reset,mode:()=>mode};
}
