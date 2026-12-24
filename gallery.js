'use strict';
/* Galerie partagée : stockage dans Upstash Redis (intégration Vercel Marketplace).
   Variables d'environnement : KV_REST_API_URL, KV_REST_API_TOKEN (ajoutées automatiquement par l'intégration),
   ADMIN_KEY (votre clé animateur), MODERATE=1 (optionnel : les dessins attendent votre approbation). */
const crypto = require('crypto');
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const ADMIN = process.env.ADMIN_KEY || '';
const MODERATE = process.env.MODERATE === '1';
const MAX_ITEMS = 60;
const BAD = /(merde|putain|connard|salope|pute|encul|nique|fuck|shit|bitch|sex|porn|nazi|kkk)/i;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  const j = await r.json();
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const isAdmin = req => ADMIN && req.headers['x-admin-key'] && sha(req.headers['x-admin-key']) === sha(ADMIN);
const send = (res, code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); };

function clean(b) {
  if (!b || typeof b !== 'object') return null;
  const id = String(b.id || ''), d = String(b.d || ''), secret = String(b.secret || '');
  if (!/^[a-z0-9]{8,30}$/.test(id) || !/^[a-z0-9_]{3,30}$/.test(d) || secret.length < 12 || secret.length > 80) return null;
  let name = String(b.name || '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 20);
  if (!name) name = 'Un artiste';
  if (BAD.test(name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return null;
  const fills = {};
  if (b.fills && typeof b.fills === 'object') {
    const keys = Object.keys(b.fills);
    if (keys.length > 400) return null;
    for (const k of keys) {
      const i = Number(k);
      if (Number.isInteger(i) && i >= 0 && i < 400 && /^#[0-9a-fA-F]{6}$/.test(String(b.fills[k]))) fills[i] = String(b.fills[k]).toLowerCase();
    }
  }
  return { id, d, name, fills, secret };
}

module.exports = async (req, res) => {
  try {
    if (!URL_ || !TOKEN) return send(res, 503, { error: 'Base de données non configurée.' });
    const q = req.query || {};
    if (req.method === 'GET') {
      const admin = isAdmin(req) && q.all === '1';
      const ids = (await redis([['ZREVRANGE', 'gallery:idx', 0, 199]]))[0] || [];
      if (!ids.length) return send(res, 200, { items: [] });
      const vals = (await redis([['HMGET', 'gallery:items', ...ids]]))[0] || [];
      const items = [];
      for (const v of vals) {
        if (!v) continue;
        let x; try { x = JSON.parse(v); } catch { continue; }
        if (x.status === 'pending' && !admin) continue;
        items.push({ id: x.id, d: x.d, fills: x.fills, name: x.name, ts: x.ts, status: x.status });
        if (items.length >= (admin ? 200 : MAX_ITEMS)) break;
      }
      return send(res, 200, { items });
    }
    if (req.method === 'POST') {
      const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      if (raw.length > 12000) return send(res, 413, { error: 'trop gros' });
      const it = clean(typeof req.body === 'string' ? JSON.parse(req.body) : req.body);
      if (!it) return send(res, 400, { error: 'invalide' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
      const hour = Math.floor(Date.now() / 3600000);
      const rlKey = 'rl:' + sha(ip).slice(0, 16) + ':' + hour;
      const [n] = await redis([['INCR', rlKey], ['EXPIRE', rlKey, 3700]]);
      if (n > 12) return send(res, 429, { error: 'rate' });
      const h = sha(it.secret);
      const prev = (await redis([['HGET', 'gallery:items', it.id]]))[0];
      if (prev) { let p; try { p = JSON.parse(prev); } catch { p = null; } if (p && p.h !== h) return send(res, 403, { error: 'interdit' }); }
      const status = MODERATE ? 'pending' : 'ok';
      const rec = { id: it.id, d: it.d, fills: it.fills, name: it.name, ts: Date.now(), status, h };
      await redis([['HSET', 'gallery:items', it.id, JSON.stringify(rec)], ['ZADD', 'gallery:idx', rec.ts, it.id]]);
      return send(res, 200, { ok: true, pending: status === 'pending' });
    }
    if (req.method === 'DELETE' || req.method === 'PATCH') {
      const id = String(q.id || '');
      if (!/^[a-z0-9]{8,30}$/.test(id)) return send(res, 400, { error: 'invalide' });
      const prev = (await redis([['HGET', 'gallery:items', id]]))[0];
      if (!prev) return send(res, 404, { error: 'introuvable' });
      const p = JSON.parse(prev);
      if (req.method === 'PATCH') {
        if (!isAdmin(req)) return send(res, 403, { error: 'interdit' });
        p.status = 'ok';
        await redis([['HSET', 'gallery:items', id, JSON.stringify(p)]]);
        return send(res, 200, { ok: true });
      }
      const owner = req.headers['x-secret'] && sha(req.headers['x-secret']) === p.h;
      if (!owner && !isAdmin(req)) return send(res, 403, { error: 'interdit' });
      await redis([['HDEL', 'gallery:items', id], ['ZREM', 'gallery:idx', id]]);
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return send(res, 405, { error: 'méthode' });
  } catch (e) {
    return send(res, 500, { error: 'erreur serveur' });
  }
};
