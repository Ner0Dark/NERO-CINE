begin;
create table if not exists nero_private.app_releases(
 platform text not null check(platform in ('android','androidTV','windows','webOS')),
 version text not null check(version ~ '^[0-9]{1,5}[.][0-9]{1,5}[.][0-9]{1,5}$'),
 policy text not null check(policy in ('optional','required','paused')),
 notes text not null check(length(trim(notes)) between 1 and 600),
 changed timestamptz not null default now(), primary key(platform,version));
alter table nero_private.app_releases enable row level security;
revoke all on nero_private.app_releases from public,anon,authenticated;
create or replace function public.nero_releases() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by changed desc),'[]'::jsonb) from nero_private.app_releases r
$$;
create or replace function public.nero_set_release(p text,v text,m text,n text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from nero_private.managers where user_id=auth.uid() and nero_private.email() is not null) then raise exception 'Acesso restrito'; end if;
 insert into nero_private.app_releases(platform,version,policy,notes) values(p,v,m,trim(n)) on conflict(platform,version) do update set policy=excluded.policy,notes=excluded.notes,changed=now();
end $$;
revoke all on function public.nero_set_release(text,text,text,text) from public,anon;
grant execute on function public.nero_set_release(text,text,text,text) to authenticated;
revoke all on function public.nero_releases() from public;
grant execute on function public.nero_releases() to anon,authenticated;
insert into nero_private.app_releases(platform,version,policy,notes) select x,'0.2.0','optional','Abertura Cinema + Energy com som e melhorias de navegação.' from unnest(array['android','androidTV','windows','webOS']) x on conflict do nothing;
insert into nero_private.app_releases(platform,version,policy,notes) select x,'0.3.0','optional','Avisos de atualização, histórico de versões e correção das imagens dos episódios.' from unnest(array['android','androidTV','windows','webOS']) x on conflict do nothing;
commit;
