\set QUIET 1
create or replace function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm like '%'||want||'%' then raise notice 'ok   refused (%): %', want, left(q,70); return; end if;
    raise exception 'wrong error "%" for %', sqlerrm, q; end;
  raise exception 'NOT REFUSED: %', q;
end $$;
create or replace function pg_temp.ok(b boolean, msg text) returns void language plpgsql as $$
begin if b is not true then raise exception 'FAILED: %', msg; end if; raise notice 'ok   %', msg; end $$;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000001','owner@x'),('00000000-0000-0000-0000-000000000002','stranger@x');
insert into public.admins values ('00000000-0000-0000-0000-000000000001');
create temp table s as select starts_at, row_number() over (order by starts_at) i from public.open_slots(current_date, current_date+20);
grant select on s to anon, authenticated;
select pg_temp.ok((select count(*) from s) > 50, 'slots are offered');
select pg_temp.ok(not exists(select 1 from s where extract(dow from starts_at at time zone 'Asia/Damascus')=5), 'no slot on Friday');
select pg_temp.ok((select min((starts_at at time zone 'Asia/Damascus')::time)='11:00' and max((starts_at at time zone 'Asia/Damascus')::time)='19:00' from s), 'slots stay inside 11:00 to 20:00');
set role anon;
select pg_temp.fails('select * from public.appointments','permission denied');
select pg_temp.fails('select * from public.inquiries','permission denied');
select pg_temp.fails('select * from public.reviews','permission denied');
select pg_temp.fails('select * from public.event_counts','permission denied');
select pg_temp.fails('select * from public.booking_settings','permission denied');
select pg_temp.fails('insert into public.admins values (gen_random_uuid())','permission denied');
select pg_temp.fails($q$insert into public.appointments(starts_at,ends_at,name,phone) values(now(),now()+'1h','ab','0999999999')$q$,'permission denied');
select pg_temp.fails($q$select public.bump('view','x')$q$,'permission denied');
select pg_temp.ok(length(public.request_appointment((select starts_at from s where i=5),'Test','+963 999 111 222','ar','',array['AV-001'],'hi'))=6,'visitor can request a slot');
select pg_temp.fails($q$select public.request_appointment((select starts_at from s where i=5),'Other','0999999998')$q$,'slot_taken');
select pg_temp.fails($q$select public.request_appointment((select starts_at from s where i=6)+interval '7 min','Other','0999999998')$q$,'slot_taken');
select pg_temp.fails($q$select public.request_appointment(now()-interval '1 day','Other','0999999998')$q$,'slot_taken');
select pg_temp.fails($q$select public.request_appointment((select starts_at from s where i=7),'X','0999999998')$q$,'violates check');
select pg_temp.fails($q$select public.request_appointment((select starts_at from s where i=7),'Valid','abc')$q$,'violates check');
select pg_temp.ok(public.request_appointment((select starts_at from s where i=8),'Test','+963999111222') is not null,'second request from the same phone');
select pg_temp.fails($q$select public.request_appointment((select starts_at from s where i=9),'Test','+963 999-111-222')$q$,'too_many');
select pg_temp.ok(public.request_appointment((select starts_at from s where i=12),$q$'); drop table appointments;--$q$,'0999999997') is not null,'hostile name is stored as text');
select public.send_inquiry('Test','0999999999','Hello','en',array['AV-002']);
select public.submit_review('Test','Lovely','en');
select public.track('dress','AV-001'); select public.track('dress','AV-001'); select public.track('dress','<script>'); select public.track('evil','x');
reset role;
select pg_temp.ok((select n=2 from public.event_counts where kind='dress' and ref='AV-001'),'views are counted');
select pg_temp.ok((select count(*)=1 from public.event_counts where kind='dress'),'junk counters are dropped');
set role authenticated; set request.uid='00000000-0000-0000-0000-000000000002';
select pg_temp.ok((select count(*)=0 from public.appointments),'signed-in stranger sees no appointments');
select pg_temp.ok((select count(*)=0 from public.inquiries),'signed-in stranger sees no inquiries');
select pg_temp.fails('select * from public.admins','permission denied');
select pg_temp.fails($q$insert into public.reviews(name,message) values('abc','hello there')$q$,'row-level security');
set request.uid='00000000-0000-0000-0000-000000000001';
select pg_temp.ok((select count(*)=3 from public.appointments),'owner sees every appointment');
update public.appointments set status='approved' where starts_at=(select starts_at from s where i=5);
select pg_temp.fails($q$update public.appointments set starts_at=(select starts_at from s where i=5),ends_at=(select starts_at from s where i=5)+interval '1 hour' where starts_at=(select starts_at from s where i=8)$q$,'appointments_no_overlap');
update public.appointments set status='rejected' where starts_at=(select starts_at from s where i=5);
update public.booking_settings set closed_dates=array[(select (starts_at at time zone 'Asia/Damascus')::date from s where i=40)];
reset role; set role anon;
select pg_temp.ok(exists(select 1 from public.open_slots(current_date,current_date+20) where starts_at=(select starts_at from s where i=5)),'a rejected slot opens again');
select pg_temp.ok(not exists(select 1 from public.open_slots(current_date,current_date+20) where starts_at=(select starts_at from s where i=40)),'a closed date offers nothing');
reset role; update public.booking_settings set enabled=false; set role anon;
select pg_temp.ok((select count(*)=0 from public.open_slots(current_date,current_date+20)),'booking can be switched off');
\echo ALL DATABASE CHECKS PASSED
