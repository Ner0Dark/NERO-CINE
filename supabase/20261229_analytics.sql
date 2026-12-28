begin;
create table if not exists nero_private.visits (
 d date not null, visitor uuid not null, addr inet not null, account uuid references auth.users(id) on delete cascade,
 device text not null, place text, lat numeric, lon numeric, started timestamptz default now(), seen timestamptz default now(), visits integer default 1, opened timestamptz,
 primary key(d,visitor,addr));
create index if not exists nero_seen on nero_private.visits(seen);
create table if not exists nero_private.opens(d date, title text, hits bigint default 1,primary key(d,title));
create table if not exists nero_private.denied(addr inet primary key, until_at timestamptz not null);
alter table nero_private.visits enable row level security;
alter table nero_private.opens enable row level security;
alter table nero_private.denied enable row level security;
revoke all on nero_private.visits,nero_private.opens,nero_private.denied from public,anon,authenticated;

create or replace function public.nero_stats(op text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 today date:=(now() at time zone 'America/Sao_Paulo')::date;
 headers jsonb:=current_setting('request.headers',true)::jsonb;
 ip inet; target inet; keyid uuid; label text;
 manager boolean:=exists(select 1 from nero_private.managers where user_id=auth.uid() and nero_private.email() is not null);
begin
 begin
  ip:=host(coalesce(nullif(headers->>'cf-connecting-ip',''),nullif(trim(split_part(headers->>'x-forwarded-for',',',1)),''))::inet)::inet;
 exception when invalid_text_representation then ip:=null; end;
 if op in ('check','visit','open') then
  if not manager and exists(select from nero_private.denied where addr=ip and until_at>now()) then return '{"blocked":true}'; end if;
  if op='check' or ip is null then return jsonb_build_object('blocked',false,'available',ip is not null); end if;
  keyid:=(payload->>'id')::uuid;
  if keyid is null or payload->>'consent' is distinct from 'yes' then raise exception 'Sem autorização'; end if;
  if op='visit' then
   if not exists(select from nero_private.visits where d=today and visitor=keyid and addr=ip)
    and (select count(*) from nero_private.visits where d=today and addr=ip)>=300 then return '{}';end if;
   insert into nero_private.visits as v(d,visitor,addr,account,device,place,lat,lon)
   values(today,keyid,ip,auth.uid(),left(coalesce(payload->>'device','Outro'),32),left(payload->>'place',100),
     case when (payload->>'lat')::numeric between -90 and 90 then round((payload->>'lat')::numeric,1) end,
     case when (payload->>'lon')::numeric between -180 and 180 then round((payload->>'lon')::numeric,1) end)
   on conflict(d,visitor,addr) do update set seen=now(),account=auth.uid(),visits=v.visits+case when v.seen<now()-interval '30 minutes' then 1 else 0 end,
   place=coalesce(excluded.place,v.place),lat=coalesce(excluded.lat,v.lat),lon=coalesce(excluded.lon,v.lon)
   where v.account is not distinct from auth.uid() and (v.seen<now()-interval '15 seconds' or (v.place is null and excluded.place is not null));
  else
   label:=left(trim(payload->>'title'),120);
   update nero_private.visits set opened=now() where d=today and visitor=keyid and addr=ip and seen>now()-interval '3 minutes' and account is not distinct from auth.uid() and (opened is null or opened<now()-interval '3 seconds');
   if found and length(label)>0 then
    insert into nero_private.opens as o(d,title) values(today,label) on conflict(d,title) do update set hits=o.hits+1;
   end if;
  end if;
  return '{"blocked":false}';
 end if;
 if not manager then raise exception 'Acesso restrito' using errcode='42501'; end if;
 if op in ('block','unblock') then
  target:=host((payload->>'ip')::inet)::inet;
  if op='block' then
   if target=ip or not exists(select from nero_private.visits where addr=target and d>=today-30) then raise exception 'Endereço indisponível'; end if;
   insert into nero_private.denied values(target,now()+interval '24 hours') on conflict(addr) do update set until_at=excluded.until_at;
  else delete from nero_private.denied where addr=target; end if;
 end if;
 return jsonb_build_object(
 'today',today,
 'online',(select count(distinct visitor) from nero_private.visits where seen>now()-interval '2 minutes'),
 'day',(select count(distinct visitor) from nero_private.visits where d=today),
 'week',(select count(distinct visitor) from nero_private.visits where d>=today-6),
 'month',(select count(distinct visitor) from nero_private.visits where d>=today-29),
 'chart',(select jsonb_agg(cnt order by n desc) from (select n,count(distinct visitor) cnt from generate_series(0,29) n left join nero_private.visits on d=today-n group by n) c),
 'titles',(select coalesce(jsonb_agg(t),'[]') from (select title,sum(hits) hits from nero_private.opens where d>=today-29 group by title order by 2 desc limit 10)t),
 'blocks',(select coalesce(jsonb_agg(jsonb_build_object('ip',host(addr),'until',until_at)),'[]') from nero_private.denied where until_at>now()),
 'accounts',(select coalesce(jsonb_agg(a),'[]') from (select u.email,sum(v.visits) visits,count(distinct v.visitor) devices,count(distinct v.addr) filter(where v.seen>now()-interval '10 minutes') networks from nero_private.visits v join auth.users u on u.id=v.account where d>=today-29 group by u.email order by 4 desc,2 desc limit 100)a),
 'recent',(select coalesce(jsonb_agg(r),'[]') from (select host(addr) ip,device,place,lat,lon,min(started) first_at,max(seen) last_at,sum(visits) hits,u.email
 from nero_private.visits v left join auth.users u on v.account=u.id where d>=today-29 group by addr,device,place,lat,lon,u.email order by max(seen) desc limit 200)r));
end $$;
revoke all on function public.nero_stats(text,jsonb) from public;
grant execute on function public.nero_stats(text,jsonb) to anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('nero-analytics-retention','10 3 * * *',$job$
delete from nero_private.visits where d<(now() at time zone 'America/Sao_Paulo')::date-29;
delete from nero_private.opens where d<(now() at time zone 'America/Sao_Paulo')::date-29;
delete from nero_private.denied where until_at<=now();
$job$);
commit;
