import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import test from 'node:test';
import {createDuelHandler} from '../ring-transit/duel-server.mjs';

test('Node teammate preview serves the current PK entry and its public modules only', async t=>{
 const duel=createDuelHandler({prefix:'/ring-transit'});
 const server=createServer(duel);
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
 const base='http://127.0.0.1:'+server.address().port+'/ring-transit/';
 const entry=await fetch(base);
 assert.equal(entry.status,200);
 const html=await entry.text();
 const script=html.match(/src="(\.\/duel-client\.mjs[^"]*)"/)?.[1];
 assert.ok(script);
 const response=await fetch(new URL(script,base));
 assert.match(response.headers.get('content-type'),/javascript/);
 const client=await response.text();
 const dependencies=[...client.matchAll(/from ['"](\.\/duel-(?:net|reconcile)\.mjs[^'"]*)['"]/g)].map(m=>m[1]);
 assert.equal(dependencies.length,2);
 for(const d of dependencies){
  const r=await fetch(new URL(d,base));
  assert.equal(r.status,200,d);
  assert.match(r.headers.get('content-type'),/javascript/);
  await r.arrayBuffer();
 }
 const internal=await fetch(new URL('duel-server.mjs',base));
 assert.equal(internal.status,404);
});
