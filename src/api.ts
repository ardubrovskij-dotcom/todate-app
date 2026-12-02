/* Связь с сервером To Date. Работает только внутри Telegram: сервер узнаёт пользователя по подписи initData.
   Вне Telegram (браузер, превью) запросы не отправляются — приложение живёт на локальных данных. */
import { tgInitData } from './telegram';

export const API_BASE = 'https://193-200-74-233.sslip.io';

export interface ServerUser { id: number; subUntil: string | null; subPlan: string | null; subDays: number }
export interface SyncState { hintsUsed: number; cardsOpened: number; partnerStatus?: 'invited' | 'linked'; partnerTgId?: number }

async function post<T>(path: string, data: object): Promise<T | null> {
  const initData = tgInitData();
  if (!initData) return null;
  try {
    const r = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, ...data }),
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null; // нет сети / сервер недоступен — работаем дальше на локальных данных
  }
}

/** Отметиться на сервере и получить актуальный статус подписки */
export const syncUser = (state: SyncState) => post<{ user: ServerUser }>('/api/auth', { state }).then((r) => r?.user ?? null);

/** Демо-покупка подписки (до подключения Telegram Stars) */
export const buyDemo = (days: number) => post<{ user: ServerUser }>('/api/sub/demo', { days }).then((r) => r?.user ?? null);
