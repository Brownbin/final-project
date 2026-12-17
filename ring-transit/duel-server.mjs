import http from 'node:http';
import {randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {dirname,resolve,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {advance,newRound,roundSnapshot,acceptDuelInput,endRound} from './duel-core.mjs';

const here=await realpath(dirname(fileURLToPath(import.meta.url)));
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode=()=>Array.from({length:6},()=>ALPHABET[randomInt(ALPHABET.length)]).join('');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const assets=new Set(['duel-lobby.html','duel.css','duel-client.mjs','duel-core.mjs','duel-net.mjs','duel-reconcile.mjs','index.html','flight.css','mission-victory.css','flight-scene.mjs','mission.mjs','mission-audio.mjs','mission-victory.mjs','flight-core.mjs','flight-visual.mjs','flight-math.mjs','visual-assets.mjs','rock-shape.mjs','vendor/three.module.min.js','vendor/three.core.min.js','vendor/LICENSE','flight-ranking.mjs','flight-ranking.css']);
const roomSeat=now=>({token:randomBytes(24).toString('hex'),seen:now,ready:false,rateAt:now,requests:0});
function json(res,code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
async function readJson(req){
 let bytes=0;const chunks=[];
 for await(const chunk of req){bytes+=chunk.length;if(bytes>4096)throw Error('request too large');chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')||{};
}
function sameOrigin(req){
 const origin=req.headers.origin;
 if(!origin)return true;
 return origin==='http://'+req.headers.host;
}
function getSeat(room,token){
 if(!room||typeof token!=='string'||!/^[0-9a-f]{48}$/.test(token))return -1;
 const b=Buffer.from(token,'hex');
 return room.seats.findIndex(x=>x&&timingSafeEqual(b,Buffer.from(x.token,'hex')));
}
const WAIT_EXPIRY=45_000, PLAY_EXPIRY=18_000;
export function createDuelHandler({prefix=''}={}){
 const rooms=new Map(), rates=new Map();
 let previous=performance.now(),tickCount=0;
 function joinRate(req,path){
  if(path!=='create'&&path!=='join')return true;
  // Reverse proxy may set an IP only when the immediate peer is loopback.
  const peer=req.socket.remoteAddress||'local';
  const key=(peer==='127.0.0.1'||peer==='::1'||peer==='::ffff:127.0.0.1')?(req.headers['x-real-ip']||peer):peer;
  const now=Date.now(),old=rates.get(key),row=old&&now-old.since<60_000?old:{since:now,count:0};
  row.count++;rates.set(key,row);return row.count<=36;
 }
 function tick(){
  const clock=performance.now(),dt=Math.max(0,Math.min(.06,(clock-previous)/1000));previous=clock;
  for(const [id,r] of rooms){
   if(r.round){
    r.round.clock=clock;
    if(r.round.status!=='ended'){
     const expired=r.seats.map(x=>clock-x.seen>PLAY_EXPIRY);
     if(expired[0]||expired[1])endRound(r.round,expired[0]&&expired[1]?-1:expired[0]?1:0,'disconnect');
     advance(r.round,dt);
     if(r.round.status==='ended')r.keepUntil=clock+120_000;
    }
    if(r.keepUntil && clock>r.keepUntil)rooms.delete(id);
   }else{
    if(!r.seats[0]||clock-r.seats[0].seen>WAIT_EXPIRY){rooms.delete(id);continue;}
    if(r.seats[1]&&clock-r.seats[1].seen>WAIT_EXPIRY){r.seats[1]=null;r.seats[0].ready=false;}
   }
  }
  if(++tickCount%1800===0)for(const [ip,v] of rates)if(Date.now()-v.since>60_000)rates.delete(ip);
 }
 const timer=setInterval(tick,1000/30);timer.unref();
 const snapshot=(r,seat)=>({code:r.code,seat,count:r.seats.filter(Boolean).length,ready:r.seats.map(x=>Boolean(x?.ready)),round:roundSnapshot(r.round)});
 const serve=async(url,res)=>{
  const path=url.pathname==='/'?'duel-lobby.html':url.pathname.slice(1);
  if(!assets.has(path)){res.writeHead(404);return res.end();}
  let full;try{full=await realpath(resolve(here,path));}catch{res.writeHead(404);return res.end();}const sub=relative(here,full);
  if(sub==='..'||sub.startsWith('..'+sep)||isAbsolute(sub)){res.writeHead(404);return res.end();}
  const meta=await stat(full);if(!meta.isFile()){res.writeHead(404);return res.end();}const type=path==='vendor/LICENSE'?'text/plain; charset=utf-8':mime[path.slice(path.lastIndexOf('.'))];
  res.writeHead(200,{'Content-Type':type,'Content-Length':meta.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'});
  createReadStream(full).on('error',()=>res.destroy()).pipe(res);
 };
 const handle=async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(prefix){if(!url.pathname.startsWith(prefix+'/'))return json(res,404,{error:'missing'});url.pathname=url.pathname.slice(prefix.length);}
  try{
   if(req.method==='GET'&&url.pathname==='/api/health')return json(res,200,{ok:true});
   if(!url.pathname.startsWith('/api/duel/')){if(req.method==='GET')return await serve(url,res);return json(res,405,{error:'method'});}
   if(req.method!=='POST'||!sameOrigin(req))return json(res,403,{error:'forbidden'});
   const op=url.pathname.slice('/api/duel/'.length);
   if(!joinRate(req,op))return json(res,429,{error:'rate'});
   let data;try{data=await readJson(req);}catch{return json(res,400,{error:'invalid'});}
   const now=performance.now(),code=typeof data.code==='string'?data.code.trim().toUpperCase():'';
   if(op==='create'){
    if(rooms.size>=128)return json(res,503,{error:'capacity'});
    let key;do{key=makeCode();}while(rooms.has(key));
    const r={code:key,seats:[roomSeat(now),null],round:null};rooms.set(key,r);
    return json(res,201,{...snapshot(r,0),token:r.seats[0].token});
   }
   const r=rooms.get(code);
   if(!r)return json(res,404,{error:'missing'});
   if(op==='join'){
    if(r.round||r.seats[1])return json(res,409,{error:'full'});
    r.seats[1]=roomSeat(now);
    return json(res,200,{...snapshot(r,1),token:r.seats[1].token});
   }
   const i=getSeat(r,data.token);
   if(i<0)return json(res,403,{error:'session'});
   const me=r.seats[i];if(now-me.rateAt>=1000){me.rateAt=now;me.requests=0;}if(++me.requests>48)return json(res,429,{error:'rate'});me.seen=now;
   if(op==='leave'){
    if(r.round){if(r.round.status!=='ended'){endRound(r.round,1-i,'disconnect');r.keepUntil=now+120_000;}}
    else if(i===0){rooms.delete(code);}else{r.seats[1]=null;r.seats[0].ready=false;}
    return json(res,200,{ok:true});
   }
   if(op==='ready'&&r.seats[1]&&!r.round){
    me.ready=data.ready===true;
    if(r.seats[0].ready&&r.seats[1].ready)r.round=newRound(now);
   }
   if(op==='input'&&r.round?.status==='active'){
    acceptDuelInput(r.round.ships[i],data.input,now,data.seq);
   }
   if(op!=='input'&&op!=='ready'&&op!=='state')return json(res,404,{error:'missing'});
   return json(res,200,snapshot(r,i));
  }catch(err){if(!res.headersSent)json(res,500,{error:'server'});else res.destroy();}
 };
 handle.dispose=()=>clearInterval(timer);
 return handle;
}
export function createDuelServer(){
 const handle=createDuelHandler(),server=http.createServer({maxHeaderSize:12288},handle);
 server.requestTimeout=10_000;server.headersTimeout=7500;server.maxHeadersCount=48;
 server.on('close',handle.dispose);
 return server;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const port=Number(process.env.PORT||8771),host=process.env.HOST||'127.0.0.1';
 const server=createDuelServer();server.listen(port,host,()=>console.log('Ring Transit · http://'+host+':'+server.address().port));
}
