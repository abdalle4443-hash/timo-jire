import { ApiError, dbRequest, rpcRequest } from "./supabase";

export type Role = "customer" | "barber" | "manager" | "owner" | "super_admin";
export type BookingStatus = "pending" | "confirmed" | "in_service" | "completed" | "cancelled" | "no_show";
export type QueueStatus = "waiting" | "called" | "in_service" | "completed" | "skipped" | "cancelled";
export type PayMethod = "cash" | "evc_plus" | "zaad";

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: string | null;
};
export type Shop = {
  id: string;
  created_by: string | null;
  name: string;
  slug: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  cover_image_url: string | null;
  timezone: string | null;
  is_active: boolean;
  created_at: string;
};
export type Membership = {
  id: string;
  shop_id: string;
  user_id: string;
  role: Role;
  is_active: boolean;
};
export type Service = {
  id: string;
  shop_id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  is_active: boolean;
};
export type Barber = {
  id: string;
  shop_id: string;
  user_id: string | null;
  display_name: string;
  bio: string | null;
  is_active: boolean;
};
export type Chair = {
  id: string;
  shop_id: string;
  barber_id: string | null;
  name: string;
  is_active: boolean;
};
export type ShopHours = {
  id: string;
  shop_id: string;
  weekday: number; // JS getDay(): 0=Sunday … 5=Friday … 6=Saturday
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
};
export type Booking = {
  id: string;
  shop_id: string;
  customer_id: string;
  service_id: string;
  barber_id: string | null;
  chair_id: string | null;
  starts_at: string;
  ends_at: string | null;
  status: BookingStatus;
  customer_name?: string | null;
  customer_phone?: string | null;
  created_at: string;
};
export type QueueEntry = {
  id: string;
  shop_id: string;
  booking_id: string | null;
  customer_id: string;
  service_id: string | null;
  barber_id: string | null;
  chair_id: string | null;
  position: number;
  status: QueueStatus;
  queue_date: string;
  called_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  customer_name?: string | null;
  created_at: string;
};
export type Payment = {
  id: string;
  shop_id: string;
  booking_id: string | null;
  queue_entry_id: string | null;
  customer_id: string | null;
  amount: number;
  method: PayMethod;
  status: "paid" | "unpaid" | "refunded";
  paid_at: string | null;
  recorded_by: string | null;
  created_at: string;
};
export type Review = {
  id: string;
  shop_id: string;
  queue_entry_id: string;
  customer_id: string;
  barber_id: string | null;
  chair_id: string | null;
  barber_rating: number;
  chair_rating: number;
  feedback: string | null;
  created_at: string;
};
export type RatingSummary = { average_rating: number | null; review_count: number };

const enc = encodeURIComponent;
const RETURN = "return=representation";

/** True once the completion migration (customer_name columns) has been applied. */
let nameColumnsCache: boolean | null = null;
export async function hasNameColumns(): Promise<boolean> {
  if (nameColumnsCache !== null) return nameColumnsCache;
  try {
    await dbRequest("bookings", { query: "select=customer_name&limit=0", anon: true });
    nameColumnsCache = true;
  } catch {
    nameColumnsCache = false;
  }
  return nameColumnsCache;
}

// ---------- profiles / memberships ----------
export async function getMyProfile(userId: string): Promise<Profile | null> {
  const rows = await dbRequest<Profile[]>("profiles", { query: `select=*&id=eq.${userId}&limit=1` });
  return rows[0] ?? null;
}
export async function updateMyProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  await dbRequest("profiles", { method: "PATCH", query: `id=eq.${userId}`, body: patch, prefer: RETURN });
}
export async function getMyMemberships(userId: string): Promise<Membership[]> {
  return dbRequest<Membership[]>("shop_memberships", {
    query: `select=*&user_id=eq.${userId}&is_active=eq.true`,
  });
}

// ---------- shops & catalog ----------
export async function listShops(): Promise<Shop[]> {
  return dbRequest<Shop[]>("shops", {
    query: "select=*&is_active=eq.true&order=created_at.asc",
    anon: true,
  });
}
export async function getShop(shopId: string): Promise<Shop | null> {
  const rows = await dbRequest<Shop[]>("shops", { query: `select=*&id=eq.${shopId}&limit=1`, anon: true });
  return rows[0] ?? null;
}
export async function createShop(input: {
  name: string;
  city?: string;
  address?: string;
  phone?: string;
  description?: string;
  createdBy: string;
}): Promise<Shop> {
  const slugBase = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shop";
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 7)}`;
  const rows = await dbRequest<Shop[]>("shops", {
    method: "POST",
    body: {
      name: input.name,
      slug,
      city: input.city || null,
      address: input.address || null,
      phone: input.phone || null,
      description: input.description || null,
      created_by: input.createdBy,
      is_active: true,
    },
    prefer: RETURN,
  });
  return rows[0];
}
export async function updateShop(shopId: string, patch: Partial<Shop>): Promise<void> {
  await dbRequest("shops", { method: "PATCH", query: `id=eq.${shopId}`, body: patch, prefer: RETURN });
}

export async function listServices(shopId: string, activeOnly = true): Promise<Service[]> {
  return dbRequest<Service[]>("services", {
    query: `select=*&shop_id=eq.${shopId}${activeOnly ? "&is_active=eq.true" : ""}&order=created_at.asc`,
    anon: true,
  });
}
export async function listBarbers(shopId: string, activeOnly = true): Promise<Barber[]> {
  return dbRequest<Barber[]>("barber_profiles", {
    query: `select=*&shop_id=eq.${shopId}${activeOnly ? "&is_active=eq.true" : ""}&order=created_at.asc`,
    anon: true,
  });
}
export async function listChairs(shopId: string, activeOnly = true): Promise<Chair[]> {
  return dbRequest<Chair[]>("chairs", {
    query: `select=*&shop_id=eq.${shopId}${activeOnly ? "&is_active=eq.true" : ""}&order=created_at.asc`,
    anon: true,
  });
}
export async function listHours(shopId: string): Promise<ShopHours[]> {
  return dbRequest<ShopHours[]>("shop_hours", {
    query: `select=*&shop_id=eq.${shopId}&order=weekday.asc`,
    anon: true,
  });
}

async function crud<T extends { id: string }>(
  table: string,
  op: "insert" | "update" | "delete",
  body?: Record<string, unknown>,
  id?: string,
): Promise<T | null> {
  if (op === "insert") {
    const rows = await dbRequest<T[]>(table, { method: "POST", body, prefer: RETURN });
    return rows[0] ?? null;
  }
  if (op === "update") {
    const rows = await dbRequest<T[]>(table, { method: "PATCH", query: `id=eq.${id}`, body, prefer: RETURN });
    return rows[0] ?? null;
  }
  await dbRequest(table, { method: "DELETE", query: `id=eq.${id}`, prefer: RETURN });
  return null;
}
export const insertService = (b: Record<string, unknown>) => crud<Service>("services", "insert", b);
export const updateService = (id: string, b: Record<string, unknown>) => crud<Service>("services", "update", b, id);
export const deleteService = (id: string) => crud<Service>("services", "delete", undefined, id);
export const insertBarber = (b: Record<string, unknown>) => crud<Barber>("barber_profiles", "insert", b);
export const updateBarber = (id: string, b: Record<string, unknown>) => crud<Barber>("barber_profiles", "update", b, id);
export const deleteBarber = (id: string) => crud<Barber>("barber_profiles", "delete", undefined, id);
export const insertChair = (b: Record<string, unknown>) => crud<Chair>("chairs", "insert", b);
export const updateChair = (id: string, b: Record<string, unknown>) => crud<Chair>("chairs", "update", b, id);
export const deleteChair = (id: string) => crud<Chair>("chairs", "delete", undefined, id);

/** Ensure 7 shop_hours rows exist (Friday closed). No-op if a trigger already seeded them. */
export async function ensureHours(shopId: string): Promise<ShopHours[]> {
  const existing = await listHours(shopId);
  if (existing.length >= 7) return existing;
  const have = new Set(existing.map((h) => h.weekday));
  const rows = [0, 1, 2, 3, 4, 5, 6]
    .filter((d) => !have.has(d))
    .map((d) => ({
      shop_id: shopId,
      weekday: d,
      opens_at: d === 5 ? null : "08:00",
      closes_at: d === 5 ? null : "20:00",
      is_closed: d === 5,
    }));
  if (rows.length) {
    await dbRequest("shop_hours", { method: "POST", body: rows, prefer: RETURN });
  }
  return listHours(shopId);
}
export async function updateHoursRow(id: string, patch: Partial<ShopHours>): Promise<void> {
  await dbRequest("shop_hours", { method: "PATCH", query: `id=eq.${id}`, body: patch, prefer: RETURN });
}

// ---------- ratings ----------
export async function barberRatings(barberIds: string[]): Promise<Map<string, RatingSummary>> {
  const map = new Map<string, RatingSummary>();
  if (!barberIds.length) return map;
  try {
    const rows = await dbRequest<Array<{ barber_id: string } & RatingSummary>>("barber_rating_summary", {
      query: `select=*&barber_id=in.(${barberIds.join(",")})`,
      anon: true,
    });
    rows.forEach((r) => map.set(r.barber_id, r));
  } catch {
    /* view may be restricted pre-migration; ratings show as new */
  }
  return map;
}
export async function chairRatings(chairIds: string[]): Promise<Map<string, RatingSummary>> {
  const map = new Map<string, RatingSummary>();
  if (!chairIds.length) return map;
  try {
    const rows = await dbRequest<Array<{ chair_id: string } & RatingSummary>>("chair_rating_summary", {
      query: `select=*&chair_id=in.(${chairIds.join(",")})`,
      anon: true,
    });
    rows.forEach((r) => map.set(r.chair_id, r));
  } catch {
    /* ignore */
  }
  return map;
}

// ---------- bookings & queue ----------
export function todayISO(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Busy intervals for a barber on a date. Uses RPC when available (privacy-safe). */
export async function busySlots(
  shopId: string,
  barberId: string,
  dateISO: string,
): Promise<Array<{ starts_at: string; ends_at: string }>> {
  try {
    return await rpcRequest<Array<{ starts_at: string; ends_at: string }>>("busy_slots", {
      p_shop_id: shopId,
      p_barber_id: barberId,
      p_date: dateISO,
    });
  } catch {
    const from = `${dateISO}T00:00:00`;
    const to = `${dateISO}T23:59:59`;
    const rows = await dbRequest<Booking[]>("bookings", {
      query:
        `select=starts_at,ends_at&shop_id=eq.${shopId}&barber_id=eq.${barberId}` +
        `&starts_at=gte.${enc(from)}&starts_at=lte.${enc(to)}&status=in.(pending,confirmed,in_service)`,
      anon: true,
    }).catch(() => [] as Booking[]);
    return rows.map((r) => ({ starts_at: r.starts_at, ends_at: r.ends_at || r.starts_at }));
  }
}

export type BookingInput = {
  shopId: string;
  customerId: string;
  serviceId: string;
  barberId: string;
  chairId: string | null;
  startsAt: Date;
  durationMinutes: number;
  customerName?: string;
  customerPhone?: string;
};

/**
 * Create booking + queue entry. Tries the atomic RPC from the migration first;
 * falls back to two inserts with position retry (pre-migration behaviour).
 */
export async function createBookingWithQueue(
  input: BookingInput,
): Promise<{ booking: Booking; entry: QueueEntry }> {
  const startsAt = input.startsAt;
  const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60000);
  const queueDate = todayISO(startsAt);
  try {
    const result = await rpcRequest<{ booking: Booking; queue_entry: QueueEntry }>(
      "create_booking_with_queue",
      {
        p_shop_id: input.shopId,
        p_service_id: input.serviceId,
        p_barber_id: input.barberId,
        p_chair_id: input.chairId,
        p_starts_at: startsAt.toISOString(),
        p_ends_at: endsAt.toISOString(),
        p_customer_name: input.customerName || null,
        p_customer_phone: input.customerPhone || null,
      },
    );
    if (result?.booking && result?.queue_entry) {
      return { booking: result.booking, entry: result.queue_entry };
    }
    throw new ApiError("RPC returned no booking", 500);
  } catch (e) {
    // PGRST202 = function not found (migration not applied yet) → fallback path.
    const code = e instanceof ApiError ? e.code : undefined;
    if (code && code !== "PGRST202" && code !== "404") throw e;
  }

  const withNames = await hasNameColumns();
  const bookingBody: Record<string, unknown> = {
    shop_id: input.shopId,
    customer_id: input.customerId,
    service_id: input.serviceId,
    barber_id: input.barberId,
    chair_id: input.chairId,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    status: "confirmed",
    ...(withNames && input.customerName ? { customer_name: input.customerName } : {}),
    ...(withNames && input.customerPhone ? { customer_phone: input.customerPhone } : {}),
  };
  const bookingRows = await dbRequest<Booking[]>("bookings", {
    method: "POST",
    body: bookingBody,
    prefer: RETURN,
  });
  const booking = bookingRows[0];

  // Position = max active position for this barber today + 1, with conflict retry.
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await dbRequest<QueueEntry[]>("queue_entries", {
      query:
        `select=position&shop_id=eq.${input.shopId}&barber_id=eq.${input.barberId}` +
        `&queue_date=eq.${queueDate}&status=in.(waiting,called,in_service)&order=position.desc&limit=1`,
      anon: true,
    }).catch(() => [] as QueueEntry[]);
    const position = (existing[0]?.position ?? 0) + 1;
    try {
      const entryRows = await dbRequest<QueueEntry[]>("queue_entries", {
        method: "POST",
        body: {
          shop_id: input.shopId,
          booking_id: booking.id,
          customer_id: input.customerId,
          service_id: input.serviceId,
          barber_id: input.barberId,
          chair_id: input.chairId,
          position,
          status: "waiting",
          queue_date: queueDate,
          ...(withNames && input.customerName ? { customer_name: input.customerName } : {}),
        },
        prefer: RETURN,
      });
      return { booking, entry: entryRows[0] };
    } catch (err) {
      lastError = err;
      const code = err instanceof ApiError ? err.code : undefined;
      if (code !== "23505") break; // only retry unique-position conflicts
    }
  }
  throw lastError instanceof Error ? lastError : new ApiError("Queue entry failed");
}

export async function myBookings(customerId: string): Promise<Booking[]> {
  return dbRequest<Booking[]>("bookings", {
    query: `select=*&customer_id=eq.${customerId}&order=starts_at.desc&limit=50`,
  });
}
export async function myQueueEntries(customerId: string): Promise<QueueEntry[]> {
  return dbRequest<QueueEntry[]>("queue_entries", {
    query: `select=*&customer_id=eq.${customerId}&order=created_at.desc&limit=50`,
  });
}
export async function shopQueue(shopId: string, dateISO = todayISO()): Promise<QueueEntry[]> {
  return dbRequest<QueueEntry[]>("queue_entries", {
    query:
      `select=*&shop_id=eq.${shopId}&queue_date=eq.${dateISO}` +
      `&status=in.(waiting,called,in_service)&order=barber_id.asc,position.asc`,
    anon: true,
  });
}
export async function shopBookingsOn(shopId: string, dateISO: string): Promise<Booking[]> {
  const from = `${dateISO}T00:00:00`;
  const to = `${dateISO}T23:59:59`;
  return dbRequest<Booking[]>("bookings", {
    query:
      `select=*&shop_id=eq.${shopId}&starts_at=gte.${enc(from)}&starts_at=lte.${enc(to)}` +
      `&order=starts_at.asc`,
    anon: true,
  });
}

/** People ahead of an entry (same shop+barber+date, active, lower position). */
export async function queueAhead(entry: QueueEntry): Promise<{ ahead: number; waitMinutes: number }> {
  try {
    const rows = await rpcRequest<Array<{ ahead: number; wait_minutes: number }>>("queue_ahead_count", {
      p_queue_entry_id: entry.id,
    });
    if (rows?.[0]) return { ahead: rows[0].ahead, waitMinutes: rows[0].wait_minutes };
  } catch {
    /* fall through to direct query */
  }
  const rows = await dbRequest<QueueEntry[]>("queue_entries", {
    query:
      `select=id,service_id&shop_id=eq.${entry.shop_id}&barber_id=eq.${entry.barber_id}` +
      `&queue_date=eq.${entry.queue_date}&status=in.(waiting,called,in_service)&position=lt.${entry.position}`,
    anon: true,
  }).catch(() => [] as QueueEntry[]);
  return { ahead: rows.length, waitMinutes: rows.length * 25 };
}

export async function updateQueueStatus(id: string, status: QueueStatus): Promise<QueueEntry> {
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status };
  if (status === "called") patch.called_at = now;
  if (status === "in_service") patch.started_at = now;
  if (status === "completed") patch.completed_at = now;
  const rows = await dbRequest<QueueEntry[]>("queue_entries", {
    method: "PATCH",
    query: `id=eq.${id}`,
    body: patch,
    prefer: RETURN,
  });
  return rows[0];
}
export async function updateBookingStatus(id: string, status: BookingStatus): Promise<void> {
  await dbRequest("bookings", { method: "PATCH", query: `id=eq.${id}`, body: { status }, prefer: RETURN });
}

/** Cancel own booking + its queue entry. */
export async function cancelBooking(booking: Booking): Promise<void> {
  await updateBookingStatus(booking.id, "cancelled");
  const entries = await dbRequest<QueueEntry[]>("queue_entries", {
    query: `select=id&booking_id=eq.${booking.id}&status=in.(waiting,called)`,
  }).catch(() => [] as QueueEntry[]);
  for (const e of entries) {
    await updateQueueStatus(e.id, "cancelled").catch(() => undefined);
  }
}

// ---------- payments ----------
export async function recordPayment(input: {
  shopId: string;
  bookingId: string | null;
  queueEntryId: string | null;
  customerId: string | null;
  amount: number;
  method: PayMethod;
  status: "paid" | "unpaid";
  recordedBy: string;
}): Promise<Payment> {
  const rows = await dbRequest<Payment[]>("payments", {
    method: "POST",
    body: {
      shop_id: input.shopId,
      booking_id: input.bookingId,
      queue_entry_id: input.queueEntryId,
      customer_id: input.customerId,
      amount: input.amount,
      method: input.method,
      status: input.status,
      paid_at: input.status === "paid" ? new Date().toISOString() : null,
      recorded_by: input.recordedBy,
    },
    prefer: RETURN,
  });
  return rows[0];
}
export async function setPaymentStatus(id: string, status: "paid" | "unpaid"): Promise<void> {
  await dbRequest("payments", {
    method: "PATCH",
    query: `id=eq.${id}`,
    body: { status, paid_at: status === "paid" ? new Date().toISOString() : null },
    prefer: RETURN,
  });
}
export async function shopPayments(shopId: string, limit = 200): Promise<Payment[]> {
  return dbRequest<Payment[]>("payments", {
    query: `select=*&shop_id=eq.${shopId}&order=created_at.desc&limit=${limit}`,
    anon: true,
  });
}

// ---------- reviews ----------
export async function submitReview(input: {
  shopId: string;
  queueEntryId: string;
  customerId: string;
  barberId: string | null;
  chairId: string | null;
  barberRating: number;
  chairRating: number;
  feedback: string;
}): Promise<Review> {
  const rows = await dbRequest<Review[]>("reviews", {
    method: "POST",
    body: {
      shop_id: input.shopId,
      queue_entry_id: input.queueEntryId,
      customer_id: input.customerId,
      barber_id: input.barberId,
      chair_id: input.chairId,
      barber_rating: input.barberRating,
      chair_rating: input.chairRating,
      feedback: input.feedback || null,
    },
    prefer: RETURN,
  });
  return rows[0];
}
export async function shopReviews(shopId: string, limit = 50): Promise<Review[]> {
  return dbRequest<Review[]>("reviews", {
    query: `select=*&shop_id=eq.${shopId}&order=created_at.desc&limit=${limit}`,
    anon: true,
  });
}
export async function myReviews(customerId: string): Promise<Review[]> {
  return dbRequest<Review[]>("reviews", {
    query: `select=*&customer_id=eq.${customerId}&order=created_at.desc&limit=50`,
  });
}

export function ticketCode(entry: Pick<QueueEntry, "position">): string {
  return `TJ-${String(entry.position).padStart(3, "0")}`;
}

export const COVER_IMAGES = [
  "/images/shop-atelier.jpg",
  "/images/shop-noir.jpg",
  "/images/shop-craft.jpg",
  "/images/shop-vintage.jpg",
];
export const BARBER_IMAGES = [
  "/images/barber-adam.jpg",
  "/images/barber-malik.jpg",
  "/images/barber-sam.jpg",
];
export function coverFor(shop: Shop, index = 0): string {
  return shop.cover_image_url || COVER_IMAGES[index % COVER_IMAGES.length];
}
export function barberImage(index = 0): string {
  return BARBER_IMAGES[index % BARBER_IMAGES.length];
}
