// A stand-in for a Firebase Realtime Database, for tests (the sandbox can't reach Google): the REST API
// (GET / PUT / PATCH / POST / DELETE on /<path>.json, ?auth=, ?print=silent, {".sv": "timestamp"}), streaming with
// Accept: text/event-stream (put / patch events, as EventSource gets them from Firebase), CORS, and the same
// access rules as libs/account/database.rules.json for relay/ and users/. Id tokens are read, not checked
// (the Auth emulator's are unsigned anyway). No dependencies.
//
//   import { startRtdb } from './rtdb.mjs';
//   const db = await startRtdb(9301);    // http://127.0.0.1:9301 ({ locked: true }: no rules yet, everything refused)
//   db.get('relay'); db.set('relay/room/old_1', { t: 1 }); await db.close();
import http from 'node:http';

const split = (p) => String(p || '').split('/').filter(Boolean);
const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
function who(token) {
  try {
    const p = JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'));
    return { uid: p.user_id || p.sub, provider: (p.firebase && p.firebase.sign_in_provider) || p.provider || '' };
  } catch (e) { return null; }
}
function resolve(v, now) {
  if (v && typeof v === 'object') {
    if (v['.sv'] === 'timestamp') return now;
    const o = Array.isArray(v) ? [] : {};
    for (const [k, x] of Object.entries(v)) o[k] = resolve(x, now);
    return o;
  }
  return v;
}

export async function startRtdb(port, { locked = false } = {}) {
  let root = null;
  const streams = new Set();   // { parts, res }
  const at = (parts) => { let n = root; for (const k of parts) { if (!n || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; };
  function put(parts, value) {
    if (!parts.length) { root = value == null || (typeof value === 'object' && !Object.keys(value).length) ? null : value; return; }
    if (!root || typeof root !== 'object') root = {};
    const chain = [root]; let n = root;
    for (const k of parts.slice(0, -1)) { if (!n[k] || typeof n[k] !== 'object') n[k] = {}; n = n[k]; chain.push(n); }
    const last = parts[parts.length - 1];
    if (value == null) delete n[last]; else n[last] = value;
    for (let i = chain.length - 1; i > 0; i--) if (!Object.keys(chain[i]).length) delete chain[i - 1][parts[i - 1]];   // no empty nodes
    if (!Object.keys(root).length) root = null;
  }
  const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  function changed(parts, event, data) {
    for (const s of streams) {
      const n = s.parts.length;
      if (parts.length >= n && s.parts.every((k, i) => parts[i] === k)) send(s.res, event, { path: '/' + parts.slice(n).join('/'), data });
      else if (parts.length < n && parts.every((k, i) => s.parts[i] === k)) send(s.res, 'put', { path: '/', data: clone(at(s.parts)) });
    }
  }

  // the rules (libs/account/database.rules.json), for the paths the site uses
  function canRead(p, u) {
    if (!u || locked) return false;
    if (p[0] === 'relay' && p.length >= 2) return p[1].length <= 40;
    if (p[0] === 'users' && p.length >= 2) return u.uid === p[1] && u.provider === 'password';
    return false;
  }
  function canWrite(p, u, next, prev, now) {
    if (!u || locked) return 'Permission denied';
    if (p[0] === 'relay' && p.length >= 3) {
      const mine = p[2].startsWith(u.uid + '_');
      const stale = p.length === 3 && next == null && prev && typeof prev.t === 'number' && prev.t < now - 3600000;
      if (!mine && !stale) return 'Permission denied';
      if (next != null && p.length === 3) {
        if (typeof next !== 'object' || next.t !== now) return 'Validation failed: t must be the server time';
        for (const [k, v] of Object.entries(next)) {
          if (k === 't') continue;
          if (!/^[0-7]$/.test(k) || !v || typeof v.m !== 'string' || v.m.length > 16000 || typeof v.s !== 'number') return 'Validation failed: slot ' + k;
        }
      }
      return null;
    }
    if (p[0] === 'users' && p.length >= 2) return u.uid === p[1] && u.provider === 'password' ? null : 'Permission denied';
    return 'Permission denied';
  }

  const server = http.createServer((req, res) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, PATCH, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
    const url = new URL(req.url, 'http://x');
    const deny = (code, msg) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: msg })); };
    if (!url.pathname.endsWith('.json')) return deny(404, 'Not found');
    const parts = split(decodeURIComponent(url.pathname.slice(0, -5)));
    const u = who(url.searchParams.get('auth'));
    const silent = url.searchParams.get('print') === 'silent';
    if (req.method === 'GET') {
      if (!canRead(parts, u)) return deny(401, 'Permission denied');
      if (/text\/event-stream/.test(req.headers.accept || '')) {
        res.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        const s = { parts, res };
        streams.add(s);
        send(res, 'put', { path: '/', data: clone(at(parts)) });
        const ka = setInterval(() => send(res, 'keep-alive', null), 20000);
        req.on('close', () => { clearInterval(ka); streams.delete(s); });
        return;
      }
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(clone(at(parts))));
      return;
    }
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      let body = null;
      if (raw) { try { body = JSON.parse(raw); } catch (e) { return deny(400, 'Invalid data'); } }
      const now = Date.now();
      body = resolve(body, now);
      let event = 'put', target = parts, data = body;
      if (req.method === 'PUT' || req.method === 'DELETE') {
        const next = req.method === 'DELETE' ? null : body;
        const why = canWrite(parts, u, next, clone(at(parts)), now); if (why) return deny(401, why);
        put(parts, next); data = next;
      } else if (req.method === 'POST') {
        const key = '-' + now.toString(36) + Math.random().toString(36).slice(2, 8);
        target = [...parts, key];
        const why = canWrite(target, u, body, null, now); if (why) return deny(401, why);
        put(target, body);
        res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify({ name: key }));
        changed(target, 'put', clone(body));
        return;
      } else if (req.method === 'PATCH') {
        if (!body || typeof body !== 'object') return deny(400, 'Invalid data');
        const next = clone(at(parts)) || {};
        for (const [k, v] of Object.entries(body)) {             // keys may be paths ("v/volume")
          const ks = split(k); let n = next;
          for (const x of ks.slice(0, -1)) { if (!n[x] || typeof n[x] !== 'object') n[x] = {}; n = n[x]; }
          if (v == null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = v;
        }
        const why = canWrite(parts, u, next, clone(at(parts)), now); if (why) return deny(401, why);
        put(parts, next); event = 'patch';
      } else return deny(405, 'Method not allowed');
      if (silent) { res.writeHead(204, cors); res.end(); } else { res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); }
      changed(target, event, clone(data));
    });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${port}`,
    get: (p) => clone(at(split(p))),
    set: (p, v) => { put(split(p), clone(v)); changed(split(p), 'put', clone(v)); },
    streams: () => streams.size,
    close: () => new Promise((r) => { for (const s of streams) try { s.res.end(); } catch (e) {} server.closeAllConnections?.(); server.close(() => r()); setTimeout(r, 500); })
  };
}
