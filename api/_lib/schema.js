// Bảng dữ liệu tài khoản và tiến độ. ensureSchema chạy một lần khi máy chủ khởi động; chạy lại không đổi gì.
// Tên bảng / cột tài khoản phải khớp auth.js.
export const SCHEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null unique, email_verified boolean not null default false,
  image text, username text unique, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users (id) on delete cascade, token text not null unique, expires_at timestamptz not null,
  ip_address text, user_agent text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists sessions_user_idx on sessions (user_id);
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users (id) on delete cascade, account_id text not null, provider_id text not null,
  access_token text, refresh_token text, id_token text, access_token_expires_at timestamptz, refresh_token_expires_at timestamptz, scope text,
  password text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists accounts_user_idx on accounts (user_id);
create table if not exists verifications (
  id uuid primary key default gen_random_uuid(), identifier text not null, value text not null, expires_at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists verifications_identifier_idx on verifications (identifier);
create table if not exists attempts (key text primary key, started bigint not null, n integer not null);
create table if not exists learners (
  user_id uuid primary key references users (id) on delete cascade, rev bigint not null default 0, settings jsonb, settings_at bigint not null default 0, settings_rev bigint not null default 0);
alter table learners add column if not exists epoch integer not null default 0;
alter table learners add column if not exists settings_ats jsonb;
create table if not exists learner_items (
  user_id uuid not null references users (id) on delete cascade, item_id text not null, data jsonb, at bigint not null, rev bigint not null, primary key (user_id, item_id));
create index if not exists learner_items_rev_idx on learner_items (user_id, rev);
create table if not exists learner_days (
  user_id uuid not null references users (id) on delete cascade, day text not null, device text not null, n integer not null, a integer not null, rev bigint not null, primary key (user_id, day, device));
create index if not exists learner_days_rev_idx on learner_days (user_id, rev);
`;

// Khoá để hai máy chủ khởi động cùng lúc không tạo bảng chồng nhau.
export async function ensureSchema(pool) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select pg_advisory_xact_lock(720431)");
    const { rows } = await c.query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'learners' and column_name = 'settings_ats'");
    if (!rows.length) for (const sql of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await c.query(sql);
    await c.query("commit");
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}
