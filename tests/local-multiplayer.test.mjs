import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { pkRows } from '../pk-core.js';

test('local multiplayer uses room codes and reports current online identities', {timeout:20000}, async t => {
  const temporary = await mkdtemp(join(tmpdir(), 'stellafolk-multi-'));
  const dbPath = join(temporary, 'test.sqlite');
  const child = spawn(process.execPath, ['server/server.mjs'], {cwd:new URL('../',import.meta.url), env:{...process.env, PORT:'0', SWEETFROG_DB:dbPath, SWEETFROG_ADMIN_USER:'', SWEETFROG_ADMIN_PASSWORD:''}});
  let logs = '';
  child.stderr.on('data', data => {logs += data;});
  t.after(async () => {
    if (child.exitCode===null && child.signalCode===null) {
      await new Promise(resolve => {child.once('exit', resolve);child.kill();});
    }
    await rm(temporary, {recursive:true,force:true,maxRetries:8,retryDelay:100});
  });
  const port = await new Promise((resolve,reject) => {
    child.stdout.on('data', data => {
      const match = /127[.]0[.]0[.]1:(\d+)/.exec(String(data));
      if (match) resolve(match[1]);
    });
    child.once('exit', code => reject(Error('Local server stopped: '+code+' '+logs)));
    child.once('error', reject);
  });
  const base = 'http://127.0.0.1:'+port;
  const req = async (path, data, token, expected = 200) => {
    const response = await fetch(base+'/api/'+path, {
      method:data===undefined?'GET':'POST',
      headers:{...(data!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
      body:data===undefined?undefined:JSON.stringify(data),
    });
    const result = await response.json();
    assert.equal(response.status,expected,JSON.stringify(result));
    return result;
  };
  const [host,friend] = await Promise.all(['localhosthost','localhostfriend'].map(username => req('register',{username,password:'localpass123'})));
  const visitorId = 'a'.repeat(32);
  const otherId = 'b'.repeat(32);
  const guest = await req('guest/session',{});
  await req('presence',{visitorId},guest.token);
  let roster = await req('presence/players');
  assert.equal(roster.guests, 1);
  assert.equal(roster.players[0].username, guest.user.username);
  await req('presence',{visitorId,game:'tap'},host.token);
  await req('presence',{visitorId:'c'.repeat(32),game:'tap'},host.token);
  await req('presence',{visitorId:otherId,game:'aim'},friend.token);
  roster=await req('presence/players');
  assert.equal(roster.total, 2);
  assert.equal(roster.guests, 0);
  assert.deepEqual(new Set(roster.players.map(p=>p.username)),new Set([host.user.username,friend.user.username]));
  const data=await req('presence');
  assert.equal(data.online.tap,1);
  assert.equal(data.online.aim,1);

  const created = (await req('pk/rooms',{game:'tap'},host.token,201)).room;
  const path='pk/rooms/'+created.code;
  assert.match(created.code,/^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal((await req(path+'/join',{},friend.token)).room.guest.id,friend.user.id);
  await req(path+'/ready',{},host.token);
  const started=(await req(path+'/ready',{},friend.token)).room;
  assert.equal(started.phase,'countdown');
  const edits = new DatabaseSync(dbPath);
  try {
    edits.prepare('UPDATE pk_rooms SET starts_at=? WHERE code=?').run(Date.now()-200,created.code);
    const col=pkRows(started.seed,0)[4];
    assert.equal((await req(path+'/hit',{col,step:0,round:1},host.token)).room.host.score,1);
    assert.equal((await req(path,undefined,friend.token)).room.host.score,1);
    edits.prepare('UPDATE pk_rooms SET starts_at=? WHERE code=?').run(Date.now()-32000,created.code);
    const results=await Promise.all([host,friend].map(({token})=>req(path,undefined,token)));
    assert.equal(results[0].room.phase,'finished');
    assert.equal(results[0].room.winnerId,host.user.id);
    assert.equal(results[1].room.winnerId,host.user.id);
    assert.equal(results[1].room.host.score,1);
    edits.prepare('UPDATE online_presence SET last_seen=? WHERE user_id=?').run(Date.now()-71000,friend.user.id);
    assert.equal((await req('presence/players')).total,1);
    assert.equal((await req('presence')).total,1);
  } finally {edits.close();}
});
