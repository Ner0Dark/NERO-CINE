-- NERO CINE: perfis personalizados e arquivos com gravação limitada por usuário.
-- Pode ser executado em projetos que já rodaram auth_only.sql ou em projetos novos.
-- Não cria pagamentos, planos, assinaturas ou regras de bloqueio do catálogo.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists display_name text,
  add column if not exists avatar_path text,
  add column if not exists banner_path text,
  add column if not exists banner_type text;

-- O tipo de banner só pode ser imagem ou vídeo.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_banner_type_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_banner_type_check
      check (banner_type is null or banner_type in ('image','video'));
  end if;
end $$;

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select to authenticated
using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Permissões por coluna impedem que usuários promovam a própria conta para admin.
revoke update on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, avatar_path, banner_path, banner_type)
on table public.profiles to authenticated;

-- Garante que contas criadas antes da instalação também tenham perfil.
insert into public.profiles (id, role, display_name)
select
  u.id,
  'user',
  coalesce(nullif(u.raw_user_meta_data ->> 'display_name', ''), nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Cinéfilo')
from auth.users u
on conflict (id) do update
set display_name = coalesce(public.profiles.display_name, excluded.display_name);

-- Cria perfil automaticamente para novos cadastros.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    'user',
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Cinéfilo')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Bucket privado: os arquivos são exibidos por links temporários assinados.
-- Só o próprio usuário pode acessar, enviar, substituir, listar ou remover arquivos da sua pasta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-media',
  'profile-media',
  false,
  20971520,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/avif',
    'video/mp4', 'video/webm', 'video/quicktime'
  ]::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Profile media owner can read" on storage.objects;
create policy "Profile media owner can read"
on storage.objects for select to authenticated
using (
  bucket_id = 'profile-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Profile media owner can upload" on storage.objects;
create policy "Profile media owner can upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Profile media owner can update" on storage.objects;
create policy "Profile media owner can update"
on storage.objects for update to authenticated
using (
  bucket_id = 'profile-media'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'profile-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Profile media owner can delete" on storage.objects;
create policy "Profile media owner can delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);
