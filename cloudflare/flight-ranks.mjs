import {MIN_RUN_MS,MAX_RUN_MS,validVictory,serverElapsed} from './flight-rank-policy.mjs';
const PREFIX='/api/ring-transit/';
const HASH=/^[a-f0-9]{48}$/;
const TOKEN=/^Bearer ([a-f0-9]{64})$/;
const encode=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',encode.encode(s)));}
const nonce=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
const errors={
 login:'登录 Stellafolk 后开始的飞行才能上榜。',missing:'该航程已被替换或过期，请重新开始。',
 early:'这次飞行时间短于完整航程的最短用时，未计入排行。',invalid:'未检测到完整的单机关卡通关记录。',
 paused:'航行还未恢复，不能完成计时。',rapid:'操作过快，请稍等再开始。',
 body:'请求格式有误',origin:'请求来源不允许',db:'排行榜数据库尚未配置',unavailable:'排行榜暂时不可用'
};
const j=(status,value)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const err=(status,key)=>j(status,{error:errors[key]||key});
const routeOps=new Set(['start','pause','resume','abandon','finish']);
export const flightRankPath=path=>path.startsWith(PREFIX);
async function readSmall(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('json');
 if(Number(request.headers.get('content-length'))>1100)throw Error('size');
 const r=request.body?.getReader(),decoder=new TextDecoder();if(!r)return {};
 let bytes=0,src='';
 try{
  for(;;){
   const {value,done}=await r.read();if(done)break;
   bytes+=value.byteLength;if(bytes>1100){await r.cancel();throw Error('size');}
   src+=decoder.decode(value,{stream:true});
  }
  const parsed=JSON.parse(src+decoder.decode());
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('object');
  return parsed;
 } finally {r.releaseLock();}
}
export async function handleFlightRanks(request,env){
 const url=new URL(request.url),op=url.pathname.slice(PREFIX.length),db=env.DB;
 if(!flightRankPath(url.pathname))return err(404,'页面不存在');
 if(!db)return err(503,'db');
 const st=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
 const first=(sql,...args)=>st(sql,...args).first();
 const run=(sql,...args)=>st(sql,...args).run();
 try{
  if(request.method==='GET'&&op==='leaderboard'){
   const {results}=await st('SELECT u.username AS username,b.elapsed_ms AS elapsedMs FROM ring_solo_best b JOIN users u ON u.id=b.user_id WHERE u.banned=0 AND u.role<>? ORDER BY b.elapsed_ms,b.achieved_at,b.user_id LIMIT 10','guest').all();
   return j(200,{entries:results.map((row,i)=>({rank:i+1,...row}))});
  }
  if(request.method!=='POST'||!routeOps.has(op))return err(404,'页面不存在');
  if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return err(403,'origin');
  const token=TOKEN.exec(request.headers.get('authorization')||'')?.[1];
  if(!token)return err(401,'login');
  const now=Date.now();
  const user=await first('SELECT u.id,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.banned=0',await digest(token),now);
  if(!user||user.role==='guest')return err(401,'login');
  let data;try{data=await readSmall(request);}catch{return err(400,'body');}
  if(op==='start'){
   const raw=nonce(), sum=await digest(raw);
   const res=await run('INSERT INTO ring_solo_attempts(user_id,nonce_hash,started_at,active_since,accumulated_ms,finished_at,elapsed_ms) VALUES(?,?,?,?,0,NULL,NULL) ON CONFLICT(user_id) DO UPDATE SET nonce_hash=excluded.nonce_hash,started_at=excluded.started_at,active_since=excluded.active_since,accumulated_ms=0,finished_at=NULL,elapsed_ms=NULL WHERE ring_solo_attempts.started_at<=?',user.id,sum,now,now,now-550);
   return res.meta.changes?j(201,{nonce:raw}):err(429,'rapid');
  }
  if(typeof data.nonce!=='string'||!HASH.test(data.nonce))return err(409,'missing');
  const sum=await digest(data.nonce);
  const attempt=await first('SELECT * FROM ring_solo_attempts WHERE user_id=? AND nonce_hash=?',user.id,sum);
  if(!attempt||now-attempt.started_at>MAX_RUN_MS)return err(409,'missing');
  async function completed(row,updated=false){
   const best=await first('SELECT elapsed_ms FROM ring_solo_best WHERE user_id=?',user.id);
   return j(200,{elapsedMs:row.elapsed_ms,bestMs:best?.elapsed_ms??row.elapsed_ms,updated});
  }
  if(attempt.finished_at!==null){return op==='finish'?completed(attempt):err(409,'missing');}
  if(op==='abandon'){
   await run('DELETE FROM ring_solo_attempts WHERE user_id=? AND nonce_hash=? AND finished_at IS NULL',user.id,sum);
   return j(200,{ok:true});
  }
  const elapsed=serverElapsed(attempt,now);
  if(op==='pause'||op==='resume'){
   if((op==='pause')!==(attempt.active_since!==null))return j(200,{ok:true});
   const changed=await run('UPDATE ring_solo_attempts SET active_since=?,accumulated_ms=? WHERE user_id=? AND nonce_hash=? AND finished_at IS NULL AND active_since IS ? AND accumulated_ms=?',op==='pause'?null:now,elapsed,user.id,sum,attempt.active_since,attempt.accumulated_ms);
   return changed.meta.changes?j(200,{ok:true}):err(409,'missing');
  }
  if(attempt.active_since===null)return err(409,'paused');
  if(elapsed<MIN_RUN_MS)return err(422,'early');
  if(!validVictory(data,elapsed))return err(422,'invalid');
  // Both guarded statements run in one D1 batch/transaction. The SELECT
  // only writes the best entry from this exact finished account and attempt.
  const [closed,recorded]=await db.batch([
   st('UPDATE ring_solo_attempts SET finished_at=?,elapsed_ms=?,active_since=NULL WHERE user_id=? AND nonce_hash=? AND finished_at IS NULL AND active_since IS ? AND accumulated_ms=?',now,elapsed,user.id,sum,attempt.active_since,attempt.accumulated_ms),
   st('INSERT INTO ring_solo_best(user_id,elapsed_ms,achieved_at) SELECT user_id,elapsed_ms,finished_at FROM ring_solo_attempts WHERE user_id=? AND nonce_hash=? AND finished_at=? AND elapsed_ms=? ON CONFLICT(user_id) DO UPDATE SET elapsed_ms=excluded.elapsed_ms,achieved_at=excluded.achieved_at WHERE excluded.elapsed_ms<ring_solo_best.elapsed_ms',user.id,sum,now,elapsed)
  ]);
  if(closed.meta.changes)return completed({elapsed_ms:elapsed},Boolean(recorded.meta.changes));
  const saved=await first('SELECT elapsed_ms FROM ring_solo_attempts WHERE user_id=? AND nonce_hash=? AND finished_at IS NOT NULL',user.id,sum);
  return saved?completed(saved):err(409,'missing');
 }catch(error){
  // Runtime diagnostics never print request bodies or token-bearing headers.
  console.error('Ring leaderboard operation failed',op,error?.name||'Error');
  return err(500,'unavailable');
 }
}
