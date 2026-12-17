import assert from 'node:assert/strict';

const raw = process.argv[2];
assert.ok(raw, 'Usage: node tests/cloudflare-site-smoke.mjs http://127.0.0.1:8791');
const base = new URL(raw);
assert.equal(base.protocol, 'http:');
assert.equal(base.hostname, '127.0.0.1', 'Run the smoke against a local Worker only');
assert.equal(base.pathname, '/');
assert.ok(base.port && base.port !== '4175', 'Use a separate Wrangler preview, not the live local site');

async function get(path) {
  const response = await fetch(new URL(path, base), { redirect: 'manual' });
  return { status: response.status, type: response.headers.get('content-type') || '', text: await response.text() };
}
async function html(path, marker) {
  const x = await get(path);
  assert.equal(x.status, 200, path);
  assert.match(x.type, /text\/html/i, path);
  assert.match(x.text, marker, path);
  return x.text;
}
async function json(path) {
  const x = await get(path);
  assert.equal(x.status, 200, path);
  assert.match(x.type, /application\/json/i, path);
  return JSON.parse(x.text);
}

await html('/?enter=1', /href=["']\/ring-transit\//);
const chooser = await html('/ring-transit/', /(?:PRIVATE DUEL|DUEL MODE)/);
assert.match(chooser, /href=["']\?mode=pk/);
const soloLink = /href=["'](\.\/solo(?:\.html)?)["']/.exec(chooser)?.[1];
assert.ok(soloLink, 'Published chooser must link to a distinct solo route');
await html(new URL(soloLink, new URL('/ring-transit/', base)).pathname, /id=["']rank-toggle["']/);
const rankingModule = await get('/ring-transit/flight-ranking.mjs');
assert.equal(rankingModule.status, 200);
assert.match(rankingModule.type, /javascript/);
assert.match(rankingModule.text, /\/api\/ring-transit\//);
console.log('PASS homepage -> flight chooser -> distinct solo page -> ranking JS');

assert.equal((await json('/ring-transit/api/health')).ok, true);
const entries = (await json('/api/ring-transit/leaderboard')).entries;
assert.ok(Array.isArray(entries) && entries.length <= 10);
const today = await json('/api/daily-challenge');
assert.ok(Array.isArray(today.entries) && today.entries.length <= 10);
assert.equal(today.ranked, false);
assert.equal((await json('/api/session')).user, null);
console.log('PASS flight PK health, both boards, anonymous account separation');

for (const p of ['/ring-transit/duel-server.mjs','/cloudflare/worker.mjs','/wrangler.worker-local.jsonc','/data/sweetfrog.sqlite','/.env']) {
  const item = await get(p);
  assert.ok(item.status === 403 || item.status === 404, 'Private file must not resolve: ' + p);
}
console.log('PASS backend/config/database files are not served');