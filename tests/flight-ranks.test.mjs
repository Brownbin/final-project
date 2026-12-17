import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createFlightRanks,MIN_RUN_MS} from '../server/flight-ranks.mjs';
function fixture(t){
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());
 d.exec('PRAGMA foreign_keys=ON;CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL, banned INTEGER NOT NULL DEFAULT 0, role TEXT NOT NULL DEFAULT \'player\')');
 const insert=d.prepare('INSERT INTO users(id,username) VALUES(?,?)');for(let i=1;i<=14;i++)insert.run(i,'Pilot_'+i);
 let now=1_000_000;
 const rank=createFlightRanks(d,{clock:()=>now});
 createFlightRanks(d,{clock:()=>now});
 const call=(op,id,body={})=>rank.process(op==='leaderboard'?'GET':'POST',op,id?typeof id==='object'?id:{id}:null,body);
 return {d,call,advance(ms){now+=ms;}};
}
const proof=(nonce,clientElapsedMs)=>({nonce,clientElapsedMs,result:'win',firstWave:5,escaped:3,carrierDefeated:true});
test('survives repeated migration; rejects guest, cross-account nonce, too-fast and false victories',t=>{
 const q=fixture(t), {call,advance}=q;
 assert.equal(call('start',null).status,401);
 assert.equal(call('start',{id:14,role:'guest'}).status,401);
 const {body:{nonce}}=call('start',1);
 assert.equal(call('finish',2,proof(nonce,70_000)).status,409);
 assert.equal(call('finish',1,proof(nonce,70_000)).status,422);
 advance(70_000);
 assert.equal(call('finish',1,{...proof(nonce,70_000),escaped:2}).status,422);
 assert.equal(call('finish',1,{...proof(nonce,10_000_000)}).status,422);
 assert.deepEqual(call('leaderboard').body.entries,[]);
});
test('counts only active server time, ignores submitted identity/time, and is idempotent',t=>{
 const q=fixture(t), {call,advance}=q;
 const {body:{nonce}}=call('start',1);
 advance(23_000);assert.equal(call('pause',1,{nonce}).status,200);
 advance(200_000);assert.equal(call('finish',1,proof(nonce,70_000)).status,409);
 assert.equal(call('resume',1,{nonce}).status,200);
 advance(44_760);
 const result=call('finish',1,{...proof(nonce,66_222),username:'FAKE',elapsedMs:1});
 assert.deepEqual(result.body,{elapsedMs:67_760,bestMs:67_760,updated:true});
 assert.deepEqual(call('finish',1,proof(nonce,66_222)).body,{elapsedMs:67_760,bestMs:67_760,updated:false});
 assert.deepEqual(call('leaderboard').body.entries,[{rank:1,username:'Pilot_1',elapsedMs:67_760}]);
});
test('personal best only; ranks fastest 10; current names, bans and stable ties',t=>{
 const q=fixture(t), {call,advance}=q;
 const attempt=(id,ms)=>{
  const {body:{nonce}}=call('start',id);
  advance(ms);return call('finish',id,proof(nonce,ms));
 };
 for(let i=12;i>=1;i--)assert.equal(attempt(i,MIN_RUN_MS+i*1000).status,200);
 assert.equal(attempt(1,100_000).body.updated,false);
 const tie=attempt(11,MIN_RUN_MS+9000);assert.equal(tie.body.updated,true);
 q.d.prepare("UPDATE users SET username='Renamed' WHERE id=1").run();
 q.d.prepare('UPDATE users SET banned=1 WHERE id=3').run();
 const rows=call('leaderboard',null).body.entries;
 assert.equal(rows.length,10);assert.equal(rows[0].username,'Renamed');assert.equal(rows.some(x=>x.username==='Pilot_3'),false);
 assert.deepEqual(rows.filter(x=>x.elapsedMs===MIN_RUN_MS+9000).map(x=>x.username),['Pilot_9','Pilot_11']);
 assert.ok(rows.every((x,i)=>x.rank===i+1&&(i===0||x.elapsedMs>=rows[i-1].elapsedMs)));
});
