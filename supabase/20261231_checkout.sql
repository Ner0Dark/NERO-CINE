begin;
alter table nero_private.purchases add column if not exists reversed_at timestamptz;
alter table nero_private.sales_config add column if not exists enforced boolean not null default false;
create or replace function public.nero_checkout(plan_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o nero_private.purchases;
begin
 if nero_private.email() is null or not exists(select from nero_private.sales_config where enabled) then
   raise exception 'Vendas indisponíveis';
 end if;
 insert into nero_private.purchases(customer,plan,cents,days,reference)
 select auth.uid(),code,cents,days,gen_random_uuid()::text from nero_private.plans where code=plan_code
 returning * into o;
 if o.id is null then raise exception 'Plano inválido';end if;
 return jsonb_build_object('reference',o.reference,'plan',o.plan,'cents',o.cents,'days',o.days);
end $$;
revoke all on function public.nero_checkout(text) from public,anon;
grant execute on function public.nero_checkout(text) to authenticated;
revoke execute on function public.nero_order(text) from authenticated;

create or replace function public.nero_pending(ref text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from nero_private.purchases where customer=auth.uid() and reference=ref and paid_at is null and reversed_at is null and nero_private.email() is not null)
$$;
revoke all on function public.nero_pending(text) from public,anon;
grant execute on function public.nero_pending(text) to authenticated;
-- Serialize payment events for each account and recalculate stacked periods after reversals.
create or replace function public.nero_payment(ref text, receipt_id text, cents_paid int, reversed boolean)
returns void language plpgsql security definer set search_path='' as $$
declare o nero_private.purchases; row_item record; deadline timestamptz;
begin
 select * into o from nero_private.purchases where reference=ref;
 if o.id is null or cents_paid is distinct from o.cents or receipt_id is null or receipt_id !~ '^[0-9]+$' or reversed is null then raise exception 'Pagamento inválido';end if;
 perform pg_advisory_xact_lock(hashtextextended(o.customer::text,1));
 select * into o from nero_private.purchases where reference=ref for update;
 if o.receipt is not null and o.receipt<>receipt_id then raise exception 'Outro pagamento';end if;
 if o.reversed_at is not null then return;end if;
 if not reversed then
   perform public.nero_settle(ref,receipt_id,cents_paid,'BRL');
   return;
 end if;
 update nero_private.purchases set receipt=receipt_id,reversed_at=now(),until_at=null where id=o.id;
 for row_item in select * from nero_private.purchases where customer=o.customer and paid_at is not null and reversed_at is null order by paid_at,id loop
   deadline:=greatest(deadline,row_item.paid_at)+make_interval(days=>row_item.days);
   update nero_private.purchases set until_at=deadline where id=row_item.id;
 end loop;
end $$;
revoke all on function public.nero_payment(text,text,int,boolean) from public,anon,authenticated;
grant execute on function public.nero_payment(text,text,int,boolean) to service_role;
revoke execute on function public.nero_settle(text,text,int,text) from service_role;
create or replace function public.nero_membership() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 e text:=nero_private.email(); manager boolean; v nero_private.vip; p nero_private.purchases; plans jsonb;
begin
 select exists(select from nero_private.managers where user_id=auth.uid() and e is not null) into manager;
 select * into v from nero_private.vip where email=e and not revoked and (until_at is null or until_at>now());
 select * into p from nero_private.purchases where customer=auth.uid() and e is not null and paid_at is not null and until_at>now() order by until_at desc limit 1;
 if manager or exists(select from nero_private.sales_config where enabled) then
  select jsonb_agg(to_jsonb(t) order by days) into plans from nero_private.plans t;
 end if;
 return jsonb_build_object('manager',manager,'vip',v.email is not null,'vipUntil',v.until_at,'paidUntil',p.until_at,'paid',p.plan,
 'pendingOrders',(select coalesce(jsonb_agg(q.reference),'[]'::jsonb) from (
   select reference from nero_private.purchases where customer=auth.uid() and e is not null
   and paid_at is null and reversed_at is null and created_at>now()-interval '7 days'
   and reference is not null order by created_at desc limit 3
 ) q),
 'access',manager or v.email is not null or p.id is not null,'now',now(),'plans',plans,
 'enforced',(select enforced from nero_private.sales_config where singleton),'sales',(select enabled from nero_private.sales_config where singleton));
end $$;

create or replace function public.nero_media_allowed() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((public.nero_membership()->>'access')::boolean,false)
 or exists(select from nero_private.sales_config where not enforced)
$$;
revoke all on function public.nero_media_allowed() from public;
grant execute on function public.nero_media_allowed() to authenticated;
create or replace function nero_private.guard_profile_media() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and (new.avatar_path is distinct from old.avatar_path or new.banner_path is distinct from old.banner_path or new.banner_type is distinct from old.banner_type)
    and not public.nero_media_allowed() then raise exception 'Acesso exclusivo';end if;
 return new;
end $$;
drop trigger if exists nero_paid_avatar on public.profiles;
create trigger nero_paid_avatar before update of avatar_path,banner_path,banner_type on public.profiles
 for each row execute function nero_private.guard_profile_media();
drop policy if exists nero_paid_upload on storage.objects;
create policy nero_paid_upload on storage.objects as restrictive for insert to authenticated
 with check (bucket_id<>'profile-media' or public.nero_media_allowed());
drop policy if exists nero_paid_replace on storage.objects;
create policy nero_paid_replace on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'profile-media' or public.nero_media_allowed())
 with check(bucket_id<>'profile-media' or public.nero_media_allowed());
commit;
