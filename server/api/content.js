// Контент приложения (карточки, маршруты, афиша, заметки, лимиты, цены) — правки админа поверх встроенных данных.
// Хранится одной записью; картинки из правок выносятся в файлы /uploads.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { db, getSetting, setSetting } from './db.js';

const UPLOADS = '/uploads';
const DATA_IMG = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;
const MAGIC = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff], webp: [0x52, 0x49, 0x46, 0x46] };
const EXT = { png: 'png', jpeg: 'jpg', webp: 'webp' };

function saveImage(str) {
  const m = DATA_IMG.exec(str);
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 6 * 1024 * 1024 || !MAGIC[m[1]].every((b, i) => buf[i] === b)) return '';
  const name = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32) + '.' + EXT[m[1]];
  const file = `${UPLOADS}/${name}`;
  if (!fs.existsSync(file)) fs.writeFileSync(file, buf);
  return `/uploads/${name}`;
}
/** Заменяет все data:image в объекте на ссылки на файлы */
function extractImages(v) {
  if (typeof v === 'string') { if (!v.startsWith('data:')) return v; const r = saveImage(v); return r ?? ''; }
  if (Array.isArray(v)) return v.map(extractImages);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, extractImages(x)]));
  return v;
}

export async function getContent() {
  const [c, rev] = await Promise.all([getSetting('content'), getSetting('content_rev')]);
  return { content: c ? JSON.parse(c) : null, rev: Number(rev || 0) };
}

let lock = Promise.resolve();
/** Атомарно меняет контент: fn получает текущий и возвращает новый */
export function updateContent(fn) {
  const run = lock.then(async () => {
    const cur = await getContent();
    const next = await fn(cur);
    if (!next) return cur;
    const content = extractImages(next.content);
    const rev = cur.rev + 1;
    await setSetting('content', JSON.stringify(content));
    await setSetting('content_rev', String(rev));
    return { content, rev };
  });
  lock = run.catch(() => {});
  return run;
}

/** Сколько бесплатных намёков — из настроек админки */
export async function freeHintsLimit() {
  const { content } = await getContent();
  const n = content?.freeHints;
  return typeof n === 'number' ? Math.max(0, Math.min(20, n)) : 2;
}

export { db };
