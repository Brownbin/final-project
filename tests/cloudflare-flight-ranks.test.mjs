import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions}=createRequire(require.resolve('wrangler/package.json'))('miniflare');

test('flight rank parity on real workerd + fresh in-memory D1', {timeout:90000}, async()=>{
 const root=new URL('../',import.meta.url);
 const modules=[
  {type:'ESModule',path:'qa-flight.mjs',contents:
   "import {handleApi} from './cloudflare/api.js';import {handleFlightRanks,flightRankPath} from './cloudflare/flight-ranks.mjs';"+
   "const actual=Date.now;let time;Date.now=()=>time??actual();export default {fetch(req,env){time=Number(req.headers.get('x-test-clock'))||undefined;return flightRankPath(new URL(req.url).pathname)?handleFlightRanks(req,env):handleApi(req,env);}};"
  },
  ...await Promise.all(['cloudflare/api.js','cloudflare/daily-challenge.js','daily-challenge-core.js','pk-core.js','cloudflare/flight-ranks.mjs','cloudflare/flight-rank-policy.mjs'].map(async path=>({type:'ESModule',path,contents:await readFile(new URL(path,root),'utf8')})))
 ];
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'flight-rank-qa',modules,compatibilityDate:'2026-10-01',d1Databases:{DB:'flight-test-only'}}],host:'127.0.0.1',port:0,cf:false,logRequests:false}));
 try{
  const db=await mf.getD1Database('DB');
  const apply=async path=>{
   const sql=(await readFile(new URL(path,root),'utf8')).replace(/^--.*$/gm,'');
   await db.batch(sql.split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  };
  await apply('cloudflare/schema.sql');await apply('cloudflare/flight-ranks-migration.sql');await apply('cloudflare/flight-ranks-migration.sql');
  let now=Date.UTC(2026,11,17,15,0);
  async function call(path,{token,payload,expected=200,origin}={}){
   const headers={'x-test-clock':String(now)};
   if(token)headers.Authorization='Bearer '+token;
   if(origin)headers.Origin=origin;
   if(payload!==undefined)headers['Content-Type']='application/json';
   const resp=await mf.dispatchFetch('http://127.0.0.1'+path,{headers,method:payload===undefined?'GET':'POST',body:payload===undefined?undefined:JSON.stringify(payload)});
   const data=await resp.json();assert.equal(resp.status,expected,path+' '+JSON.stringify(data));assert.equal(resp.headers.get('cache-control'),'no-store');
   return data;
  }
  const register=username=>call('/api/register',{payload:{username,password:'QA-Only-flight1'}});
  const alice=await register('RingAlice'), bob=await register('RingBob');
  const guest=await call('/api/guest/session',{payload:{}});
  const login=await call('/api/login',{payload:{username:'RingAlice',password:'QA-Only-flight1'}});
  assert.equal(login.user.id,alice.user.id);
  const base='/api/ring-transit/';
  const rank=(op,token,payload,expected=200,origin)=>call(base+op,{token,payload,expected,origin});
  const start=(token,expect=201)=>rank('start',token,{},expect);
  const proof=(n,ms,extra={})=>({nonce:n,result:'win',firstWave:5,escaped:3,carrierDefeated:true,clientElapsedMs:ms,...extra});
  await start(undefined,401);await start(guest.token,401);
  await rank('start',alice.token,{},403,'https://wrong-origin.example');
  await rank('start',alice.token,{junk:'x'.repeat(1200)},400);
  await rank('start',alice.token,[],400);
  const a=(await start(login.token)).nonce;
  assert.match(a,/^[a-f0-9]{48}$/);await start(login.token,429);
  await rank('finish',bob.token,proof(a,70_000),409);
  await rank('finish',alice.token,proof(a,70_000),422);
  now+=21_000;await rank('pause',alice.token,{nonce:a});
  now+=54_000;await rank('finish',alice.token,proof(a,70_000),409);
  await rank('resume',alice.token,{nonce:a});now+=46_330;
  await rank('finish',alice.token,proof(a,67_000,{escaped:2}),422);
  const [one,two]=await Promise.all([
   rank('finish',alice.token,proof(a,67_000,{username:'IMPOSTOR',elapsedMs:1})),
   rank('finish',alice.token,proof(a,67_000))
  ]);
  assert.deepEqual(new Set([one.updated,two.updated]),new Set([true,false]));
  assert.equal(one.elapsedMs,67_330);assert.equal(two.bestMs,67_330);
  const a2=(await start(alice.token)).nonce;now+=81_030;
  assert.equal((await rank('finish',alice.token,proof(a2,81_030))).updated,false);
  for(let i=1;i<=11;i++){
   const pilot=i===1?bob:await register('RingPilot_'+i);
   const {nonce}=await start(pilot.token);const run=69_000+i*1000;now+=run;
   assert.equal((await rank('finish',pilot.token,proof(nonce,run))).elapsedMs,run);
  }
  await db.prepare("UPDATE users SET username='RingRenamed' WHERE id=?").bind(alice.user.id).run();
  await db.prepare('UPDATE users SET banned=1 WHERE id=?').bind(bob.user.id).run();
  const {entries}=await rank('leaderboard');
  assert.equal(entries.length,10);assert.deepEqual(entries[0],{rank:1,username:'RingRenamed',elapsedMs:67_330});
  assert.ok(entries.every((row,index)=>row.rank===index+1&&(index===0||row.elapsedMs>=entries[index-1].elapsedMs)));
  assert.ok(!entries.some(row=>row.username==='RingBob'));
 }finally{await mf.dispose();}
});
