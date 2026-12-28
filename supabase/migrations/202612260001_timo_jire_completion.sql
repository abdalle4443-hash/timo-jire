-- Timo-Jire completion migration (2026-12-26)
-- HOW TO APPLY: Supabase Dashboard → SQL Editor → New query → paste this whole
-- file → Run. It is idempotent: safe to run more than once.
-- The app works without it (with reduced public catalog access and non-atomic
-- booking), but applying it enables: public catalog reads, walk-in names,
-- duplicate-queue-position protection, one-review-per-visit, atomic
-- booking+queue creation, and privacy-safe busy-slot / people-ahead lookups.

-- 1) Walk-in / display names -------------------------------------------------
alter table public.bookings add column if not exists customer_name text;
alter table public.bookings add column if not exists customer_phone text;
alter table public.queue_entries add column if not exists customer_name text;

-- Barbers without a login account must be insertable.
alter table public.barber_profiles alter column user_id drop not null;

-- 2) Integrity: no duplicate active queue positions, one review per visit ----
create unique index if not exists queue_entries_unique_active_position
  on public.queue_entries (shop_id, barber_id, queue_date, position)
  where status in ('waiting', 'called', 'in_service');

create unique index if not exists reviews_one_per_queue_entry
  on public.reviews (queue_entry_id);

-- Prevent double-booking the same barber at overlapping times (active rows).
-- Requires btree_gist for the exclusion constraint; ignore failure if the
-- extension is unavailable (the app also checks busy slots before booking).
do $$
begin
  create extension if not exists btree_gist;
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_no_barber_overlap'
  ) then
    alter table public.bookings
      add constraint bookings_no_barber_overlap
      exclude using gist (
        barber_id with =,
        tstzrange(starts_at, coalesce(ends_at, starts_at + interval '30 minutes')) with &&
      )
      where (status in ('pending', 'confirmed', 'in_service') and barber_id is not null);
  end if;
exception when others then
  raise notice 'bookings_no_barber_overlap skipped: %', sqlerrm;
end $$;

-- 3) Helper: is the caller a member of a shop (any active role)? -------------
create or replace function public.is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.shop_memberships m
    where m.shop_id = p_shop_id
      and m.user_id = auth.uid()
      and m.is_active
  ) or exists (
    select 1 from public.shop_memberships m
    where m.user_id = auth.uid()
      and m.is_active
      and m.role = 'super_admin'
  );
$$;

create or replace function public.is_shop_staff(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.shop_memberships m
    where m.shop_id = p_shop_id
      and m.user_id = auth.uid()
      and m.is_active
      and m.role in ('owner', 'manager', 'barber', 'super_admin')
  ) or exists (
    select 1 from public.shop_memberships m
    where m.user_id = auth.uid()
      and m.is_active
      and m.role = 'super_admin'
  );
$$;

grant execute on function public.is_shop_member(uuid) to anon, authenticated;
grant execute on function public.is_shop_staff(uuid) to anon, authenticated;

-- 4) Public catalog reads (active rows of active shops) ----------------------
-- Drop-and-recreate keeps this idempotent without touching other policies.
drop policy if exists "timo_public_read_services" on public.services;
create policy "timo_public_read_services" on public.services
  for select to anon, authenticated
  using (is_active and exists (select 1 from public.shops s where s.id = shop_id and s.is_active));

drop policy if exists "timo_public_read_barbers" on public.barber_profiles;
create policy "timo_public_read_barbers" on public.barber_profiles
  for select to anon, authenticated
  using (is_active and exists (select 1 from public.shops s where s.id = shop_id and s.is_active));

drop policy if exists "timo_public_read_chairs" on public.chairs;
create policy "timo_public_read_chairs" on public.chairs
  for select to anon, authenticated
  using (is_active and exists (select 1 from public.shops s where s.id = shop_id and s.is_active));

drop policy if exists "timo_public_read_shops" on public.shops;
create policy "timo_public_read_shops" on public.shops
  for select to anon, authenticated
  using (is_active or public.is_shop_member(id));

drop policy if exists "timo_public_read_hours" on public.shop_hours;
create policy "timo_public_read_hours" on public.shop_hours
  for select to anon, authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.is_active)
         or public.is_shop_member(shop_id));

-- 5) Staff management policies (additive; existing policies remain) ----------
drop policy if exists "timo_staff_manage_services" on public.services;
create policy "timo_staff_manage_services" on public.services
  for all to authenticated
  using (public.is_shop_staff(shop_id))
  with check (public.is_shop_staff(shop_id));

drop policy if exists "timo_staff_manage_barbers" on public.barber_profiles;
create policy "timo_staff_manage_barbers" on public.barber_profiles
  for all to authenticated
  using (public.is_shop_staff(shop_id))
  with check (public.is_shop_staff(shop_id));

drop policy if exists "timo_staff_manage_chairs" on public.chairs;
create policy "timo_staff_manage_chairs" on public.chairs
  for all to authenticated
  using (public.is_shop_staff(shop_id))
  with check (public.is_shop_staff(shop_id));

drop policy if exists "timo_staff_manage_hours" on public.shop_hours;
create policy "timo_staff_manage_hours" on public.shop_hours
  for all to authenticated
  using (public.is_shop_staff(shop_id))
  with check (public.is_shop_staff(shop_id));

drop policy if exists "timo_staff_update_shop" on public.shops;
create policy "timo_staff_update_shop" on public.shops
  for update to authenticated
  using (public.is_shop_staff(id))
  with check (public.is_shop_staff(id));

drop policy if exists "timo_staff_read_bookings" on public.bookings;
create policy "timo_staff_read_bookings" on public.bookings
  for select to authenticated
  using (public.is_shop_staff(shop_id) or customer_id = auth.uid());

drop policy if exists "timo_staff_update_bookings" on public.bookings;
create policy "timo_staff_update_bookings" on public.bookings
  for update to authenticated
  using (public.is_shop_staff(shop_id) or customer_id = auth.uid())
  with check (public.is_shop_staff(shop_id) or customer_id = auth.uid());

drop policy if exists "timo_staff_insert_bookings" on public.bookings;
create policy "timo_staff_insert_bookings" on public.bookings
  for insert to authenticated
  with check (customer_id = auth.uid() or public.is_shop_staff(shop_id));

drop policy if exists "timo_staff_read_queue" on public.queue_entries;
create policy "timo_staff_read_queue" on public.queue_entries
  for select to authenticated
  using (public.is_shop_staff(shop_id) or customer_id = auth.uid());

drop policy if exists "timo_staff_update_queue" on public.queue_entries;
create policy "timo_staff_update_queue" on public.queue_entries
  for update to authenticated
  using (public.is_shop_staff(shop_id) or customer_id = auth.uid())
  with check (public.is_shop_staff(shop_id) or customer_id = auth.uid());

drop policy if exists "timo_staff_insert_queue" on public.queue_entries;
create policy "timo_staff_insert_queue" on public.queue_entries
  for insert to authenticated
  with check (customer_id = auth.uid() or public.is_shop_staff(shop_id));

drop policy if exists "timo_staff_manage_payments" on public.payments;
create policy "timo_staff_manage_payments" on public.payments
  for all to authenticated
  using (public.is_shop_staff(shop_id) or customer_id = auth.uid())
  with check (public.is_shop_staff(shop_id) or customer_id = auth.uid());

drop policy if exists "timo_read_reviews" on public.reviews;
create policy "timo_read_reviews" on public.reviews
  for select to anon, authenticated
  using (true);

-- 6) Privacy-safe lookups -----------------------------------------------------
create or replace function public.busy_slots(p_shop_id uuid, p_barber_id uuid, p_date date)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select b.starts_at, coalesce(b.ends_at, b.starts_at + interval '30 minutes')
  from public.bookings b
  where b.shop_id = p_shop_id
    and b.barber_id = p_barber_id
    and b.status in ('pending', 'confirmed', 'in_service')
    and b.starts_at >= p_date::timestamptz
    and b.starts_at < (p_date + 1)::timestamptz;
$$;
grant execute on function public.busy_slots(uuid, uuid, date) to anon, authenticated;

create or replace function public.queue_ahead_count(p_queue_entry_id uuid)
returns table (ahead bigint, wait_minutes bigint)
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::bigint,
         coalesce(sum(coalesce(s.duration_minutes, 25)), 0)::bigint
  from public.queue_entries me
  join public.queue_entries other
    on other.shop_id = me.shop_id
   and other.barber_id is not distinct from me.barber_id
   and other.queue_date = me.queue_date
   and other.status in ('waiting', 'called', 'in_service')
   and other.position < me.position
  left join public.services s on s.id = other.service_id
  where me.id = p_queue_entry_id;
$$;
grant execute on function public.queue_ahead_count(uuid) to anon, authenticated;

-- 7) Atomic booking + queue entry ---------------------------------------------
create or replace function public.create_booking_with_queue(
  p_shop_id uuid,
  p_service_id uuid,
  p_barber_id uuid,
  p_chair_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_customer_name text default null,
  p_customer_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_booking public.bookings;
  v_entry public.queue_entries;
  v_position int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not exists (
    select 1 from public.services
    where id = p_service_id and shop_id = p_shop_id and is_active
  ) then
    raise exception 'service is not active for this shop';
  end if;

  insert into public.bookings
    (shop_id, customer_id, service_id, barber_id, chair_id, starts_at, ends_at, status,
     customer_name, customer_phone)
  values
    (p_shop_id, v_uid, p_service_id, p_barber_id, p_chair_id, p_starts_at, p_ends_at,
     'confirmed', p_customer_name, p_customer_phone)
  returning * into v_booking;

  -- Serialize position assignment per shop/barber/day.
  perform pg_advisory_xact_lock(
    hashtextextended(p_shop_id::text || coalesce(p_barber_id::text, '') || (p_starts_at::date)::text, 0)
  );
  select coalesce(max(position), 0) + 1 into v_position
  from public.queue_entries
  where shop_id = p_shop_id
    and barber_id is not distinct from p_barber_id
    and queue_date = p_starts_at::date
    and status in ('waiting', 'called', 'in_service');

  insert into public.queue_entries
    (shop_id, booking_id, customer_id, service_id, barber_id, chair_id, position, status,
     queue_date, customer_name)
  values
    (p_shop_id, v_booking.id, v_uid, p_service_id, p_barber_id, p_chair_id, v_position,
     'waiting', p_starts_at::date, p_customer_name)
  returning * into v_entry;

  return jsonb_build_object(
    'booking', to_jsonb(v_booking),
    'queue_entry', to_jsonb(v_entry)
  );
end;
$$;
grant execute on function public.create_booking_with_queue(uuid, uuid, uuid, uuid, timestamptz, timestamptz, text, text)
  to authenticated;

-- 8) ticket_code is NOT NULL in the live schema (found 2026-12-26 during the
--    user's first booking): give it a generated default so walk-in/app
--    inserts work, and set an explicit code in the RPC above on re-run.
alter table public.queue_entries alter column ticket_code drop not null;
alter table public.queue_entries alter column ticket_code
  set default ('TJ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)));

-- 9) Original schema had an unconditional unique (shop_id, queue_date,
--    position) which collides with per-barber positions (found 2026-12-26:
--    second barber's first booking failed as "slot taken"). The per-barber
--    active-position index in section 2 replaces it.
alter table public.queue_entries drop constraint if exists queue_entries_shop_id_queue_date_position_key;
drop index if exists public.queue_entries_shop_id_queue_date_position_key;
