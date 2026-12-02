// База: подключение и схема (создаётся/дополняется при каждом запуске)
import pg from 'pg';
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

export async function migrate() {
  await db.query(`
    create table if not exists users (
      id            bigint primary key,
      first_name    text,
      last_name     text,
      username      text,
      photo_url     text,
      lang          text,
      created_at    timestamptz not null default now(),
      last_seen     timestamptz not null default now(),
      visits        int not null default 1,
      sub_plan      text,
      sub_until     timestamptz,
      sub_source    text,
      hints_used    int not null default 0,
      cards_opened  int not null default 0,
      partner_id    bigint,
      partner_status text
    );
    alter table users add column if not exists favorites jsonb;
    alter table users add column if not exists free_cards jsonb;
    alter table users add column if not exists bot_started boolean not null default false;
    create index if not exists users_last_seen on users (last_seen desc);

    create table if not exists settings (key text primary key, value text not null);
    create table if not exists admin_sessions (
      token text primary key,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null
    );

    create table if not exists pair_invites (
      code       text primary key,
      inviter_id bigint not null,
      created_at timestamptz not null default now(),
      used_by    bigint,
      used_at    timestamptz
    );

    create table if not exists hints (
      id         bigserial primary key,
      code       text unique not null,
      from_id    bigint not null,
      to_id      bigint,
      idea_id    text not null,
      from_name  text,
      status     text not null default 'sent',
      created_at timestamptz not null default now(),
      heard_at   timestamptz
    );
    create index if not exists hints_from on hints (from_id, created_at desc);
    create index if not exists hints_to on hints (to_id, created_at desc);
  `);
}

export const getSetting = async (k) => (await db.query('select value from settings where key=$1', [k])).rows[0]?.value ?? null;
export const setSetting = (k, v) => db.query('insert into settings (key, value) values ($1,$2) on conflict (key) do update set value = excluded.value', [k, v]);
