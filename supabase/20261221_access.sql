begin;
create schema if not exists nero_private;
revoke all on schema nero_private from public,anon,authenticated;
create table if not exists nero_private.managers(user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists nero_private.vip(
 email text primary key, until_at timestamptz, revoked boolean not null default false,
 changed_at timestamptz not null default now(), by_id uuid not null);
create table if not exists nero_private.vip_log(
 id bigint generated always as identity primary key, actor uuid not null, email text not null,
 action text not null, days int, until_at timestamptz, event_at timestamptz default now());
create table if not exists nero_private.plans(
 code text primary key check(code in ('Prata','Ouro','Ultimate')), days int not null check(days>0), cents int not null check(cents>0));
insert into nero_private.plans values ('Prata',7,990),('Ouro',30,1990),('Ultimate',365,14990)
 on conflict(code) do nothing;
create table if not exists nero_private.purchases(
 id uuid primary key default gen_random_uuid(), customer uuid not null references auth.users(id) on delete cascade,
 plan text not null references nero_private.plans, cents int not null, days int not null,
 created_at timestamptz not null default now(), reference text unique, receipt text unique, paid_at timestamptz, until_at timestamptz);
create table if not exists nero_private.sales_config(singleton boolean primary key check(singleton),enabled boolean not null default false);
insert into nero_private.sales_config values(true,false) on conflict do nothing;
alter table nero_private.managers enable row level security;
alter table nero_private.vip enable row level security;
alter table nero_private.vip_log enable row level security;
alter table nero_private.plans enable row level security;
alter table nero_private.purchases enable row level security;
alter table nero_private.sales_config enable row level security;

create or replace function nero_private.email() returns text language sql stable security definer set search_path='' as $$
 select lower(u.email) from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now()) and s.id::text=auth.jwt()->>'session_id'
 and (s.not_after is null or s.not_after>now())
$$;
create or replace function public.nero_membership() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 e text:=nero_private.email(); manager boolean; v nero_private.vip; p nero_private.purchases; plans jsonb;
begin
 select exists(select from nero_private.managers where user_id=auth.uid() and e is not null) into manager;
 select * into v from nero_private.vip where email=e and not revoked and (until_at is null or until_at>now());
 select * into p from nero_private.purchases where customer=auth.uid() and e is not null and paid_at is not null and until_at>now() order by until_at desc limit 1;
 select jsonb_agg(to_jsonb(t) order by days) into plans from nero_private.plans t;
 return jsonb_build_object('manager',manager,'vip',v.email is not null,'vipUntil',v.until_at,'paidUntil',p.until_at,'paid',p.plan,
 'access',manager or v.email is not null or p.id is not null,'now',now(),'plans',plans,
 'sales',(select enabled from nero_private.sales_config where singleton));
end $$;

create or replace function public.nero_manage_vip(operation text default 'list',target text default '',duration int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e text:=lower(trim(target)); deadline timestamptz; entries jsonb; current_vip nero_private.vip;
begin
 if not exists(select from nero_private.managers where user_id=auth.uid() and nero_private.email() is not null) then
   raise exception 'Apenas administradores.' using errcode='42501';
 end if;
 if operation is null or operation not in ('list','extend','lifetime','revoke') then raise exception 'Ação inválida.'; end if;
 if operation<>'list' then
  if e is null or length(e)>254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'E-mail inválido.'; end if;
  if exists(select from nero_private.managers m join auth.users u on u.id=m.user_id where lower(u.email)=e) then raise exception 'Administrador já tem acesso.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(e,0));
  select * into current_vip from nero_private.vip where email=e;
  if operation='extend' then
   if duration is null or duration not in (7,30,365) then raise exception 'Prazo inválido.';end if;
   if current_vip.email is not null and not current_vip.revoked and current_vip.until_at is null then raise exception 'VIP já é vitalício.';end if;
   deadline:=greatest(now(),case when not current_vip.revoked then current_vip.until_at end)+make_interval(days=>duration);
  elsif operation='revoke' then
   if current_vip.email is null or current_vip.revoked then raise exception 'VIP inexistente ou revogado.';end if;
   deadline:=current_vip.until_at;
  end if;
  insert into nero_private.vip(email,until_at,revoked,by_id) values(e,deadline,operation='revoke',auth.uid())
  on conflict(email) do update set until_at=excluded.until_at,revoked=excluded.revoked,changed_at=now(),by_id=auth.uid();
  insert into nero_private.vip_log(actor,email,action,days,until_at) values(auth.uid(),e,operation,duration,deadline);
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('email',v.email,'until',v.until_at,'revoked',v.revoked,
 'expired',coalesce(v.until_at<=now(),false),'registered',exists(select from auth.users u where lower(u.email)=v.email and u.email_confirmed_at is not null and u.deleted_at is null)) order by v.changed_at desc),'[]'::jsonb)
 into entries from nero_private.vip v;
 return entries;
end $$;

-- Only a verified server-side payment may settle a previously recorded order.
create or replace function public.nero_order(plan_code text) returns uuid language plpgsql security definer set search_path='' as $$
declare oid uuid;
begin
 if nero_private.email() is null or not exists(select from nero_private.sales_config where enabled) then raise exception 'Vendas indisponíveis.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,1));
 select id into oid from nero_private.purchases where customer=auth.uid() and plan=plan_code and paid_at is null and created_at>now()-interval '15 minutes' order by created_at desc limit 1;
 if oid is null then
  insert into nero_private.purchases(customer,plan,cents,days) select auth.uid(),code,cents,days from nero_private.plans where code=plan_code returning id into oid;
 end if;
 if oid is null then raise exception 'Plano inválido.'; end if;
 return oid;
end $$;
create or replace function public.nero_settle(payment_ref text, payment_id text, amount_cents int, currency text) returns timestamptz language plpgsql security definer set search_path='' as $$
declare o nero_private.purchases; deadline timestamptz;
begin
 select * into o from nero_private.purchases where reference=payment_ref for update;
 if o.id is null or nullif(trim(payment_id),'') is null or amount_cents is distinct from o.cents or currency is distinct from 'BRL' then raise exception 'Pagamento inválido.';end if;
 if o.paid_at is not null then
  if o.receipt<>payment_id then raise exception 'Referência já baixada.';end if;
  return o.until_at;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(o.customer::text,1));
 select greatest(now(),max(until_at))+make_interval(days=>o.days) into deadline from nero_private.purchases where customer=o.customer and paid_at is not null;
 update nero_private.purchases set receipt=payment_id,paid_at=now(),until_at=deadline where id=o.id;
 return deadline;
end $$;
revoke all on function nero_private.email(), public.nero_membership(),public.nero_manage_vip(text,text,int),public.nero_order(text),public.nero_settle(text,text,int,text) from public,anon,authenticated;
grant execute on function public.nero_membership() to anon,authenticated;
grant execute on function public.nero_manage_vip(text,text,int),public.nero_order(text) to authenticated;
grant execute on function public.nero_settle(text,text,int,text) to service_role;
commit;
