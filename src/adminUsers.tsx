/* Пользователи и статистика — данные с сервера (нужен вход в браузерную админку) */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppCtx } from './App';
import { api, type AdminStats, type AdminUser } from './api';
import { SectionTitle, Shell, Tag, useDesk } from './adminUi';

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fmtShort = (d: string) => { const x = new Date(d); return x.toLocaleDateString('ru-RU', x.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' }); };
const fmtDateTime = (d?: string | null) => (d ? new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
function ago(d: string) {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 2) return 'только что';
  if (m < 60) return `${m} мин назад`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ч назад`;
  const dd = Math.round(h / 24);
  return dd < 30 ? `${dd} дн назад` : fmtDate(d);
}
export const userName = (u: AdminUser) => [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.username ? `@${u.username}` : `ID ${u.id}`);
type SubKey = 'sub' | 'expired' | 'nosub';
function subOf(u: AdminUser): { key: SubKey; days: number } {
  if (u.sub_until && new Date(u.sub_until).getTime() > Date.now()) return { key: 'sub', days: Math.ceil((new Date(u.sub_until).getTime() - Date.now()) / 864e5) };
  return { key: u.sub_until ? 'expired' : 'nosub', days: 0 };
}
function SubTag({ u }: { u: AdminUser }) {
  const s = subOf(u);
  if (s.key === 'sub') return <Tag tone="green">активна · {s.days} дн.</Tag>;
  if (s.key === 'expired') return <Tag tone="amber">истекла {fmtDate(u.sub_until)}</Tag>;
  return <Tag>нет</Tag>;
}
const SOURCE: Record<string, string> = { demo: 'демо-покупка в приложении', admin: 'выдана в админке', stars: 'оплата' };
const partnerText = (u: AdminUser) => (u.partner_status === 'linked' ? (u.partner_name || `ID ${u.partner_id}`) : u.partner_status === 'invited' ? 'пригласил(а)' : '—');

function Avatar({ u, size = 34 }: { u: AdminUser; size?: number }) {
  const [bad, setBad] = useState(false);
  const letter = (u.first_name || u.username || '?').trim().charAt(0).toUpperCase();
  const ok = !bad && typeof u.photo_url === 'string' && u.photo_url.startsWith('https://');
  return (
    <span className="adm-ava" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {ok ? <img src={u.photo_url!} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : letter}
    </span>
  );
}

/** Загрузка данных с сервера; null — нет входа */
export function useAdminData(on: boolean) {
  const [data, setData] = useState<{ stats: AdminStats; users: AdminUser[] } | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    if (!on) return;
    api.adminOverview().then((d) => { setData(d); setErr(''); }).catch((e: Error) => setErr(e.message));
  }, [on]);
  useEffect(() => {
    load();
    const t = window.setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => window.clearInterval(t);
  }, [load]);
  return { data, err, load, setData };
}

export function NeedLogin({ ctx, title }: { ctx: AppCtx; title: string }) {
  return (
    <Shell ctx={ctx} title={title} narrow={560}>
      <div className="plate" style={{ padding: 20, fontSize: 14, lineHeight: '20px' }}>
        Эти данные хранятся на сервере. Войдите в админку по паролю: <a href="/admin">открыть вход</a>.
      </div>
    </Shell>
  );
}

/** Плитки со статистикой: пользователи и намёки */
export function StatTiles({ stats }: { stats: AdminStats }) {
  const items: [number, string][] = [
    [stats.total, 'всего пользователей'], [stats.new7, 'новых за 7 дней'], [stats.active1, 'заходили за сутки'], [stats.active7, 'заходили за неделю'],
    [stats.subs, 'с активной подпиской'], [stats.paired, 'в паре с партнёром'], [stats.hints, 'намёков отправлено'], [stats.hints_heard, 'намёков услышано'],
  ];
  return (
    <div className="adm-tiles">
      {items.map(([n, t]) => (
        <div key={t} className="plate" style={{ padding: '18px 20px' }}>
          <div className="h2" style={{ margin: 0 }}>{n ?? 0}</div>
          <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 6 }}>{t}</div>
        </div>
      ))}
    </div>
  );
}

type Filter = 'all' | SubKey | 'paired';
const FILTERS: [Filter, string][] = [['all', 'Все'], ['sub', 'С подпиской'], ['nosub', 'Без подписки'], ['expired', 'Подписка истекла'], ['paired', 'В паре']];
type SortKey = 'name' | 'sub' | 'created_at' | 'last_seen' | 'visits' | 'cards_opened' | 'hints_used';
const COLS: [SortKey | null, string][] = [['name', 'Пользователь'], ['sub', 'Подписка'], ['created_at', 'Регистрация'], ['last_seen', 'Был в приложении'], ['visits', 'Заходов'], ['cards_opened', 'Карточек'], ['hints_used', 'Намёков'], [null, 'Партнёр']];

export function UsersPage({ ctx }: { ctx: AppCtx }) {
  const desk = useDesk();
  const { data, err, load, setData } = useAdminData(ctx.adminSession);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<{ k: SortKey; asc: boolean }>({ k: 'last_seen', asc: false });
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  const list = useMemo(() => {
    if (!data) return [];
    const s = q.trim().toLowerCase().replace(/^@/, '');
    const val = (u: AdminUser): number | string => {
      switch (sort.k) {
        case 'name': return userName(u).toLowerCase();
        case 'sub': { const x = subOf(u); return (x.key === 'sub' ? 2e13 : x.key === 'expired' ? 1e13 : 0) + (u.sub_until ? new Date(u.sub_until).getTime() : 0); }
        case 'created_at': case 'last_seen': return new Date(u[sort.k]).getTime();
        default: return Number(u[sort.k]) || 0;
      }
    };
    return data.users
      .filter((u) => (filter === 'all' ? true : filter === 'paired' ? u.partner_status === 'linked' : subOf(u).key === filter))
      .filter((u) => !s || [u.first_name, u.last_name, u.username, String(u.id)].some((v) => v && v.toLowerCase().includes(s)))
      .sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.asc ? 1 : -1); });
  }, [data, q, filter, sort]);

  if (!ctx.adminSession) return <NeedLogin ctx={ctx} title="Пользователи" />;
  const user = open ? data?.users.find((u) => String(u.id) === open) : undefined;
  const give = async (u: AdminUser, days: number, plan?: string) => {
    try {
      const r = await api.adminSetSub(u.id, days, plan);
      setData((d) => (d ? { ...d, users: d.users.map((x) => (String(x.id) === String(u.id) ? r.user : x)) } : d));
      ctx.toast(days ? `Подписка продлена на ${days} дн.` : 'Подписка отменена');
      load();
    } catch (e) { ctx.toast((e as Error).message); }
  };

  return (
    <Shell ctx={ctx} title="Пользователи" back={!desk}
      sub="Все, кто открывал приложение в Telegram. Нажмите на строку, чтобы выдать или отменить подписку."
      actions={<button className="btn-ghost" onClick={() => { load(); ctx.toast('Обновлено'); }}>Обновить</button>}>
      {err && <div className="plate" style={{ padding: 14, color: '#C23B3B', fontSize: 13, marginBottom: 16 }}>{err}</div>}
      {!data ? <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Загружаем…</p> : (<>
        <StatTiles stats={data.stats} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', margin: '24px 0 12px' }}>
          <input className="input" type="search" placeholder="Поиск: имя, @username, ID" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
          {FILTERS.map(([k, label]) => (
            <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
        <div className="plate" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="adm-table">
              <thead><tr>
                {COLS.map(([k, label]) => (
                  <th key={label} onClick={k ? () => setSort((s) => (s.k === k ? { k, asc: !s.asc } : { k, asc: k === 'name' })) : undefined} style={{ cursor: k ? 'pointer' : 'default' }}>
                    {label}{k && sort.k === k ? (sort.asc ? ' ↑' : ' ↓') : ''}
                  </th>
                ))}
              </tr></thead>
              <tbody>
                {list.map((u) => (
                  <tr key={String(u.id)} onClick={() => setOpen(String(u.id))}>
                    <td><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar u={u} />
                      <span><b style={{ display: 'block', fontWeight: 600 }}>{userName(u)}</b><span style={{ fontSize: 12, color: 'var(--text-2)' }}>{u.username ? `@${u.username}` : `ID ${u.id}`}</span></span></span></td>
                    <td><SubTag u={u} /></td>
                    <td>{fmtShort(u.created_at)}</td>
                    <td title={fmtDateTime(u.last_seen)}>{ago(u.last_seen)}</td>
                    <td>{u.visits}</td>
                    <td>{u.cards_opened}</td>
                    <td>{u.hints_used}</td>
                    <td>{partnerText(u)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length === 0 && <div style={{ padding: 32, textAlign: 'center', fontSize: 13, color: 'var(--text-2)' }}>
            {data.users.length ? 'Никого не нашлось по этому фильтру.' : 'Пока никого. Пользователи появятся, когда откроют приложение в Telegram.'}
          </div>}
        </div>
      </>)}

      {user && (
        <div className="adm-drawer-bg" onClick={() => setOpen(null)} role="dialog" aria-modal="true" aria-label={userName(user)}>
          <div className="adm-drawer" onClick={(e) => e.stopPropagation()}>
            <button className="adm-drawer-x" aria-label="Закрыть" onClick={() => setOpen(null)}>×</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar u={user} size={56} />
              <div><div className="h3" style={{ margin: 0 }}>{userName(user)}</div><div style={{ fontSize: 12, color: 'var(--text-2)' }}>ID {String(user.id)}</div></div>
            </div>
            <dl className="adm-kv">
              <dt>Telegram</dt><dd>{user.username ? <a href={`https://t.me/${encodeURIComponent(user.username)}`} target="_blank" rel="noopener noreferrer">@{user.username}</a> : '—'}</dd>
              <dt>Подписка</dt><dd><SubTag u={user} />{user.sub_until && <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>до {fmtDate(user.sub_until)}</div>}</dd>
              <dt>Тариф</dt><dd>{user.sub_plan || '—'}</dd>
              <dt>Откуда</dt><dd>{(user.sub_source && SOURCE[user.sub_source]) || user.sub_source || '—'}</dd>
              <dt>Регистрация</dt><dd>{fmtDateTime(user.created_at)}</dd>
              <dt>Был в приложении</dt><dd>{fmtDateTime(user.last_seen)}</dd>
              <dt>Заходов</dt><dd>{user.visits}</dd>
              <dt>Открыл карточек</dt><dd>{user.cards_opened}</dd>
              <dt>Отправил намёков</dt><dd>{user.hints_used}</dd>
              <dt>Партнёр</dt><dd>{partnerText(user)}</dd>
              <dt>Бот может писать</dt><dd>{user.bot_started ? 'да' : 'нет'}</dd>
            </dl>
            <SectionTitle>Подписка</SectionTitle>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="btn-primary adm-sm" onClick={() => give(user, 7, 'Неделя')}>+ 7 дней</button>
              <button className="btn-primary adm-sm" onClick={() => give(user, 30, 'Месяц')}>+ 30 дней</button>
              <button className="btn-primary adm-sm" onClick={() => give(user, 90, '3 месяца')}>+ 90 дней</button>
              {subOf(user).key === 'sub' && <button className="btn-ghost adm-sm" style={{ color: '#C23B3B' }} onClick={() => { if (window.confirm(`Отменить подписку у ${userName(user)}?`)) void give(user, 0); }}>Отменить</button>}
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 10 }}>Пользователь увидит изменения при следующем открытии приложения.</p>
          </div>
        </div>
      )}
    </Shell>
  );
}
