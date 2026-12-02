// Бот: отправка сообщений и приём /start через вебхук
import crypto from 'node:crypto';
import { db } from './db.js';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const DOMAIN = process.env.API_DOMAIN || '';
export const HOOK_SECRET = crypto.createHash('sha256').update('hook:' + TOKEN).digest('hex').slice(0, 48);
let username = process.env.BOT_USERNAME || '';

export async function tg(method, payload) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(10000),
    });
    return await r.json();
  } catch (e) { return { ok: false, description: String(e.message) }; }
}

export const botName = () => username;
/** Ссылка, которая открывает мини-приложение с параметром */
export const appLink = (param = '') => (username ? `https://t.me/${username}?startapp=${param}` : '');

/** Сообщение пользователю с кнопкой. Если человек ещё не запускал бота, Telegram откажет — вернём false */
export async function notify(chatId, text, button) {
  const reply_markup = button ? { inline_keyboard: [[{ text: button.text, url: button.url }]] } : undefined;
  const r = await tg('sendMessage', { chat_id: chatId, text, reply_markup, link_preview_options: { is_disabled: true } });
  if (!r.ok) console.log('notify failed', chatId, r.description);
  return !!r.ok;
}

export async function startBot() {
  const me = await tg('getMe', {});
  if (me.ok) username = me.result.username;
  if (DOMAIN && !DOMAIN.startsWith(':')) {
    const r = await tg('setWebhook', { url: `https://${DOMAIN}/tg/hook`, secret_token: HOOK_SECRET, allowed_updates: ['message'] });
    console.log('webhook', r.ok ? 'ok' : r.description);
  }
  await tg('setMyCommands', { commands: [{ command: 'start', description: 'Открыть To Date' }] });
}

/** Входящее от Telegram: на /start отвечаем кнопкой, которая открывает приложение (с тем же параметром) */
export async function handleUpdate(u) {
  const m = u?.message;
  if (!m?.from?.id || m.chat?.type !== 'private') return;
  const f = m.from;
  await db.query(`insert into users (id, first_name, last_name, username, lang, bot_started)
    values ($1,$2,$3,$4,$5,true)
    on conflict (id) do update set bot_started = true`, [f.id, f.first_name ?? null, f.last_name ?? null, f.username ?? null, f.language_code ?? null]);
  const text = String(m.text || '');
  const payload = /^\/start\s+([A-Za-z0-9_-]{1,64})$/.exec(text)?.[1] || '';
  const greet = payload.startsWith('h')
    ? 'Вам намекнули на свидание! Откройте To Date — там идея и секретное задание, которое видите только вы.'
    : payload.startsWith('p')
      ? 'Вас пригласили в To Date. Откройте приложение и примите приглашение — будете парой.'
      : 'To Date — идеи для свиданий по Петербургу и намёки с секретными заданиями для двоих. Откройте приложение:';
  await notify(f.id, greet, { text: 'Открыть To Date', url: appLink(payload) });
}
