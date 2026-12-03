-- Finanças da Casa — esquema e regras de acesso (RLS)
--
-- O aplicativo em produção JÁ usa as tabelas public.docs e public.membros.
-- Este script não apaga dados. Ele só garante as colunas que o app grava
-- e liga políticas estritas:
--   * sem login, ninguém lê nem grava;
--   * membro autenticado lê;
--   * só papel = 'editor' grava.
--
-- Rode no SQL Editor do Supabase, com um backup feito antes
-- (no app: Backup JSON, ou exportação do projeto).
-- Revise o resultado de "select * from public.membros" antes: quem não
-- estiver nessa tabela perde o acesso assim que a política passar a valer.

create table if not exists public.docs (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.docs add column if not exists data jsonb;
alter table public.docs add column if not exists updated_at timestamptz default now();

create table if not exists public.membros (
  email text primary key,
  papel text not null default 'editor' check (papel in ('editor', 'leitura'))
);

alter table public.membros enable row level security;
alter table public.docs enable row level security;

-- security definer: a política de docs precisa saber o papel sem esbarrar
-- na própria RLS de membros (evita recursão).
create or replace function public.papel_atual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select m.papel
  from public.membros m
  where lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;

revoke all on function public.papel_atual() from public, anon;
grant execute on function public.papel_atual() to authenticated;

alter table public.membros drop policy if exists membros_eu;
create policy membros_eu on public.membros
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

alter table public.membros drop policy if exists membros_editor_le;
create policy membros_editor_le on public.membros
  for select to authenticated
  using (public.papel_atual() = 'editor');

alter table public.docs drop policy if exists docs_select;
create policy docs_select on public.docs
  for select to authenticated
  using (public.papel_atual() is not null);

alter table public.docs drop policy if exists docs_insert;
create policy docs_insert on public.docs
  for insert to authenticated
  with check (public.papel_atual() = 'editor');

alter table public.docs drop policy if exists docs_update;
create policy docs_update on public.docs
  for update to authenticated
  using (public.papel_atual() = 'editor')
  with check (public.papel_atual() = 'editor');

alter table public.docs drop policy if exists docs_delete;
create policy docs_delete on public.docs
  for delete to authenticated
  using (public.papel_atual() = 'editor');

grant select on public.membros to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
revoke all on public.docs from anon;
revoke all on public.membros from anon;

-- Realtime: o app escuta postgres_changes em docs. Ignore o erro se a
-- tabela já estiver na publicação.
do $$
begin
  alter publication supabase_realtime add table public.docs;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
