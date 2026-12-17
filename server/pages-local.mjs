// Local-only bridge: use the same room and presence code as Cloudflare Pages.
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { handleApi } from '../cloudflare/api.js';

export function sqliteD1(db) {
  function wrap(sql, args = []) {
    const statement = db.prepare(sql);
    return {
      bind: (...values) => wrap(sql, values),
      first: () => statement.get(...args) ?? null,
      all: () => ({results: statement.all(...args)}),
      run: () => {
        const result = statement.run(...args);
        return {meta: {changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid)}};
      },
    };
  }
  return {
    prepare: sql => wrap(sql),
    batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(statement => statement.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

export function isSharedApi(path) {
  return /^\/api\/(?:presence(?:\/players)?|pk(?:\/.*)?|guest\/session|match\/(?:queue|stats|history)|profile\/titles|notifications|topics\/\d+\/replies|suggestions\/\d+\/vote|friends(?:\/.*)?|leaderboards\/match|avatars\/\d+)$/.test(path);
}

export async function serveSharedApi(req, res, url, db) {
  const port = req.socket.localPort;
  const host = req.headers.host === 'localhost:' + port ? 'localhost' : '127.0.0.1';
  const requestUrl = new URL('http://' + host + ':' + port);
  requestUrl.pathname = url.pathname;
  requestUrl.search = url.search;
  const init = {method: req.method, headers: req.headers};
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = Readable.toWeb(req);
    init.duplex = 'half';
  }
  const response = await handleApi(new Request(requestUrl, init), {DB: db, LOCAL_ACCOUNT_FRIEND_PK: true});
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (response.body) await pipeline(Readable.fromWeb(response.body), res);
  else res.end();
}
