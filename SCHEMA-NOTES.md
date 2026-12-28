# Timo-Jire — Supabase schema notes (introspected 2026-12-26)

Project: `plnoojfevjfepxovijlx` · URL `https://plnoojfevjfepxovijlx.supabase.co`
Key used: publishable (browser-safe) key from `src/lib/supabase.ts`. No secret/service-role key was used or requested.

## How this was introspected
`GET /rest/v1/` (OpenAPI) now requires a secret API key (`"Secret API key required"`), so the
schema was probed through PostgREST itself with the publishable key:
- Column existence: `select=<candidates>&limit=0`; PostgREST names each missing column
  (`42703 column shops.zzz does not exist`), so candidates were pruned until the query succeeded
  or hit an RLS error (column validation happens before RLS execution).
- Enum values: `?<col>=eq.<value>` returns 200 for valid enum labels, `22P02` for invalid ones.
- Anonymous row access: `select=*&limit=1` per table.

Not discoverable this way: nullability, defaults, unique constraints, exact RLS policy bodies,
trigger bodies. Those are handled defensively in the app and covered by
`supabase/migrations/202612260001_timo_jire_completion.sql`.

## Tables and confirmed columns
- `profiles`: id, full_name, phone, avatar_url, preferred_language (text), created_at, updated_at
  - No global `role` column and no `email` column. Roles live in `shop_memberships`.
- `shops`: id, created_by, name, slug, description, address, city, phone, cover_image_url,
  timezone, is_active, created_at, updated_at
- `shop_memberships`: id, shop_id, user_id, role, is_active, created_at
  - role enum: `customer`, `barber`, `manager`, `owner`, `super_admin`
- `services`: id, shop_id, name, description, price, duration_minutes, is_active, created_at
- `barber_profiles`: id, shop_id, user_id, display_name, bio, is_active, created_at
  - No specialty/avatar/phone columns; the app uses `bio` for specialty text and stock photos.
- `chairs`: id, shop_id, barber_id, name, is_active, created_at
- `shop_hours`: id, shop_id, weekday (smallint), opens_at (time), closes_at (time), is_closed
  - Weekday numbering not directly observable; Friday is 5 in both JS `getDay()` and ISO,
    and the handover says Friday is closed by default, so the app uses JS numbering (0=Sunday).
- `bookings`: id, shop_id, customer_id, service_id, barber_id, chair_id, starts_at, ends_at,
  status, created_at, updated_at
  - status enum: `pending`, `confirmed`, `in_service`, `completed`, `cancelled`, `no_show`
  - No notes/customer_name/price columns (migration adds `customer_name`, `customer_phone`).
- `queue_entries`: id, shop_id, booking_id, customer_id, service_id, barber_id, chair_id,
  position, status, queue_date, called_at, started_at, completed_at, created_at
  - status enum: `waiting`, `called`, `in_service`, `completed`, `skipped`, `cancelled`
  - No walk-in name column (migration adds `customer_name`).
- `payments`: id, shop_id, booking_id, queue_entry_id, customer_id, amount, method, status,
  paid_at, recorded_by, created_at
  - method enum: `cash`, `evc_plus`, `zaad`
  - status enum: `paid`, `unpaid`, `refunded`
- `reviews`: id, shop_id, queue_entry_id, customer_id, barber_id, chair_id, barber_rating,
  chair_rating, feedback, created_at
  - No booking_id column; reviews attach via `queue_entry_id` (exact barber + chair).

## Views
- `barber_rating_summary`: barber_id, average_rating, review_count
- `chair_rating_summary`: chair_id, average_rating, review_count
- Both `security_invoker=true` per handover.

## Anonymous (publishable key, no session) access observed
- Readable (200, empty): profiles, shops, shop_memberships, shop_hours, bookings,
  queue_entries, payments, reviews — RLS still decides which rows are visible.
- Blocked: services, barber_profiles, chairs →
  `401 permission denied for function is_shop_member`.
  Anonymous visitors therefore cannot load a shop's services/barbers/chairs until the
  migration grants public read of active catalog rows (or they sign in, if policies allow).
  The app degrades gracefully: discovery works logged-out; catalog prompts sign-in if blocked.

## Auth observations (2026-12-26)
- Sign-up with a reserved/fake domain is rejected (`Email address ... is invalid`) —
  Supabase validates deliverability.
- Sign-up with a real address returned `429 email rate limit exceeded` (built-in email
  sender limit on the free plan). Live end-to-end test account creation was blocked by this
  at introspection time; see README "Remaining limitations" and the test report.
- One pre-existing auth user exists (not created by this work; untouched).
- Catalog is empty: no shops/services/barbers/chairs rows.

## Known gaps the migration file addresses
1. Public read policies for active services/barber_profiles/chairs of active shops
   (+ `grant execute` on helper functions to anon/authenticated as needed).
2. `customer_name`/`customer_phone` on bookings, `customer_name` on queue_entries (walk-ins).
3. Unique partial index preventing duplicate active queue positions per shop/barber/date.
4. Unique index: one review per queue entry.
5. RPC `create_booking_with_queue(...)` for atomic booking + queue entry + position.
6. RPCs `busy_slots(...)` and `queue_ahead_count(...)` so customers can see taken times and
   people-ahead without exposing other customers' rows through RLS.
7. `barber_profiles.user_id` nullable (barbers without login accounts), if not already.
8. Policies letting shop members (owner/manager/barber) manage queue/bookings/payments and
   create walk-in rows; super_admin membership read/manage across shops.
