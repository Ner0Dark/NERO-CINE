begin;
create policy nero_party_read on realtime.messages for select to authenticated using ((select realtime.topic()) ~ '^nero-vip-[A-Z0-9]{1,8}$' and extension='broadcast' and (select public.nero_membership()->>'access')='true');
create policy nero_party_send on realtime.messages for insert to authenticated with check ((select realtime.topic()) ~ '^nero-vip-[A-Z0-9]{1,8}$' and extension='broadcast' and (select public.nero_membership()->>'access')='true');
commit;
