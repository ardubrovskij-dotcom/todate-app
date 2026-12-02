/* Связь с сервером To Date. Пользователя сервер узнаёт по подписи Telegram (initData), поэтому
   личные запросы работают только внутри Telegram. Вне Telegram (браузер) приложение живёт на локальных данных,
   а контент (карточки, маршруты, афиша) читает с сервера всегда. */
import { tgInitData } from './telegram';
import type { Hint } from './App';
import type { AdminState } from './store';

const SERVER = 'https://193-200-74-233.sslip.io';
/** Приложение раздаёт сам сервер — запросы идут на тот же адрес. Со старого адреса (GitHub Pages) — на сервер */
export const API_BASE = typeof window !== 'undefined' && /github\.io$|^localhost$|^127\./.test(window.location.hostname) ? SERVER : '';
/** Сервер отдаёт загруженные в админке картинки как /uploads/… — превращаем в полный адрес */
export const uploadUrl = (p: string) => API_BASE + p;

export interface ServerUser {
  id: number; subUntil: string | null; subPlan: string | null; subDays: number;
  favorites: string[] | null; freeCards: string[] | null; hintsUsed: number; botStarted: boolean;
}
export interface ServerPartner { id: number; name: string; photo: string | null }
export interface ServerState { user: ServerUser; partner: ServerPartner | null; hints: Hint[]; freeHints: number }

export interface AdminUser {
  id: string | number; first_name: string | null; last_name: string | null; username: string | null; photo_url: string | null; lang: string | null;
  created_at: string; last_seen: string; visits: number; sub_plan: string | null; sub_until: string | null; sub_source: string | null;
  hints_used: number; cards_opened: number; partner_id: string | null; partner_status: string | null; partner_name: string | null; bot_started: boolean;
}
export interface AdminStats {
  total: number; new7: number; active1: number; active7: number; subs: number; subs_demo: number; paired: number;
  hints: number; hints_heard: number; hints7: number; hints_unclaimed: number;
}

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

async function call<T>(method: 'GET' | 'POST' | 'PUT', path: string, data?: object, opts: { auth?: boolean; timeout?: number } = {}): Promise<T> {
  const auth = opts.auth ?? true;
  const initData = tgInitData();
  if (auth && !initData) throw new ApiError(0, 'Откройте To Date в Telegram');
  let r: Response;
  try {
    r = await fetch(API_BASE + path, {
      method,
      headers: data ? { 'Content-Type': 'application/json' } : undefined,
      body: data ? JSON.stringify(auth ? { initData, ...data } : data) : undefined,
      credentials: 'same-origin',
      signal: AbortSignal.timeout(opts.timeout ?? 15000),
    });
  } catch {
    throw new ApiError(0, 'Нет связи с сервером. Проверьте интернет');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, (j as { error?: string }).error || `Ошибка ${r.status}`);
  return j as T;
}

/** Есть ли у нас пользователь Telegram, от имени которого можно ходить на сервер */
export const canSync = () => !!tgInitData();

export const api = {
  sync: (state: { favorites: string[]; freeCards: string[]; cardsOpened: number }) => call<ServerState>('POST', '/api/auth', { state }),
  saveMe: (d: { favorites?: string[]; freeCards?: string[]; botStarted?: boolean }) => call<{ ok: true }>('POST', '/api/me', d),

  pairInvite: () => call<{ code: string; link: string }>('POST', '/api/pair/invite', {}),
  pairInfo: (code: string) => call<{ inviter: ServerPartner; self: boolean; alreadyPair: boolean; inviterTaken: boolean }>('POST', '/api/pair/info', { code }),
  pairAccept: (code: string) => call<ServerState>('POST', '/api/pair/accept', { code }),
  pairUnlink: () => call<ServerState>('POST', '/api/pair/unlink', {}),

  sendHint: (ideaId: string, ideaTitle: string, fromName: string) =>
    call<ServerState & { hint: Hint; link: string; delivered: boolean }>('POST', '/api/hints', { ideaId, ideaTitle, fromName }),
  openHint: (code: string) => call<ServerState & { hintId: string }>('POST', '/api/hints/open', { code }),
  heardHint: (code: string) => call<ServerState>('POST', '/api/hints/heard', { code }),

  submitNote: (n: { author: string; text: string; contact: string }) => call<{ ok: true }>('POST', '/api/notes', n),
  buyDemo: (days: number) => call<ServerState>('POST', '/api/sub/demo', { days }),

  /* контент — без входа */
  content: () => call<{ content: AdminState | null; rev: number }>('GET', '/api/content', undefined, { auth: false, timeout: 4000 }),
  /* админ — по cookie сессии из браузерной админки (тот же адрес) */
  adminState: () => call<{ hasPassword: boolean; authed: boolean }>('GET', '/admin/api/state', undefined, { auth: false, timeout: 4000 }),
  adminOverview: () => call<{ stats: AdminStats; users: AdminUser[] }>('GET', '/admin/api/overview', undefined, { auth: false }),
  adminSetSub: (id: string | number, days: number, plan?: string) =>
    call<{ user: AdminUser }>('POST', `/admin/api/users/${id}/sub`, { days, plan }, { auth: false }),
  adminLogout: () => call<{ ok: true }>('POST', '/admin/api/logout', {}, { auth: false }),
  saveContent: (content: AdminState, baseRev: number) =>
    call<{ content: AdminState; rev: number }>('PUT', '/admin/api/content', { content, baseRev }, { auth: false, timeout: 60000 }),
};
