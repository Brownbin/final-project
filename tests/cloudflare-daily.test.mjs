import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dailyPlan } from '../daily-challenge-core.js';

const require = createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions} = createRequire(require.resolve('wrangler/package.json'))('miniflare');

test('Daily Challenge via actual workerd and a new in-memory D1', {timeout:90000}, async () => {
  const root = new URL('../',import.meta.url);
  const source = [
    {type:'ESModule',path:'qa-worker.mjs',contents:`
      import { handleApi } from './cloudflare/api.js';
      // The optional test clock only exists in this isolated fixture.
      const original = Date.now;
      let fixed;
      Date.now = () => fixed ?? original();
      export default {fetch(request,env){
        const at=request.headers.get('x-qa-clock');
        fixed=at===null?undefined:Number(at);
        return handleApi(request,env);
      }};
    `},
    ...await Promise.all(['cloudflare/api.js','cloudflare/daily-challenge.js','daily-challenge-core.js','pk-core.js'].map(async path=>({type:'ESModule',path,contents:await readFile(new URL(path,root),'utf8')})))
  ];
  const mf = new Miniflare(convertV4MiniflareOptions({workers:[{name:'daily-qa',modules:source,compatibilityDate:'2026-10-01',d1Databases:{DB:'fresh-daily-qa'}}],host:'127.0.0.1',port:0,cf:false,logRequests:false}));
  try {
    const db=await mf.getD1Database('DB');
    async function apply(path){
      const sql=await readFile(new URL(path,root),'utf8');
      await db.batch(sql.split(';').map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
    }
    await apply('cloudflare/schema.sql');
    await apply('cloudflare/daily-challenge-migration.sql'); // same migration is safe to reapply

    let clock = Date.UTC(2026,11,17,15,40);
    const plan = dailyPlan(clock);
    async function call(path,token,payload,want=200){
      const headers={'x-qa-clock':String(clock)};
      if(token)headers.Authorization='Bearer '+token;
      if(payload!==undefined)headers['Content-Type']='application/json';
      const res=await mf.dispatchFetch('http://127.0.0.1'+path,{method:payload===undefined?'GET':'POST',headers,body:payload===undefined?undefined:JSON.stringify(payload)});
      const data=await res.json();
      assert.equal(res.status,want,path+' '+JSON.stringify(data));
      assert.equal(res.headers.get('cache-control'),'no-store',path);
      return data;
    }
    const base = '/api/daily-challenge';
    const credentials = username=>({username,password:'D1-test-only_123'});
    const alice = await call('/api/register',null,credentials('DailyMeteor'));
    const bob = await call('/api/register',null,credentials('DailyOrbit'));
    const guest = await call('/api/guest/session',null,{});
    const login = await call('/api/login',null,credentials('DailyMeteor'));
    assert.equal(login.user.id,alice.user.id);
    assert.equal((await call('/api/session',login.token)).user.username,'DailyMeteor');
    assert.ok((await call('/api/profile/titles',alice.token)).unlocked.apprentice);
    assert.deepEqual((await call('/api/match/stats',alice.token)).stats,{played:0,wins:0,losses:0,draws:0,winRate:0});
    assert.deepEqual(await call('/api/notifications',alice.token),{items:[],unread:0});
    const anonymous = await call(base);
    const practice = await call(base,guest.token);
    assert.deepEqual(anonymous.plan,plan);
    assert.equal(practice.ranked,false); assert.equal(practice.self,null);
    assert.deepEqual(anonymous.entries,[]);
    await call(base+'/start',guest.token,{date:plan.date},401);
    await call(base+'/score',guest.token,{},401);
    await call(base+'/start',null,{date:plan.date},401);
    assert.equal((await call(base,alice.token)).ranked,true);

    const start = (token,date=plan.date,status=201)=>call(base+'/start',token,{date},status);
    const finish = (token,data,status=200)=>call(base+'/score',token,data,status);
    const attempt = (issued,score)=>({date:issued.plan.date,game:issued.plan.game,attempt:issued.attempt,score});
    const a0 = attempt(await start(alice.token),80);
    const a1 = attempt(await start(login.token),60);
    assert.match(a1.attempt,/^[0-9a-f]{48}$/);
    assert.notEqual(a0.attempt,a1.attempt);
    await finish(alice.token,a0,409);
    await finish(bob.token,a1,409);
    await finish(alice.token,{...a1,game:'merge'},409);
    await finish(alice.token,{...a1,score:-1},400);
    assert.equal((await finish(alice.token,a1)).self.score,60);
    assert.equal((await finish(login.token,a1)).savedScore,60);
    await finish(alice.token,{...a1,score:61},409);

    const lower = attempt(await start(alice.token),10);
    assert.equal((await finish(alice.token,lower)).self.score,60);
    const b1 = attempt(await start(bob.token),70);
    let board = await finish(bob.token,b1);
    assert.deepEqual(board.entries.map(({username,rank,score})=>[username,rank,score]),[['DailyOrbit',1,70],['DailyMeteor',2,60]]);
    assert.equal((await call(base,guest.token)).self,null);
    const regular = await call('/api/leaderboards/'+plan.game);
    assert.deepEqual(regular.entries,[]);
    await call('/api/leaderboards/'+plan.game,alice.token,{score:321});
    assert.equal((await call(base,alice.token)).self.score,60);

    const r = attempt(await start(alice.token),77);
    await Promise.all([finish(alice.token,r), finish(alice.token,r)]);
    assert.equal((await call(base,alice.token)).self.score,77);
    const expiring = attempt(await start(alice.token),90);
    clock += 600000;
    await finish(alice.token,expiring,409);
    // Cross the actual Beijing date boundary, active attempts cannot be submitted.
    clock = plan.resetAt-1;
    const oldDay = attempt(await start(alice.token),99);
    clock = plan.resetAt;
    board = await call(base,alice.token);
    assert.notEqual(board.plan.game,plan.game); assert.notEqual(board.plan.seed,plan.seed);
    assert.deepEqual(board.entries,[]);assert.equal(board.self,null);
    await start(alice.token,plan.date,409);
    await finish(alice.token,oldDay,409);
    const next = attempt(await start(alice.token,board.plan.date),8);
    assert.equal((await finish(alice.token,next)).self.rank,1);
    assert.equal((await db.prepare('SELECT count(*) AS n FROM daily_challenge_scores').first()).n,3);
    await call('/api/logout',login.token,{});
    await start(login.token,board.plan.date,401);
  } finally { await mf.dispose(); }
});
