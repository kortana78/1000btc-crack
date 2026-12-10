-- 1000 BTC CRACK — Supabase/PostgreSQL schema
-- Run in Supabase SQL Editor, or `supabase db push` with this as a migration.
create table if not exists targets (
  id int primary key, puzzle int not null, reward_btc numeric not null default 0, address text default '',
  public_key text, interval_lo text not null, interval_hi text not null, bits int not null,
  pubkey_exposed boolean default false, balance_btc numeric, status text default 'UNKNOWN',
  verified boolean default false, verification_date date, source_refs text[] default '{}', notes text default '');
create table if not exists hypotheses (
  id text primary key, title text not null, workstream text not null, status text not null,
  evidence_label text not null, statement text not null);
create table if not exists tasks (
  id text primary key, title text not null, description text not null, assigned_agent text not null,
  priority text default 'MEDIUM', questions text[] default '{}', deliverables text[] default '{}',
  dependencies text[] default '{}', status text default 'BACKLOG', deadline date,
  related_reports text[] default '{}', created_at date default current_date);
create table if not exists reports (
  id text primary key, agent text not null, title text not null, task_id text, date date default current_date,
  summary text, body_md text, citations text[] default '{}', confidence int default 3,
  reproducibility text default '', limitations text default '', counterexamples text default '',
  next_steps text default '', evidence_label text default 'HYPOTHESIS', version int default 1, status text default 'SUBMITTED');
create table if not exists experiments (
  id text primary key, agent text, title text, hypothesis text, assumptions text default '', input_data text default '',
  code_ref text default '', expected text default '', actual text default '', environment text default '',
  runtime text default '', verification text default '', result text default 'INCONCLUSIVE', simulated boolean default true,
  date date default current_date, reproduction text default '');
create table if not exists findings (
  id text primary key, agent text, title text, claim text, evidence_label text default 'HYPOTHESIS',
  details_md text default '', citations text[] default '{}', created_at date default current_date);
create table if not exists sources (
  id int primary key, title text, author text, published date, url text, category text, accessed date,
  excerpt text, claims_supported text, reliability text, assessment text);
-- Row Level Security: public read, writes only via service-role key (server-side API).
alter table targets enable row level security; alter table hypotheses enable row level security;
alter table tasks enable row level security; alter table reports enable row level security;
alter table experiments enable row level security; alter table findings enable row level security;
alter table sources enable row level security;
do $$ begin
  for t in select unnest(array['targets','hypotheses','tasks','reports','experiments','findings','sources']) loop
    execute format('drop policy if exists public_read on %I;', t);
    execute format('create policy public_read on %I for select using (true);', t);
  end loop;
end $$;
-- Seed rows mirror lib/seed.ts (charter hypotheses A-F, tasks 001-005, puzzle-140 placeholder).
-- Insert via the app while SUPABASE_* is unset, then export; or hand-insert from README.
