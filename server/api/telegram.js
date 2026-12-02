// Проверка подписи Telegram (initData) — так сервер узнаёт пользователя без паролей
import crypto from 'node:crypto';
const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const SECRET = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();

/** Возвращает пользователя Telegram или null, если подпись не сошлась или данные старше суток */
export function verifyInitData(initData) {
  if (!initData || typeof initData !== 'string' || initData.length > 4096) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const calc = crypto.createHmac('sha256', SECRET).update(check).digest('hex');
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const age = Date.now() / 1000 - Number(p.get('auth_date') || 0);
  if (!(age < 86400)) return null;
  try { const u = JSON.parse(p.get('user') || 'null'); return u && u.id ? u : null; } catch { return null; }
}

export async function botInfo() {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/getMe`, { signal: AbortSignal.timeout(8000) });
  return r.json();
}
