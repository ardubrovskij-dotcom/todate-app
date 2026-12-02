// Админка в браузере: вход по паролю, список пользователей, выдача подписки
import crypto from 'node:crypto';
import fs from 'node:fs';
import { db, getSetting } from './db.js';
import { getContent, updateContent } from './content.js';

const PAGE = fs.readFileSync(new URL('./admin.html', import.meta.url));
const SESSION_DAYS = 30;
const attempts = new Map(); // ip → { n, until }

const hashPassword = (pw, salt = crypto.randomBytes(16).toString('hex')) =>
  `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
const checkPassword = (pw, stored) => {
  const [salt, h] = stored.split(':');
  const calc = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(calc, Buffer.from(h, 'hex'));
};

const cookieToken = (req) => /(?:^|;\s*)td_admin=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1] || null;
async function authed(req) {
  const t = cookieToken(req);
  if (!t) return false;
  const r = await db.query('select 1 from admin_sessions where token=$1 and expires_at > now()', [t]);
  return r.rowCount > 0;
}
function limited(ip) {
  const a = attempts.get(ip);
  return a && a.n >= 10 && a.until > Date.now();
}
function fail(ip) {
  const a = attempts.get(ip) && attempts.get(ip).until > Date.now() ? attempts.get(ip) : { n: 0, until: Date.now() + 15 * 60e3 };
  a.n++; attempts.set(ip, a);
}
async function newSession(res) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.query(`insert into admin_sessions (token, expires_at) values ($1, now() + interval '${SESSION_DAYS} days')`, [token]);
  res.setHeader('Set-Cookie', `td_admin=${token}; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`);
}

const USER_COLS = `id, first_name, last_name, username, photo_url, lang, created_at, last_seen, visits,
  sub_plan, sub_until, sub_source, cards_opened, partner_id, partner_status, bot_started,
  (select count(*)::int from hints h where h.from_id = users.id) as hints_used,
  (select coalesce(nullif(trim(concat(p.first_name, ' ', p.last_name)), ''), p.username) from users p where p.id = users.partner_id) as partner_name`;

/** Обрабатывает /admin*. Возвращает true, если запрос был админский */
export async function handleAdmin(req, res, url, { json, body, ip }) {
  const path = url.pathname;
  if (!path.startsWith('/admin')) return false;

  if (path === '/admin' || path === '/admin/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
    res.end(PAGE);
    return true;
  }

  if (path === '/admin/api/state' && req.method === 'GET') {
    const hasPassword = !!(await getSetting('admin_password'));
    json(res, 200, { hasPassword, authed: hasPassword && (await authed(req)) });
    return true;
  }

  if (path === '/admin/api/setup' && req.method === 'POST') {
    const { password } = await body(req);
    if (await getSetting('admin_password')) return json(res, 409, { error: 'Пароль уже задан' }), true;
    if (typeof password !== 'string' || password.length < 10) return json(res, 400, { error: 'Пароль — не короче 10 символов' }), true;
    const r = await db.query(`insert into settings (key, value) values ('admin_password', $1) on conflict do nothing`, [hashPassword(password)]);
    if (!r.rowCount) return json(res, 409, { error: 'Пароль уже задан' }), true;
    await newSession(res);
    json(res, 200, { ok: true });
    return true;
  }

  if (path === '/admin/api/login' && req.method === 'POST') {
    if (limited(ip)) return json(res, 429, { error: 'Слишком много попыток, подождите 15 минут' }), true;
    const { password } = await body(req);
    const stored = await getSetting('admin_password');
    if (!stored || typeof password !== 'string' || !checkPassword(password, stored)) {
      fail(ip);
      return json(res, 401, { error: 'Неверный пароль' }), true;
    }
    attempts.delete(ip);
    await newSession(res);
    json(res, 200, { ok: true });
    return true;
  }

  if (path === '/admin/api/logout' && req.method === 'POST') {
    const t = cookieToken(req);
    if (t) await db.query('delete from admin_sessions where token=$1', [t]);
    res.setHeader('Set-Cookie', 'td_admin=; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
    json(res, 200, { ok: true });
    return true;
  }

  // дальше — только с входом
  if (!(await authed(req))) return json(res, 401, { error: 'Нужно войти' }), true;

  if (path === '/admin/api/password' && req.method === 'POST') {
    const { current, password } = await body(req);
    const stored = await getSetting('admin_password');
    if (typeof current !== 'string' || !checkPassword(current, stored)) return json(res, 401, { error: 'Текущий пароль неверный' }), true;
    if (typeof password !== 'string' || password.length < 10) return json(res, 400, { error: 'Пароль — не короче 10 символов' }), true;
    await db.query(`update settings set value=$1 where key='admin_password'`, [hashPassword(password)]);
    await db.query('delete from admin_sessions where token <> $1', [cookieToken(req)]);
    json(res, 200, { ok: true });
    return true;
  }

  if (path === '/admin/api/overview' && req.method === 'GET') {
    const s = (await db.query(`select
      count(*)::int as total,
      count(*) filter (where created_at > now() - interval '7 days')::int as new7,
      count(*) filter (where last_seen > now() - interval '1 day')::int as active1,
      count(*) filter (where last_seen > now() - interval '7 days')::int as active7,
      count(*) filter (where sub_until > now())::int as subs,
      count(*) filter (where partner_status = 'linked')::int as paired,
      count(*) filter (where sub_until > now() and sub_source = 'demo')::int as subs_demo
      from users`)).rows[0];
    Object.assign(s, (await db.query(`select
      count(*)::int as hints,
      count(*) filter (where status = 'heard')::int as hints_heard,
      count(*) filter (where created_at > now() - interval '7 days')::int as hints7,
      count(*) filter (where to_id is null)::int as hints_unclaimed
      from hints`)).rows[0]);
    const users = (await db.query(`select ${USER_COLS} from users order by last_seen desc limit 1000`)).rows;
    json(res, 200, { stats: s, users, now: new Date().toISOString() });
    return true;
  }

  /* Контент приложения: правки из редактора (он открывается в браузере по адресу /#/admin) */
  if (path === '/admin/api/content' && req.method === 'PUT') {
    const b = await body(req, 40 * 1024 * 1024);
    if (!b.content || typeof b.content !== 'object') return json(res, 400, { error: 'Нет данных' }), true;
    const cur = await getContent();
    if (typeof b.baseRev === 'number' && b.baseRev !== cur.rev) return json(res, 409, { error: 'Контент уже изменили в другой вкладке — обновите страницу', ...cur }), true;
    const r = await updateContent(() => ({ content: b.content }));
    json(res, 200, r);
    return true;
  }

  const m = /^\/admin\/api\/users\/(\d{1,15})\/sub$/.exec(path);
  if (m && req.method === 'POST') {
    const { days, plan } = await body(req);
    const id = m[1];
    if (days === 0) {
      await db.query(`update users set sub_until = null, sub_plan = null, sub_source = 'admin' where id = $1`, [id]);
    } else {
      const d = Number(days);
      if (!Number.isInteger(d) || d < 1 || d > 3650) return json(res, 400, { error: 'Срок от 1 до 3650 дней' }), true;
      await db.query(`update users set
        sub_until = greatest(coalesce(sub_until, now()), now()) + make_interval(days => $2),
        sub_plan = $3, sub_source = 'admin' where id = $1`, [id, d, String(plan || `${d} дн.`).slice(0, 40)]);
    }
    const u = (await db.query(`select ${USER_COLS} from users where id=$1`, [id])).rows[0];
    if (!u) return json(res, 404, { error: 'Нет такого пользователя' }), true;
    json(res, 200, { user: u });
    return true;
  }

  json(res, 404, { error: 'not found' });
  return true;
}
