// API To Date
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { db, migrate } from './db.js';
import { verifyInitData, botInfo } from './telegram.js';
import { handleAdmin } from './admin.js';
import { getContent, updateContent, freeHintsLimit } from './content.js';
import { startBot, handleUpdate, HOOK_SECRET, notify, appLink } from './bot.js';

const VERSION = process.env.APP_VERSION || 'dev';

/* ---------- помощники ---------- */
const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};
const body = (req, limit = 20000) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > limit) { req.destroy(); resolve({}); } });
  req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
  req.on('error', () => resolve({}));
});
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const int = (v, max = 100000) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const code = (prefix) => prefix + crypto.randomBytes(9).toString('base64url');
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const idList = (v, max = 500) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)))].slice(0, max) : null);
const nameOf = (u) => (u ? ([u.first_name, u.last_name].filter(Boolean).join(' ') || (u.username ? '@' + u.username : 'Партнёр')) : '');
const firstName = (u) => (u ? (u.first_name || u.username || 'Партнёр') : '');
const ruDate = (d) => new Date(d).toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' });

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

/** Пользователь по подписи Telegram из тела запроса */
async function me(b) {
  const tg = verifyInitData(b.initData);
  if (!tg) throw new HttpError(401, 'bad initData');
  // первый запрос может прийти раньше /api/auth (например, открыли ссылку) — заводим пользователя сразу
  const r = await db.query(`insert into users (id, first_name, last_name, username, photo_url, lang)
    values ($1,$2,$3,$4,$5,$6) on conflict (id) do update set last_seen = now() returning *`,
    [tg.id, tg.first_name ?? null, tg.last_name ?? null, tg.username ?? null, tg.photo_url ?? null, tg.language_code ?? null]);
  return r.rows[0];
}
const subActive = (u) => !!(u.sub_until && new Date(u.sub_until) > Date.now());

/* ---------- что получает приложение ---------- */
async function hintsFor(u) {
  const r = await db.query(`
    select h.*, f.first_name as f_first, f.username as f_un, t.first_name as t_first, t.last_name as t_last, t.username as t_un
    from hints h left join users f on f.id = h.from_id left join users t on t.id = h.to_id
    where h.from_id = $1 or h.to_id = $1 order by h.created_at desc limit 200`, [u.id]);
  return r.rows.map((h) => {
    const incoming = String(h.to_id) === String(u.id) && String(h.from_id) !== String(u.id);
    return {
      id: h.code, ideaId: h.idea_id,
      from: h.from_name || h.f_first || h.f_un || 'Партнёр',
      to: incoming ? firstName(u) : (h.to_id ? (h.t_first || h.t_un || 'партнёру') : 'Telegram'),
      date: ruDate(h.created_at),
      status: h.status === 'heard' ? 'услышан' : 'отправлен',
      ...(incoming ? { dir: 'in' } : {}),
    };
  });
}
async function partnerOf(u) {
  if (!u.partner_id || u.partner_status !== 'linked') return null;
  const p = (await db.query('select id, first_name, last_name, username, photo_url from users where id=$1', [u.partner_id])).rows[0];
  return p ? { id: Number(p.id), name: firstName(p), photo: p.photo_url || null } : null;
}
async function payload(u) {
  const sent = Number((await db.query('select count(*) from hints where from_id=$1', [u.id])).rows[0].count);
  return {
    user: {
      id: Number(u.id),
      subUntil: u.sub_until, subPlan: u.sub_plan,
      subDays: u.sub_until ? Math.max(0, Math.ceil((new Date(u.sub_until) - Date.now()) / 864e5)) : 0,
      favorites: u.favorites, freeCards: u.free_cards, hintsUsed: sent, botStarted: u.bot_started,
    },
    partner: await partnerOf(u),
    hints: await hintsFor(u),
    freeHints: await freeHintsLimit(),
  };
}

/* ---------- обработчики ---------- */
async function health() {
  const out = { ok: true, version: VERSION };
  try { await db.query('select 1'); out.db = 'ok'; } catch (e) { out.ok = false; out.db = String(e.message); }
  try { const j = await botInfo(); out.bot = j.ok ? '@' + j.result.username : 'token rejected'; if (!j.ok) out.ok = false; }
  catch { out.ok = false; out.bot = 'telegram unreachable'; }
  return out;
}

function deployStatus() {
  const read = (f) => { try { return fs.readFileSync('/status/' + f, 'utf8'); } catch { return ''; } };
  let st = {}; try { st = JSON.parse(read('status.json') || '{}'); } catch { /* ignore */ }
  const log = read('deploy.log').split('\n').filter((l) => !/PASSWORD|TOKEN|SECRET/i.test(l)).slice(-60).join('\n');
  return { running: VERSION, ...st, log };
}

const routes = {
  /** Вход из приложения: создаём/обновляем пользователя, отдаём всё, что ему нужно */
  async 'POST /api/auth'(b) {
    const tg = verifyInitData(b.initData);
    if (!tg) throw new HttpError(401, 'bad initData');
    const s = b.state || {};
    const r = await db.query(`
      insert into users (id, first_name, last_name, username, photo_url, lang, cards_opened, favorites, free_cards)
      values ($1,$2,$3,$4,$5,$6, coalesce($7,0), $8, $9)
      on conflict (id) do update set
        first_name = excluded.first_name, last_name = excluded.last_name, username = excluded.username,
        photo_url = excluded.photo_url, lang = excluded.lang,
        visits = users.visits + (case when users.last_seen < now() - interval '30 minutes' then 1 else 0 end),
        last_seen = now(),
        cards_opened = greatest(users.cards_opened, coalesce($7, 0)),
        favorites = coalesce(users.favorites, excluded.favorites),
        free_cards = coalesce(users.free_cards, excluded.free_cards)
      returning *`,
      [tg.id, tg.first_name ?? null, tg.last_name ?? null, tg.username ?? null, tg.photo_url ?? null, tg.language_code ?? null,
       int(s.cardsOpened), JSON.stringify(idList(s.favorites) ?? []), JSON.stringify(idList(s.freeCards, 50) ?? [])]);
    return payload(r.rows[0]);
  },

  /** Избранное и открытые бесплатные карточки */
  async 'POST /api/me'(b) {
    const u = await me(b);
    const fav = idList(b.favorites), free = idList(b.freeCards, 50);
    await db.query(`update users set
      favorites = coalesce($2, favorites),
      free_cards = coalesce($3, free_cards),
      cards_opened = greatest(cards_opened, coalesce(jsonb_array_length($3::jsonb), 0)),
      bot_started = bot_started or $4
      where id = $1`, [u.id, fav && JSON.stringify(fav), free && JSON.stringify(free), b.botStarted === true]);
    return { ok: true };
  },

  async 'GET /api/content'() { return getContent(); },

  /** Заметка от пользователя — в очередь на проверку в админке */
  async 'POST /api/notes'(b) {
    const u = await me(b);
    const text = str(b.text, 400);
    if (text.length < 3) throw new HttpError(400, 'Слишком короткая заметка');
    await updateContent(({ content }) => {
      const c = content || {};
      const pending = Array.isArray(c.notesPending) ? c.notesPending : [];
      if (pending.filter((n) => n.authorId === Number(u.id)).length >= 5) throw new HttpError(429, 'Уже есть 5 заметок на проверке');
      pending.push({ id: code('p'), author: str(b.author, 60) || firstName(u), authorId: Number(u.id), text, contact: str(b.contact, 80) });
      return { content: { ...c, notesPending: pending } };
    });
    return { ok: true };
  },

  /* ----- пара ----- */
  async 'POST /api/pair/invite'(b) {
    const u = await me(b);
    if (u.partner_status === 'linked') throw new HttpError(409, 'Вы уже в паре');
    const c = code('p');
    await db.query('insert into pair_invites (code, inviter_id) values ($1,$2)', [c, u.id]);
    await db.query(`update users set partner_status = 'invited' where id = $1 and partner_status is distinct from 'linked'`, [u.id]);
    return { code: c, link: appLink(c) };
  },
  async 'POST /api/pair/info'(b) {
    const u = await me(b);
    const inv = (await db.query(`select i.*, x.first_name, x.last_name, x.username, x.photo_url, x.partner_id, x.partner_status
      from pair_invites i join users x on x.id = i.inviter_id where i.code = $1`, [str(b.code, 40)])).rows[0];
    if (!inv) throw new HttpError(404, 'Приглашение не найдено');
    return {
      inviter: { id: Number(inv.inviter_id), name: firstName(inv), photo: inv.photo_url || null },
      self: String(inv.inviter_id) === String(u.id),
      alreadyPair: String(u.partner_id) === String(inv.inviter_id) && u.partner_status === 'linked',
      inviterTaken: inv.partner_status === 'linked' && String(inv.partner_id) !== String(u.id),
    };
  },
  async 'POST /api/pair/accept'(b) {
    const u = await me(b);
    const inv = (await db.query('select * from pair_invites where code = $1', [str(b.code, 40)])).rows[0];
    if (!inv) throw new HttpError(404, 'Приглашение не найдено');
    if (String(inv.inviter_id) === String(u.id)) throw new HttpError(400, 'Это ваше собственное приглашение');
    const client = await db.connect();
    let inviter;
    try {
      await client.query('begin');
      const rows = (await client.query('select * from users where id = any($1) for update', [[inv.inviter_id, u.id]])).rows;
      inviter = rows.find((x) => String(x.id) === String(inv.inviter_id));
      const self = rows.find((x) => String(x.id) === String(u.id));
      const busy = (x, other) => x.partner_status === 'linked' && x.partner_id && String(x.partner_id) !== String(other);
      if (busy(inviter, u.id)) throw new HttpError(409, `${firstName(inviter)} уже в паре с другим человеком`);
      if (busy(self, inviter.id)) throw new HttpError(409, 'Вы уже в паре. Сначала отвяжите партнёра в профиле');
      await client.query(`update users set partner_id = $2, partner_status = 'linked' where id = $1`, [u.id, inviter.id]);
      await client.query(`update users set partner_id = $2, partner_status = 'linked' where id = $1`, [inviter.id, u.id]);
      await client.query('update pair_invites set used_by = $2, used_at = now() where code = $1', [inv.code, u.id]);
      await client.query('commit');
    } catch (e) { await client.query('rollback'); throw e; } finally { client.release(); }
    notify(inviter.id, `${firstName(u)} принял(а) приглашение — теперь вы пара в To Date! Намёки будут приходить прямо сюда.`, { text: 'Открыть To Date', url: appLink('') });
    return payload((await db.query('select * from users where id=$1', [u.id])).rows[0]);
  },
  async 'POST /api/pair/unlink'(b) {
    const u = await me(b);
    await db.query(`update users set partner_id = null, partner_status = null where id = $1 or (id = $2 and partner_id = $1)`, [u.id, u.partner_id]);
    return payload((await db.query('select * from users where id=$1', [u.id])).rows[0]);
  },

  /* ----- намёки ----- */
  async 'POST /api/hints'(b) {
    const u = await me(b);
    const ideaId = str(b.ideaId, 64);
    if (!/^[\w-]{1,64}$/.test(ideaId)) throw new HttpError(400, 'bad idea');
    if (!subActive(u)) {
      const sent = Number((await db.query('select count(*) from hints where from_id=$1', [u.id])).rows[0].count);
      if (sent >= (await freeHintsLimit())) throw new HttpError(402, 'Бесплатные намёки закончились');
    }
    const fromName = str(b.fromName, 60) || firstName(u);
    const title = str(b.ideaTitle, 120);
    const c = code('h');
    const partnerId = u.partner_status === 'linked' ? u.partner_id : null;
    await db.query('insert into hints (code, from_id, to_id, idea_id, from_name) values ($1,$2,$3,$4,$5)', [c, u.id, partnerId, ideaId, fromName]);
    let delivered = false;
    if (partnerId) {
      delivered = await notify(partnerId, `${fromName} намекает на свидание${title ? `: ${title}` : ''}.\n\nВнутри подробности и секретное задание, которое видите только вы.`, { text: 'Открыть намёк', url: appLink(c) });
    }
    const p = await payload(u);
    return { ...p, hint: p.hints.find((h) => h.id === c), link: appLink(c), delivered };
  },
  /** Человек открыл ссылку-намёк: если намёк ещё ничей — он адресован ему */
  async 'POST /api/hints/open'(b) {
    const u = await me(b);
    const h = (await db.query('select * from hints where code=$1', [str(b.code, 40)])).rows[0];
    if (!h) throw new HttpError(404, 'Намёк не найден');
    const mine = String(h.from_id) === String(u.id);
    if (!mine && !h.to_id) {
      await db.query('update hints set to_id = $2 where id = $1 and to_id is null', [h.id, u.id]);
      // оба без пары — связываем: так и обещано в приглашении
      const from = (await db.query('select * from users where id=$1', [h.from_id])).rows[0];
      if (from && !from.partner_id && !u.partner_id) {
        await db.query(`update users set partner_id = $2, partner_status = 'linked' where id = $1`, [u.id, from.id]);
        await db.query(`update users set partner_id = $2, partner_status = 'linked' where id = $1`, [from.id, u.id]);
        notify(from.id, `${firstName(u)} открыл(а) ваш намёк — теперь вы пара в To Date.`, { text: 'Открыть To Date', url: appLink('') });
      }
    } else if (!mine && String(h.to_id) !== String(u.id)) {
      throw new HttpError(403, 'Этот намёк адресован другому человеку');
    }
    const p = await payload((await db.query('select * from users where id=$1', [u.id])).rows[0]);
    return { ...p, hintId: h.code };
  },
  async 'POST /api/hints/heard'(b) {
    const u = await me(b);
    const r = await db.query(`update hints set status = 'heard', heard_at = now() where code = $1 and to_id = $2 and status <> 'heard' returning *`, [str(b.code, 40), u.id]);
    if (r.rowCount) notify(r.rows[0].from_id, `${firstName(u)} услышал(а) ваш намёк 💌`, { text: 'Мои намёки', url: appLink('') });
    return payload(u);
  },

  /** Демо-покупка (до подключения оплаты на внешнем сайте) */
  async 'POST /api/sub/demo'(b) {
    const u = await me(b);
    const days = Number(b.days);
    if (![7, 30, 90].includes(days)) throw new HttpError(400, 'bad days');
    const r = await db.query(`update users set
        sub_until = greatest(coalesce(sub_until, now()), now()) + make_interval(days => $2),
        sub_plan = $3, sub_source = 'demo'
      where id = $1 returning *`, [u.id, days, `${days} дн.`]);
    return payload(r.rows[0]);
  },
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (await handleAdmin(req, res, url, { json, body, ip: clientIp(req) })) return;
    if (url.pathname === '/health') { const h = await health(); return json(res, h.ok ? 200 : 503, h); }
    if (url.pathname === '/deploy-status') return json(res, 200, deployStatus());
    if (url.pathname === '/tg/hook' && req.method === 'POST') {
      if (req.headers['x-telegram-bot-api-secret-token'] !== HOOK_SECRET) return json(res, 403, { error: 'forbidden' });
      const u = await body(req, 100000);
      json(res, 200, { ok: true });
      handleUpdate(u).catch((e) => console.error('update', e));
      return;
    }
    const fn = routes[`${req.method} ${url.pathname}`];
    if (!fn) return json(res, 404, { error: 'not found' });
    json(res, 200, await fn(req.method === 'POST' ? await body(req) : {}));
  } catch (e) {
    if (e instanceof HttpError) return json(res, e.code, { error: e.message });
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'server error' });
  }
});

for (let i = 0; ; i++) {
  try { await migrate(); break; }
  catch (e) { if (i > 20) throw e; console.log('waiting for db…'); await new Promise((r) => setTimeout(r, 2000)); }
}
server.listen(3000, () => console.log('todate api', VERSION));
startBot().catch((e) => console.error('bot', e));
