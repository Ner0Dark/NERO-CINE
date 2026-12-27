create or replace function public.nero_membership() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 e text:=nero_private.email(); manager boolean; v nero_private.vip; p nero_private.purchases; plans jsonb;
begin
 select exists(select from nero_private.managers where user_id=auth.uid() and e is not null) into manager;
 select * into v from nero_private.vip where email=e and not revoked and (until_at is null or until_at>now());
 select * into p from nero_private.purchases where customer=auth.uid() and e is not null and paid_at is not null and until_at>now() order by until_at desc limit 1;
 if manager then
  select jsonb_agg(to_jsonb(t) order by days) into plans from nero_private.plans t;
 end if;
 return jsonb_build_object('manager',manager,'vip',v.email is not null,'vipUntil',v.until_at,'paidUntil',p.until_at,'paid',p.plan,
 'access',manager or v.email is not null or p.id is not null,'now',now(),'plans',plans,
 'sales',(select enabled from nero_private.sales_config where singleton));
end $$;
