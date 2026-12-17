import { randomBytes } from 'node:crypto';
import { dailyPlan } from '../daily-challenge-core.js';

const scoreMeta=(status,body)=>({status,body});
const isRanked=user=>Boolean(user&&user.role!=='guest');
const ATTEMPT_TTL=10*60*1000;

export function createDailyChallenge(db,now=()=>Date.now()){
  db.exec("CREATE TABLE IF NOT EXISTS daily_challenge_scores(day TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id), score INTEGER NOT NULL, achieved_at INTEGER NOT NULL, PRIMARY KEY(day,user_id)); CREATE INDEX IF NOT EXISTS idx_daily_challenge_order ON daily_challenge_scores(day,score DESC,achieved_at,user_id);");
  const upsert=db.prepare("INSERT INTO daily_challenge_scores(day,user_id,score,achieved_at) VALUES(?,?,?,?) ON CONFLICT(day,user_id) DO UPDATE SET score=excluded.score,achieved_at=excluded.achieved_at WHERE excluded.score>daily_challenge_scores.score");
  const boardRows="SELECT s.user_id AS userId,u.username,s.score,ROW_NUMBER() OVER(ORDER BY s.score DESC,s.achieved_at,s.user_id) AS rank FROM daily_challenge_scores s JOIN users u ON u.id=s.user_id AND u.banned=0 AND u.role<>'guest' WHERE s.day=?";
  const top=db.prepare('SELECT * FROM ('+boardRows+') ORDER BY rank LIMIT 10');
  const own=db.prepare('SELECT * FROM ('+boardRows+') WHERE userId=?');
  const attempts=new Map();
  function board(plan,user){
    const ranked=isRanked(user);
    return {plan,ranked,entries:top.all(plan.date),self:ranked?own.get(plan.date,user.id)||null:null};
  }
  function prune(time){for(const [key,attempt] of attempts)if(time>=attempt.expiresAt)attempts.delete(key);}
  return {
    process(method,operation,user,input={}){
      const time=now(),plan=dailyPlan(time);
      if(method==='GET'&&operation==='')return scoreMeta(200,board(plan,user));
      if(method!=='POST'||!['start','score'].includes(operation))return scoreMeta(404,{error:'每日挑战页面不存在。'});
      if(!isRanked(user))return scoreMeta(401,{error:'游客可以练习，登录后才能参加今日榜单。'});
      if(input.date!==plan.date)return scoreMeta(409,{error:'每日挑战已在北京时间零点换题，请回到挑战页重试。'});
      prune(time);
      if(operation==='start'){
        const token=randomBytes(24).toString('hex'),expiresAt=Math.min(time+ATTEMPT_TTL,plan.resetAt);
        attempts.set(user.id,{date:plan.date,game:plan.game,token,expiresAt});
        return scoreMeta(201,{plan,attempt:token});
      }
      const match=attempts.get(user.id);
      if(!match||match.date!==plan.date||match.game!==input.game||match.token!==input.attempt)return scoreMeta(409,{error:'找不到这局每日挑战，请从挑战页重新开始。'});
      if(!Number.isSafeInteger(input.score)||input.score<0||input.score>plan.cap)return scoreMeta(400,{error:'分数格式不正确。'});
      if(match.saved!==undefined&&match.saved!==input.score)return scoreMeta(409,{error:'这局成绩已经记录，不能重复改分。'});
      if(match.saved===undefined){upsert.run(plan.date,user.id,input.score,time);match.saved=input.score;}
      return scoreMeta(200,{...board(plan,user),savedScore:match.saved});
    }
  };
}
