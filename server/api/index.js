// API To Date. Пока только проверка здоровья: база и бот.
import http from 'node:http';
import pg from 'pg';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const VERSION = process.env.APP_VERSION || 'dev';

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

async function health() {
  const out = { ok: true, version: VERSION };
  try { await db.query('select 1'); out.db = 'ok'; } catch (e) { out.ok = false; out.db = String(e.message); }
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/getMe`, { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    out.bot = j.ok ? '@' + j.result.username : 'token rejected';
    if (!j.ok) out.ok = false;
  } catch (e) { out.ok = false; out.bot = 'telegram unreachable'; }
  return out;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') { const h = await health(); return json(res, h.ok ? 200 : 503, h); }
  json(res, 404, { error: 'not found' });
}).listen(3000, () => console.log('todate api', VERSION));
