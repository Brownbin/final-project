import { DurableObject } from 'cloudflare:workers';
import { newRound, advance, roundSnapshot, acceptDuelInput, endRound } from '../ring-transit/duel-core.mjs';

const ops=new Set(['create','join','state','ready','input','leave']);
const ROOM=/^[A-HJ-NP-Z2-9]{6}$/;
const SECRET=/^[a-f0-9]{48}$/;
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EXPIRY=8*60_000, WAIT=45_000, LIVE=18_000, RESULT=120_000, SAVE=1800;
const j=(status,value)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
const rawBytes=n=>crypto.getRandomValues(new Uint8Array(n));
const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
const roomCode=()=>Array.from(rawBytes(6),n=>ALPHABET[n&31]).join('');
const token=()=>hex(rawBytes(24));
const seat=now=>({token:token(),seen:now,ready:false,rateAt:now,requests:0});
const jsonRequest=(scope,op,data)=>new Request('https://'+scope+'.internal/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
const sameOrigin=(r,url)=>!r.headers.get('Origin')||r.headers.get('Origin')===url.origin;
async function smallJson(r){
 if(!r.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw Error('json');
 if(Number(r.headers.get('Content-Length'))>4096)throw Error('size');
 if(!r.body)return {};
 const reader=r.body.getReader(),decoder=new TextDecoder();let n=0,text='';
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   n+=value.byteLength;if(n>4096){await reader.cancel();throw Error('size');}
   text+=decoder.decode(value,{stream:true});
  }
  const d=JSON.parse(text+decoder.decode());
  if(typeof d!=='object'||!d||Array.isArray(d))throw Error('type');
  return d;
 }finally{reader.releaseLock();}
}
async function ipKey(r){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(r.headers.get('CF-Connecting-IP')||'local'));
 return hex(new Uint8Array(hash,0,12));
}
function secretEqual(a,b){
 if(!SECRET.test(a||'')||!SECRET.test(b||''))return false;
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}

export class DuelRegistry extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.state=ctx.storage;
  ctx.blockConcurrencyWhile(async()=>{
   const data=await this.state.get('registry');
   this.rooms=new Map(data?.rooms||[]);this.rates=new Map(data?.rates||[]);
  });
 }
 async fetch(req){
  const p=new URL(req.url).pathname.slice(1),{ip,code}=await req.json(), now=Date.now();
  for(const [k,v] of this.rooms)if(now>=v)this.rooms.delete(k);
  for(const [k,v] of this.rates)if(now-v.at>=60_000)this.rates.delete(k);
  const save=()=>this.state.put('registry',{rooms:[...this.rooms],rates:[...this.rates]});
  if(p==='release'){
   this.rooms.delete(code);await save();return j(200,{ok:true});
  }
  if(!this.rates.has(ip)&&this.rates.size>=8192)return j(429,{error:'rate'});
  const limit=this.rates.get(ip)||{at:now,n:0};
  if(limit.n>=36)return j(429,{error:'rate'});
  limit.n++;this.rates.set(ip,limit);
  if(p==='join'){
   await save();
   return this.rooms.has(code)?j(200,{ok:true}):j(404,{error:'missing'});
  }
  if(p!=='create')return j(404,{error:'missing'});
  if(this.rooms.size>=128){await save();return j(503,{error:'capacity'});}
  let id;do{id=roomCode();}while(this.rooms.has(id));
  const expires=now+EXPIRY;this.rooms.set(id,expires);
  await save();return j(201,{code:id,expires});
 }
}

function serializeRound(s){
 if(!s)return null;
 return {...s,ships:s.ships.map(a=>({...a,p:a.p.toArray(),q:a.q.toArray(),v:a.v.toArray()}))};
}
function restoreRound(raw){
 if(!raw)return null;
 const r=newRound(raw.clock||Date.now());
 for(const [k,v] of Object.entries(raw))if(k!=='ships')r[k]=v;
 raw.ships.forEach((a,i)=>{
  const s=r.ships[i];
  s.p.fromArray(a.p);s.v.fromArray(a.v);s.q.fromArray(a.q);
  for(const [k,v] of Object.entries(a))if(k!=='p'&&k!=='q'&&k!=='v')s[k]=v;
 });
 return r;
}
export class DuelRoom extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.state=ctx.storage;this.savedAt=0;this.streams=new Map();this.streamTimer=null;
  ctx.blockConcurrencyWhile(async()=>{
   const saved=await this.state.get('room');
   this.room=saved?{...saved,round:restoreRound(saved.round)}:null;
   this.savedAt=saved?.tickAt||0;
  });
 }
 data(index){
  const r=this.room;
  return {code:r.code,seat:index,count:r.seats.filter(Boolean).length,ready:r.seats.map(x=>Boolean(x?.ready)),round:roundSnapshot(r.round)};
 }
 save(now){
  this.savedAt=now;return this.state.put('room',{...this.room,round:serializeRound(this.room.round)});
 }
 async clear(){
  this.room=null;for(const ws of this.streams.keys())ws.close(1001,'Room closed');this.streams.clear();clearInterval(this.streamTimer);this.streamTimer=null;await this.state.delete('room');await this.state.deleteAlarm();
 }
 async alarm(){await this.clear();}
 step(now){
  const r=this.room,s=r?.round;
  if(!s||s.status==='ended')return false;
  const inactive=r.seats.map(x=>now-x.seen>LIVE);
  if(inactive.some(Boolean)){
   endRound(s,inactive.every(Boolean)?-1:inactive[0]?1:0,'disconnect');r.keepUntil=now+RESULT;r.tickAt=now;return true;
  }
  let dt=Math.min(1.2,Math.max(0,(now-r.tickAt)/1000));r.tickAt=now;
  let time=now-dt*1000;
  while(dt>0.0001&&s.status!=='ended'){
   const slice=Math.min(1/30,dt);dt-=slice;time+=slice*1000;s.clock=time;advance(s,slice);
  }
  if(s.status==='ended'){r.keepUntil=now+RESULT;return true;}
  return false;
 }
 startStream(){
  if(this.streamTimer)return;
  this.streamTimer=setInterval(()=>{
   const now=Date.now(), room=this.room;
   if(!room||!this.streams.size){clearInterval(this.streamTimer);this.streamTimer=null;return;}
   const changed=this.step(now);
   for(const [ws, peer] of this.streams){
    if(peer.seat<0)continue;
    if(room.seats[peer.seat]?.token!==peer.token){this.streams.delete(ws);ws.close(1008,'Session expired');continue;}
    try{ws.send(JSON.stringify({...this.data(peer.seat),echo:peer.echo}));}
    catch{this.streams.delete(ws);try{ws.close(1011,'Disconnected');}catch{}}
   }
   if(changed||now-this.savedAt>=SAVE)this.save(now).catch(()=>{});
  },50);
 }
 upgrade(){
  if(!this.room?.round||Date.now()>=this.room.expires)return j(404,{error:'missing'});
  if(this.streams.size>=6)return j(503,{error:'capacity'});
  const [client,ws]=Object.values(new WebSocketPair());
  ws.accept();
  const peer={seat:-1,token:null,echo:null,n:0,at:0};
  this.streams.set(ws,peer);
  const drop=()=>{clearTimeout(deadline);this.streams.delete(ws);};
  const deny=()=>{drop();try{ws.close(1008,'Invalid session');}catch{}};
  const deadline=setTimeout(()=>{if(peer.seat<0)deny();},3000);
  ws.addEventListener('close',drop);
  ws.addEventListener('error',drop);
  ws.addEventListener('message',({data})=>{
   if(typeof data!=='string'||data.length>512){deny();return;}
   let msg;try{msg=JSON.parse(data);}catch{deny();return;}
   if(!msg||typeof msg!=='object'){deny();return;}
   const r=this.room,now=Date.now();
   if(!r?.round||now>=r.expires){deny();return;}
   if(peer.seat<0){
    const i=r.seats.findIndex(s=>s&&secretEqual(s.token,msg.token));
    if(i<0){deny();return;}
    clearTimeout(deadline);peer.seat=i;peer.token=r.seats[i].token;
    for(const [other,p] of this.streams)if(other!==ws&&p.seat===i){this.streams.delete(other);other.close(4001,'Session moved');}
    this.startStream();
   }
   if(now-peer.at>=1000){peer.at=now;peer.n=0;}
   if(++peer.n>45){deny();return;}
   this.step(now);
   if(r.seats[peer.seat]?.token!==peer.token){deny();return;}
   r.seats[peer.seat].seen=now;
   if(Number.isFinite(msg.t))peer.echo=msg.t;
   if(msg.input&&r.round.status==='active'){
    acceptDuelInput(r.round.ships[peer.seat],msg.input,now,msg.seq);
   }
  });
  return new Response(null,{status:101,webSocket:client});
 }
 async fetch(request){
  const op=new URL(request.url).pathname.slice(1);
  if(op==='stream'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket')return this.upgrade();
  const data=await request.json(),now=Date.now();
  let r=this.room;
  if(op==='create'){
   if(r&&now<r.expires)return j(409,{error:'full'});
   if(!ROOM.test(data.code)||!Number.isFinite(data.expires)||data.expires<=now)return j(400,{error:'invalid'});
   this.room={code:data.code,expires:data.expires,seats:[seat(now),null],round:null,tickAt:now,keepUntil:0};
   await Promise.all([this.state.setAlarm(data.expires),this.save(now)]);
   return j(201,{...this.data(0),token:this.room.seats[0].token});
  }
  if(!r||now>=r.expires||r.keepUntil&&now>=r.keepUntil||(!r.round&&now-r.seats[0].seen>WAIT)){
   if(r)await this.clear();
   return j(404,{error:'missing'});
  }
  let changed=false;
  if(!r.round&&r.seats[1]&&now-r.seats[1].seen>WAIT){r.seats[1]=null;r.seats[0].ready=false;changed=true;}
  if(op==='join'){
   if(r.round||r.seats[1])return j(409,{error:'full'});
   r.seats[1]=seat(now);const result={...this.data(1),token:r.seats[1].token};
   await this.save(now);return j(200,result);
  }
  if(typeof data.token!=='string'||!SECRET.test(data.token))return j(403,{error:'session'});
  const i=r.seats.findIndex(a=>a&&secretEqual(a.token,data.token));
  if(i<0)return j(403,{error:'session'});
  const a=r.seats[i];
  if(now-a.rateAt>=1000){a.requests=0;a.rateAt=now;}
  if(++a.requests>48)return j(429,{error:'rate'});
  changed=this.step(now)||changed;
  a.seen=now;
  if(op==='leave'){
   if(r.round){if(r.round.status!=='ended'){endRound(r.round,1-i,'disconnect');r.keepUntil=now+RESULT;}}
   else if(i===0){await this.clear();return j(200,{ok:true,released:true});}
   else{r.seats[1]=null;r.seats[0].ready=false;}
   await this.save(now);return j(200,{ok:true});
  }
  if(op==='ready'&&r.seats[1]&&!r.round){
   a.ready=data.ready===true;changed=true;
   if(r.seats[0].ready&&r.seats[1].ready){r.round=newRound(now);r.tickAt=now;}
  }
  if(op==='input'&&r.round?.status==='active'){
   acceptDuelInput(r.round.ships[i],data.input,now,data.seq);
  }
  const result=this.data(i);
  if(changed||now-this.savedAt>=SAVE)await this.save(now);
  return j(200,result);
 }
}


export const flightDuelPath=path=>path.startsWith('/ring-transit/api/');
export async function handleFlightDuel(req,env,ctx){
 const u=new URL(req.url),path=u.pathname;
 if(path==='/ring-transit/api/health')
  return req.method==='GET'?j(env.DUEL_ROOMS&&env.DUEL_REGISTRY?200:503,{ok:Boolean(env.DUEL_ROOMS&&env.DUEL_REGISTRY)}):j(405,{error:'method'});
 const prefix='/ring-transit/api/duel/';
 const op=path.startsWith(prefix)?path.slice(prefix.length):'';
 if(op==='stream'){
  if(req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||req.headers.get('Origin')!==u.origin)return j(403,{error:'forbidden'});
  const code=u.searchParams.get('code');
  if(!ROOM.test(code||'')||!env.DUEL_ROOMS)return j(404,{error:'missing'});
  return env.DUEL_ROOMS.getByName(code).fetch(new Request('https://room.internal/stream',{headers:{Upgrade:'websocket'}}));
 }
 if(!ops.has(op))return j(404,{error:'missing'});
 if(req.method!=='POST'||!sameOrigin(req,u))return j(403,{error:'forbidden'});
 if(!env.DUEL_REGISTRY||!env.DUEL_ROOMS)return j(503,{error:'server'});
 let data;try{data=await smallJson(req);}catch{return j(400,{error:'invalid'});}
 const code=typeof data.code==='string'?data.code.trim().toUpperCase():'';
 if(op!=='create'&&!ROOM.test(code))return j(404,{error:'missing'});
 try{
  if(op==='create'||op==='join'){
   const reg=env.DUEL_REGISTRY.getByName('registry-v1');
   const w=await reg.fetch(jsonRequest('registry',op,{ip:await ipKey(req),code}));
   if(!w.ok)return w;
   if(op==='create'){
    const {code:id,expires}=await w.json();
    return env.DUEL_ROOMS.getByName(id).fetch(jsonRequest('room','create',{code:id,expires}));
   }
  }
  const result=await env.DUEL_ROOMS.getByName(code).fetch(jsonRequest('room',op,data));
  if(op==='leave'&&result.ok){
   const body=await result.json();
   if(body.released)ctx.waitUntil(env.DUEL_REGISTRY.getByName('registry-v1').fetch(jsonRequest('registry','release',{code})));
   return j(200,{ok:true});
  }
  return result;
 }catch{return j(500,{error:'server'});}
}
