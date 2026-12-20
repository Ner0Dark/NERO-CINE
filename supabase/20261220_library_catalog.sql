begin;
create table public.user_library (
  user_id uuid primary key references auth.users(id) on delete cascade,
  watch_history jsonb not null default '[]' check (jsonb_typeof(watch_history)='array'),
  favorites jsonb not null default '[]' check (jsonb_typeof(favorites)='array'),
  collections jsonb not null default '[]' check (jsonb_typeof(collections)='array'),
  updated_at timestamptz not null default now()
);
alter table public.user_library enable row level security;
revoke all on public.user_library from anon, authenticated, public;
grant select,insert,update on public.user_library to authenticated;
create policy library_owner on public.user_library for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create table public.custom_titles (
  id bigint generated always as identity primary key,
  title text not null, video_url text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.custom_titles enable row level security;
revoke all on public.custom_titles from anon, authenticated, public;
grant select(id,title,video_url,created_at) on public.custom_titles to anon,authenticated;
grant insert(title,video_url,created_by) on public.custom_titles to authenticated;
create policy catalog_read on public.custom_titles for select to anon,authenticated using (true);
create policy catalog_admin on public.custom_titles for insert to authenticated
  with check (created_by=(select auth.uid()) and exists (
    select 1 from public.profiles where id=(select auth.uid()) and role='admin'
  ));
commit;
select tablename, rowsecurity from pg_tables where schemaname='public';
