begin;
create table if not exists nero_private.source_settings(
 singleton boolean primary key default true check(singleton),
 config jsonb not null default '{}',
 updated_at timestamptz not null default now()
);
alter table nero_private.source_settings enable row level security;
insert into nero_private.source_settings(singleton) values(true) on conflict do nothing;
create or replace function public.nero_sources(settings jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_config jsonb;
begin
 if settings is not null then
   if not exists(select from nero_private.managers where user_id=auth.uid() and nero_private.email() is not null) then
     raise exception 'Apenas administradores.' using errcode='42501';
   end if;
   if jsonb_typeof(settings)<>'object' or length(settings::text)>48000 or
      settings - array['mobile','desktop','tv','live','hidden','anime'] <> '{}'::jsonb then
     raise exception 'Configuração inválida';
   end if;
   update nero_private.source_settings set config=settings,updated_at=now() where singleton;
 end if;
 select config into current_config from nero_private.source_settings where singleton;
 return current_config;
end $$;
revoke all on function public.nero_sources(jsonb) from public;
grant execute on function public.nero_sources(jsonb) to anon,authenticated;
commit;
select public.nero_sources();
