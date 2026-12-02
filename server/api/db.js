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
    create index if not exists users_last_seen on users (last_seen desc);
    create table if not exists settings (key text primary key, value text not null);
    create table if not exists admin_sessions (
      token text primary key,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null
    );
  `);
}
