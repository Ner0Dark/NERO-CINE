begin;
create schema if not exists nero_private;
revoke all on schema nero_private from public, anon, authenticated;
create table nero_private.tv_requests (
  id uuid primary key default gen_random_uuid(),
  verifier bytea not null,
  pin text not null,
  expires_at timestamptz not null default now()+interval '3 minutes',
  attempts smallint not null default 0,
  owner_id uuid references auth.users(id) on delete cascade,
  session_id uuid
);
alter table nero_private.tv_requests enable row level security;
create index on nero_private.tv_requests(expires_at);

create function public.nero_tv_begin() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  secret text := encode(extensions.gen_random_bytes(32),'hex');
  r nero_private.tv_requests;
begin
  delete from nero_private.tv_requests where expires_at<=now();
  if (select count(*) from nero_private.tv_requests)>=500 then
    raise exception 'busy';
  end if;
  insert into nero_private.tv_requests(verifier,pin)
    values (sha256(convert_to(secret,'UTF8')),
      lpad((('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint%1000000)::text,6,'0'))
    returning * into r;
  return jsonb_build_object('id',r.id,'secret',secret,'pin',r.pin);
end $$;

create function public.nero_tv_status(request_id uuid, secret text, cancel_request boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare r nero_private.tv_requests;
begin
  select * into r from nero_private.tv_requests
    where id=request_id and verifier=sha256(convert_to(secret,'UTF8')) for update;
  if not found then return 'expired'; end if;
  if cancel_request or r.expires_at<=now() or r.attempts>=5 then
    delete from nero_private.tv_requests where id=request_id;
    return 'expired';
  end if;
  if r.owner_id is not null then return 'approved'; end if;
  return 'pending';
end $$;

create function public.nero_tv_approve(request_id uuid, digits text)
returns text language plpgsql security definer set search_path = '' as $$
declare r nero_private.tv_requests;
begin
  if auth.uid() is null or not exists (
    select 1 from auth.users u join auth.sessions s on s.user_id=u.id
    where u.id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<now())
      and not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
  ) then return 'restricted'; end if;
  select * into r from nero_private.tv_requests where id=request_id and expires_at>now()
    and owner_id is null and attempts<5 for update;
  if not found then return 'expired'; end if;
  if digits is distinct from r.pin then
    update nero_private.tv_requests set attempts=attempts+1 where id=request_id;
    return 'invalid';
  end if;
  update nero_private.tv_requests set owner_id=auth.uid(),session_id=(auth.jwt()->>'session_id')::uuid
    where id=request_id;
  return 'approved';
end $$;

create function public.nero_tv_consume(request_id uuid, secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r nero_private.tv_requests;
begin
  delete from nero_private.tv_requests where id=request_id
    and verifier=sha256(convert_to(secret,'UTF8')) and owner_id is not null and expires_at>now()
    returning * into r;
  if not found then return null; end if;
  return (select jsonb_build_object('id',u.id,'email',u.email)
    from auth.users u join auth.sessions s on s.user_id=u.id
    where u.id=r.owner_id and s.id=r.session_id and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
      and not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified'));
end $$;

revoke all on function public.nero_tv_begin(), public.nero_tv_status(uuid,text,boolean),
  public.nero_tv_approve(uuid,text),public.nero_tv_consume(uuid,text) from public,anon,authenticated;
grant execute on function public.nero_tv_begin(),public.nero_tv_status(uuid,text,boolean) to anon;
grant execute on function public.nero_tv_approve(uuid,text) to authenticated;
grant execute on function public.nero_tv_consume(uuid,text) to service_role;
commit;
select routine_name,grantee from information_schema.routine_privileges
  where routine_name like 'nero_tv_%' and grantee in ('anon','authenticated','service_role') order by 1;
