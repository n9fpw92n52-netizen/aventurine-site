-- Aventurine 2.0: private storage for appointments, inquiries, reviews and counters.
-- Paste this whole file into Supabase > SQL Editor > Run. It is safe to run again.
--
-- Visitors never touch a table. They can only call the five functions granted to
-- "anon" at the bottom. Staff access needs a signed-in user listed in public.admins.

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table if not exists public.booking_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  -- keys are weekdays, 0 = Sunday. Values are [open, close]. A missing day is closed.
  weekly jsonb not null default '{"6":["11:00","20:00"],"0":["11:00","20:00"],"1":["11:00","20:00"],"2":["11:00","20:00"],"3":["11:00","20:00"],"4":["11:00","20:00"]}',
  slot_minutes int not null default 60 check (slot_minutes between 15 and 240),
  lead_hours int not null default 3 check (lead_hours between 0 and 336),
  horizon_days int not null default 45 check (horizon_days between 1 and 180),
  closed_dates date[] not null default '{}',
  tz text not null default 'Asia/Damascus',
  templates jsonb not null default '{}'
);
insert into public.booking_settings (id) values (1) on conflict do nothing;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled','completed','no_show')),
  name text not null check (length(name) between 2 and 80),
  phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  lang text not null default 'ar' check (lang in ('ar','en')),
  occasion text not null default '' check (length(occasion) <= 60),
  dresses text[] not null default '{}' check (cardinality(dresses) <= 12),
  note text not null default '' check (length(note) <= 600),
  staff_note text not null default '' check (length(staff_note) <= 1000),
  check (ends_at > starts_at)
);
-- The database itself refuses two live appointments that overlap.
do $$ begin
  alter table public.appointments add constraint appointments_no_overlap
    exclude using gist (tstzrange(starts_at, ends_at) with &&) where (status in ('pending','approved'));
exception when duplicate_object or duplicate_table then null; end $$;
create index if not exists appointments_phone on public.appointments (phone, status);

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','in_progress','done')),
  name text not null check (length(name) between 2 and 80),
  phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  lang text not null default 'ar' check (lang in ('ar','en')),
  message text not null check (length(message) between 2 and 1500),
  dresses text[] not null default '{}' check (cardinality(dresses) <= 30),
  staff_note text not null default '' check (length(staff_note) <= 1000)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  name text not null check (length(name) between 2 and 80),
  lang text not null default 'ar' check (lang in ('ar','en')),
  message text not null check (length(message) between 5 and 800)
);

-- Daily totals only. No visitor, address or device is ever stored.
create table if not exists public.event_counts (
  day date not null,
  kind text not null check (kind in ('view','dress','collection','whatsapp','wishlist','finder','appointment','inquiry')),
  ref text not null default '',
  n bigint not null default 0,
  primary key (day, kind, ref)
);

alter table public.admins           enable row level security;
alter table public.booking_settings enable row level security;
alter table public.appointments     enable row level security;
alter table public.inquiries        enable row level security;
alter table public.reviews          enable row level security;
alter table public.event_counts     enable row level security;

do $$ declare t text; begin
  foreach t in array array['booking_settings','appointments','inquiries','reviews','event_counts'] loop
    execute format('drop policy if exists staff on public.%I', t);
    execute format('create policy staff on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Every free slot between two dates, computed from the settings. Reveals nothing about who booked.
create or replace function public.open_slots(p_from date, p_to date)
returns table (starts_at timestamptz) language sql stable security definer set search_path = '' as $$
  with s as (select * from public.booking_settings where id = 1 and enabled),
  days as (
    select d::date as d, s.*, s.weekly -> extract(dow from d)::int::text as h
    from s, generate_series(
      greatest(p_from, (now() at time zone s.tz)::date)::timestamp,
      least(p_to, (now() at time zone s.tz)::date + s.horizon_days)::timestamp, interval '1 day') d
  ),
  slots as (
    select (g at time zone days.tz) as a, (g at time zone days.tz) + make_interval(mins => slot_minutes) as b, lead_hours
    from days, generate_series(d + (h ->> 0)::time, d + (h ->> 1)::time - make_interval(mins => slot_minutes), make_interval(mins => slot_minutes)) g
    where jsonb_typeof(h) = 'array' and not (d = any (closed_dates))
  )
  select a from slots
  where a >= now() + make_interval(hours => lead_hours)
    and not exists (select 1 from public.appointments x
      where x.status in ('pending','approved') and tstzrange(x.starts_at, x.ends_at) && tstzrange(a, b))
  order by a
$$;

create or replace function public.clean_phone(p text) returns text
language sql immutable set search_path = '' as $$ select regexp_replace(coalesce(p,''), '[^0-9+]', '', 'g') $$;

create or replace function public.bump(p_kind text, p_ref text) returns void
language sql security definer set search_path = '' as $$
  insert into public.event_counts as e (day, kind, ref, n)
  values ((now() at time zone 'Asia/Damascus')::date, p_kind, p_ref, 1)
  on conflict (day, kind, ref) do update set n = e.n + 1
$$;

create or replace function public.request_appointment(
  p_starts_at timestamptz, p_name text, p_phone text, p_lang text default 'ar',
  p_occasion text default '', p_dresses text[] default '{}', p_note text default '')
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text; v_min int; v_phone text := public.clean_phone(p_phone);
begin
  if p_starts_at is null or not exists (
    select 1 from public.open_slots((p_starts_at - interval '1 day')::date, (p_starts_at + interval '1 day')::date) o
    where o.starts_at = p_starts_at) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;
  if (select count(*) from public.appointments where phone = v_phone and status = 'pending') >= 2
     or (select count(*) from public.appointments where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  select slot_minutes into v_min from public.booking_settings where id = 1;
  insert into public.appointments (starts_at, ends_at, name, phone, lang, occasion, dresses, note)
  values (p_starts_at, p_starts_at + make_interval(mins => v_min), trim(p_name), v_phone, p_lang,
          coalesce(p_occasion,''), coalesce(p_dresses,'{}'), coalesce(p_note,''))
  returning code into v_code;
  perform public.bump('appointment', '');
  return v_code;
exception when exclusion_violation then
  raise exception 'slot_taken' using errcode = 'P0001';
end $$;

create or replace function public.send_inquiry(
  p_name text, p_phone text, p_message text, p_lang text default 'ar', p_dresses text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare v_phone text := public.clean_phone(p_phone);
begin
  if (select count(*) from public.inquiries where phone = v_phone and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.inquiries where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into public.inquiries (name, phone, message, lang, dresses)
  values (trim(p_name), v_phone, trim(p_message), p_lang, coalesce(p_dresses,'{}'));
  perform public.bump('inquiry', '');
end $$;

create or replace function public.submit_review(p_name text, p_message text, p_lang text default 'ar')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reviews where created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  insert into public.reviews (name, message, lang) values (trim(p_name), trim(p_message), p_lang);
end $$;

create or replace function public.track(p_kind text, p_ref text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_kind not in ('view','dress','collection','whatsapp','wishlist','finder') then return; end if;
  if coalesce(p_ref,'') !~ '^[A-Za-z0-9/_-]{0,60}$' then return; end if;
  -- cap how many different refs one day can hold, so nobody can fill the table
  if (select count(*) from public.event_counts where day = (now() at time zone 'Asia/Damascus')::date) > 2000 then return; end if;
  perform public.bump(p_kind, coalesce(p_ref,''));
end $$;

create or replace function public.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists touch on public.appointments;
create trigger touch before update on public.appointments for each row execute function public.touch();

-- Permissions: start from nothing, then open exactly what is needed.
revoke all on public.admins, public.booking_settings, public.appointments, public.inquiries, public.reviews, public.event_counts from public, anon, authenticated;
revoke all on function public.is_admin(), public.open_slots(date,date), public.clean_phone(text), public.bump(text,text),
  public.request_appointment(timestamptz,text,text,text,text,text[],text), public.send_inquiry(text,text,text,text,text[]),
  public.submit_review(text,text,text), public.track(text,text), public.touch() from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.appointments, public.inquiries, public.reviews to authenticated;
grant select, update on public.booking_settings to authenticated;
grant select on public.event_counts to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.open_slots(date,date),
  public.request_appointment(timestamptz,text,text,text,text,text[],text), public.send_inquiry(text,text,text,text,text[]),
  public.submit_review(text,text,text), public.track(text,text) to anon, authenticated;

-- LAST STEP, once: create your user in Authentication > Users > Add user,
-- then run this line with that user's email:
--   insert into public.admins select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
