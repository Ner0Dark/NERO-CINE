-- Execute no SQL Editor do projeto Supabase para habilitar biblioteca sincronizada.
-- Este arquivo não cria perfis adicionais nem altera permissões de administrador.

create table if not exists public.user_library (
  user_id uuid primary key references auth.users(id) on delete cascade,
  watch_history jsonb not null default '[]'::jsonb,
  favorites jsonb not null default '[]'::jsonb,
  collections jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_library enable row level security;

drop policy if exists "Users can read own library" on public.user_library;
create policy "Users can read own library"
on public.user_library for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert own library" on public.user_library;
create policy "Users can insert own library"
on public.user_library for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update own library" on public.user_library;
create policy "Users can update own library"
on public.user_library for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
