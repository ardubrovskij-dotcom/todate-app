// API To Date
import http from 'node:http';
import fs from 'node:fs';
import { db, migrate } from './db.js';
import { verifyInitData, botInfo } from './telegram.js';
import { handleAdmin } from './admin.js';

const VERSION = process.env.APP_VERSION || 'dev';

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};
const body = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 20000) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
  req.on('error', () => resolve({}));
});
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const int = (v, max = 100000) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);

/** Что приложение получает о себе с сервера */
const publicUser = (u) => ({
  id: Number(u.id),
  subUntil: u.sub_until,
  subPlan: u.sub_plan,
  subDays: u.sub_until ? Math.max(0, Math.ceil((new Date(u.sub_until) - Date.now()) / 864e5)) : 0,
});

async function health() {
  const out = { ok: true, version: VERSION };
  try { await db.query('select 1'); out.db = 'ok'; } catch (e) { out.ok = false; out.db = String(e.message); }
  try { const j = await botInfo(); out.bot = j.ok ? '@' + j.result.username : 'token rejected'; if (!j.ok) out.ok = false; }
  catch { out.ok = false; out.bot = 'telegram unreachable'; }
  return out;
}

/** Отчёт о последней выкладке: читает GitHub Actions, чтобы видеть ошибки сборки без захода на сервер */
function deployStatus() {
  const read = (f) => { try { return fs.readFileSync('/status/' + f, 'utf8'); } catch { return ''; } };
  let st = {}; try { st = JSON.parse(read('status.json') || '{}'); } catch { /* ignore */ }
  const log = read('deploy.log').split('\n').filter((l) => !/PASSWORD|TOKEN|SECRET/i.test(l)).slice(-60).join('\n');
  return { running: VERSION, ...st, log };
}

/** Вход из приложения: проверяем подпись, создаём/обновляем пользователя, отдаём статус подписки */
async function auth(req, res) {
  const b = await body(req);
  const tg = verifyInitData(b.initData);
  if (!tg) return json(res, 401, { error: 'bad initData' });
  const s = b.state || {};
  const partnerId = Number.isSafeInteger(s.partnerTgId) ? s.partnerTgId : null;
  const partnerStatus = ['invited', 'linked'].includes(s.partnerStatus) ? s.partnerStatus : null;
  const r = await db.query(`
    insert into users (id, first_name, last_name, username, photo_url, lang, hints_used, cards_opened, partner_id, partner_status)
    values ($1,$2,$3,$4,$5,$6, coalesce($7,0), coalesce($8,0), $9, $10)
    on conflict (id) do update set
      first_name = excluded.first_name, last_name = excluded.last_name, username = excluded.username,
      photo_url = excluded.photo_url, lang = excluded.lang,
      visits = users.visits + (case when users.last_seen < now() - interval '30 minutes' then 1 else 0 end),
      last_seen = now(),
      hints_used = greatest(users.hints_used, coalesce($7, 0)),
      cards_opened = greatest(users.cards_opened, coalesce($8, 0)),
      partner_id = coalesce($9, users.partner_id),
      partner_status = coalesce($10, users.partner_status)
    returning *`,
    [tg.id, tg.first_name ?? null, tg.last_name ?? null, tg.username ?? null, tg.photo_url ?? null, tg.language_code ?? null,
     int(s.hintsUsed), int(s.cardsOpened), partnerId, partnerStatus]);
  json(res, 200, { user: publicUser(r.rows[0]) });
}

/** Демо-покупка подписки из приложения (пока без оплаты — до Telegram Stars) */
async function demoSub(req, res) {
  const b = await body(req);
  const tg = verifyInitData(b.initData);
  if (!tg) return json(res, 401, { error: 'bad initData' });
  const days = Number(b.days);
  if (![7, 30, 90].includes(days)) return json(res, 400, { error: 'bad days' });
  const r = await db.query(`update users set
      sub_until = greatest(coalesce(sub_until, now()), now()) + make_interval(days => $2),
      sub_plan = $3, sub_source = 'demo'
    where id = $1 returning *`, [tg.id, days, `${days} дн.`]);
  if (!r.rowCount) return json(res, 404, { error: 'no user' });
  json(res, 200, { user: publicUser(r.rows[0]) });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (await handleAdmin(req, res, url, { json, body, ip: clientIp(req) })) return;
    if (url.pathname === '/deploy-status') return json(res, 200, deployStatus());
    if (url.pathname === '/health') { const h = await health(); return json(res, h.ok ? 200 : 503, h); }
    if (url.pathname === '/api/auth' && req.method === 'POST') return await auth(req, res);
    if (url.pathname === '/api/sub/demo' && req.method === 'POST') return await demoSub(req, res);
    json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'server error' });
  }
});

for (let i = 0; ; i++) {
  try { await migrate(); break; }
  catch (e) { if (i > 20) throw e; console.log('waiting for db…'); await new Promise((r) => setTimeout(r, 2000)); }
}
server.listen(3000, () => console.log('todate api', VERSION));
