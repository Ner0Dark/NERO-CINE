-- NERO CINE: habilita GIF animado na foto de perfil e no banner.
-- Execute uma vez no Supabase SQL Editor do projeto já existente.

alter table public.profiles
  drop constraint if exists profiles_banner_type_check;

alter table public.profiles
  add constraint profiles_banner_type_check
  check (banner_type is null or banner_type in ('image','gif','video'));

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime'
]::text[],
file_size_limit = 20971520
where id = 'profile-media';
