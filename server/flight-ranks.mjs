import {createHash,randomBytes} from 'node:crypto';

import {MIN_RUN_MS,MAX_RUN_MS,validVictory,serverElapsed} from '../cloudflare/flight-rank-policy.mjs';
export {MIN_RUN_MS,MAX_RUN_MS};
const NONCE=/^[a-f0-9]{48}$/;
const hash=s=>createHash('sha256').update(s).digest('hex');
const RESPONSES={
 login:'登录 Stellafolk 后开始的飞行才能上榜。',
 notFound:'该航程已被替换或过期，请重新开始。',
 tooShort:'这次飞行时间短于完整航程的最短用时，未计入排行。',
 invalid:'未检测到完整的单机关卡通关记录。',
 paused:'航行还未恢复，不能完成计时。',
 rapid:'操作过快，请稍等再开始。'
};
function reply(status,key,extra={}){return {status,body:key?{error:RESPONSES[key]||key,...extra}:extra};}
export function createFlightRanks(db,{clock=Date.now}={}){
 db.exec(`
  CREATE TABLE IF NOT EXISTS ring_solo_best (
   user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
   elapsed_ms INTEGER NOT NULL CHECK(elapsed_ms >= 65000),
   achieved_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ring_solo_rank ON ring_solo_best(elapsed_ms,achieved_at,user_id);
  CREATE TABLE IF NOT EXISTS ring_solo_attempts (
   user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
   nonce_hash TEXT NOT NULL,
   started_at INTEGER NOT NULL,
   active_since INTEGER,
   accumulated_ms INTEGER NOT NULL DEFAULT 0,
   finished_at INTEGER,
   elapsed_ms INTEGER
  );
 `);
 const getAttempt=db.prepare('SELECT * FROM ring_solo_attempts WHERE user_id=?');
 const begin=db.prepare(`
  INSERT INTO ring_solo_attempts(user_id,nonce_hash,started_at,active_since,accumulated_ms,finished_at,elapsed_ms)
  VALUES(?,?,?,?,0,NULL,NULL)
  ON CONFLICT(user_id) DO UPDATE SET nonce_hash=excluded.nonce_hash,started_at=excluded.started_at,active_since=excluded.active_since,accumulated_ms=0,finished_at=NULL,elapsed_ms=NULL
 `);
 const toggle=db.prepare('UPDATE ring_solo_attempts SET active_since=?, accumulated_ms=? WHERE user_id=? AND nonce_hash=? AND finished_at IS NULL');
 const finish=db.prepare('UPDATE ring_solo_attempts SET finished_at=?,elapsed_ms=?,active_since=NULL WHERE user_id=? AND nonce_hash=? AND finished_at IS NULL');
 const abandon=db.prepare('DELETE FROM ring_solo_attempts WHERE user_id=? AND nonce_hash=? AND finished_at IS NULL');
 const getBest=db.prepare('SELECT elapsed_ms FROM ring_solo_best WHERE user_id=?');
 const putBest=db.prepare(`
  INSERT INTO ring_solo_best(user_id, elapsed_ms, achieved_at) VALUES(?,?,?)
  ON CONFLICT(user_id) DO UPDATE SET elapsed_ms=excluded.elapsed_ms, achieved_at=excluded.achieved_at
  WHERE excluded.elapsed_ms < ring_solo_best.elapsed_ms
 `);
 const top=db.prepare(`
  SELECT u.username AS username,b.elapsed_ms AS elapsedMs
  FROM ring_solo_best b JOIN users u ON u.id=b.user_id
  WHERE u.banned=0 AND u.role<>'guest' ORDER BY b.elapsed_ms,b.achieved_at,b.user_id LIMIT 10
 `);
 function process(method,op,user,body={}){
  if(method==='GET'&&op==='leaderboard')return reply(200,null,{entries:top.all().map((row,i)=>({rank:i+1,...row}))});
  if(method!=='POST'||!['start','pause','resume','finish','abandon'].includes(op))return reply(404,'页面不存在');
  if(!user||user.role==='guest')return reply(401,'login');
  const now=clock(), attempt=getAttempt.get(user.id);
  if(op==='start'){
   if(attempt&&now-attempt.started_at<550)return reply(429,'rapid');
   const nonce=randomBytes(24).toString('hex');
   begin.run(user.id,hash(nonce),now,now);return reply(201,null,{nonce});
  }
  if(typeof body.nonce!=='string'||!NONCE.test(body.nonce)||!attempt||hash(body.nonce)!==attempt.nonce_hash||now-attempt.started_at>MAX_RUN_MS)
   return reply(409,'notFound');
  if(attempt.finished_at!==null){
   if(op==='finish')return reply(200,null,{elapsedMs:attempt.elapsed_ms,bestMs:getBest.get(user.id)?.elapsed_ms??attempt.elapsed_ms,updated:false});
   return reply(409,'notFound');
  }
  if(op==='abandon'){abandon.run(user.id,attempt.nonce_hash);return reply(200,null,{ok:true});}
  const elapsed=serverElapsed(attempt,now);
  if(op==='pause'){
   if(attempt.active_since!==null)toggle.run(null,elapsed,user.id,attempt.nonce_hash);
   return reply(200,null,{ok:true});
  }
  if(op==='resume'){
   if(attempt.active_since===null)toggle.run(now,elapsed,user.id,attempt.nonce_hash);
   return reply(200,null,{ok:true});
  }
  if(attempt.active_since===null)return reply(409,'paused');
  if(elapsed<MIN_RUN_MS)return reply(422,'tooShort');
  if(!validVictory(body,elapsed))
   return reply(422,'invalid');
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!finish.run(now,elapsed,user.id,attempt.nonce_hash).changes){db.exec('ROLLBACK');return reply(409,'notFound');}
   const updated=Boolean(putBest.run(user.id,elapsed,now).changes);
   const bestMs=getBest.get(user.id).elapsed_ms;
   db.exec('COMMIT');
   return reply(200,null,{elapsedMs:elapsed,bestMs,updated});
  }catch(error){db.exec('ROLLBACK');throw error;}
 }
 return {process};
}
