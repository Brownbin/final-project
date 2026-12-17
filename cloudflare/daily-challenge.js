import { dailyPlan } from '../daily-challenge-core.js';

const ATTEMPT_TTL = 10 * 60 * 1000;
const rankedUser = user => Boolean(user && user.role !== 'guest');
const noAttempt = '找不到本次每日挑战，请回挑战页重新开始。';
const alreadySaved = '本局成绩已经记录，不能重复改分。';
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const hash = async token => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))));
const validToken = /^[0-9a-f]{48}$/;

const boardRows = `SELECT s.user_id AS userId,u.username,s.score,
  ROW_NUMBER() OVER(ORDER BY s.score DESC,s.achieved_at,s.user_id) AS rank
  FROM daily_challenge_scores s JOIN users u ON u.id=s.user_id AND u.banned=0 AND u.role<>'guest' WHERE s.day=?`;

export async function handleDailyChallenge({db, user, method, operation, readInput, json, fail, now = Date.now()}){
  const plan = dailyPlan(now);
  const ranked = rankedUser(user);
  async function board(){
    const [entries,self] = await Promise.all([
      db.prepare('SELECT * FROM ('+boardRows+') ORDER BY rank LIMIT 10').bind(plan.date).all().then(x => x.results),
      ranked ? db.prepare('SELECT * FROM ('+boardRows+') WHERE userId=?').bind(plan.date,user.id).first() : null
    ]);
    return {plan,ranked,entries,self};
  }
  if (method==='GET' && operation==='') return json(await board());
  if (method!=='POST' || !['start','score'].includes(operation)) fail(404,'每日挑战页面不存在。');
  if (!ranked) fail(401,'游客可以练习，登录后才能参加今日榜单。');
  const input = await readInput();
  if (input.date !== plan.date) fail(409,'每日挑战已在北京时间零点换题，请回到挑战页。');

  if (operation==='start'){
    const token = hex(crypto.getRandomValues(new Uint8Array(24)));
    const expiresAt = Math.min(now+ATTEMPT_TTL,plan.resetAt);
    await db.prepare(`INSERT INTO daily_challenge_attempts(user_id,day,game,token_hash,expires_at)
      VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET day=excluded.day,game=excluded.game,
      token_hash=excluded.token_hash,expires_at=excluded.expires_at,saved_score=NULL`)
      .bind(user.id,plan.date,plan.game,await hash(token),expiresAt).run();
    return json({plan,attempt:token},201);
  }

  if (input.game !== plan.game || typeof input.attempt !== 'string' || !validToken.test(input.attempt)) fail(409,noAttempt);
  const key = [user.id,plan.date,plan.game,await hash(input.attempt),now];
  const where = 'user_id=? AND day=? AND game=? AND token_hash=? AND expires_at>?';
  const existing = await db.prepare('SELECT saved_score AS score FROM daily_challenge_attempts WHERE '+where).bind(...key).first();
  if (!existing) fail(409,noAttempt);
  if (!Number.isSafeInteger(input.score) || input.score<0 || input.score>plan.cap) fail(400,'分数格式不正确。');
  if (existing.score!==null && existing.score!==input.score) fail(409,alreadySaved);
  if (existing.score!==null) return json({...await board(),savedScore:existing.score});
  // D1 executes a batch transactionally. Starting a newer attempt or submitting a different
  // score concurrently cannot cause an old nonce or a second value to update the leaderboard.
  const [,,status] = await db.batch([
    db.prepare('UPDATE daily_challenge_attempts SET saved_score=? WHERE '+where+' AND saved_score IS NULL').bind(input.score,...key),
    db.prepare(`INSERT INTO daily_challenge_scores(day,user_id,score,achieved_at)
      SELECT day,user_id,saved_score,? FROM daily_challenge_attempts WHERE ${where} AND saved_score=?
      ON CONFLICT(day,user_id) DO UPDATE SET score=excluded.score,achieved_at=excluded.achieved_at
      WHERE excluded.score>daily_challenge_scores.score`).bind(now,...key,input.score),
    db.prepare('SELECT saved_score AS score FROM daily_challenge_attempts WHERE '+where).bind(...key)
  ]);
  const accepted = status.results[0];
  if (!accepted) fail(409,noAttempt);
  if (accepted.score!==input.score) fail(409,alreadySaved);
  return json({...await board(),savedScore:accepted.score});
}
