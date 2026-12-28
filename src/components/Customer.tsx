import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  Scissors,
  Search,
  Star,
  Store,
  Ticket,
  UsersRound,
} from "lucide-react";
import {
  barberImage,
  barberRatings,
  busySlots,
  cancelBooking,
  coverFor,
  createBookingWithQueue,
  listBarbers,
  listChairs,
  listHours,
  listServices,
  listShops,
  myBookings,
  myQueueEntries,
  myReviews,
  queueAhead,
  recordPayment,
  submitReview,
  ticketCode,
  todayISO,
  updateMyProfile,
  type Barber,
  type Booking,
  type Chair,
  type PayMethod,
  type Profile,
  type QueueEntry,
  type RatingSummary,
  type Service,
  type Shop,
  type ShopHours,
} from "../lib/api";
import { DAY_NAMES, useLang, type TKey } from "../lib/i18n";
import type { AuthUser } from "../lib/supabase";
import type { View } from "../types";
import { EmptyState, Modal, Rating, SectionTitle, SmartImage } from "./ui";

export type BookingResult = {
  booking: Booking;
  entry: QueueEntry;
  shop: Shop;
  service: Service;
  barber: Barber;
  chair: Chair | null;
  method: PayMethod;
};

export function money(n: number): string {
  return `$${Number(n || 0).toFixed(2).replace(/\.00$/, "")}`;
}
export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
export function fmtDate(iso: string, lang: "so" | "en"): string {
  return new Date(iso).toLocaleDateString(lang === "so" ? "so-SO" : "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
function hoursFor(hours: ShopHours[], date: Date): ShopHours | undefined {
  return hours.find((h) => h.weekday === date.getDay());
}
export function shopOpenLabel(hours: ShopHours[], t: (k: TKey) => string): string {
  const today = hoursFor(hours, new Date());
  if (!today || today.is_closed) return t("closedToday");
  return `${t("openUntil")} ${(today.closes_at || "").slice(0, 5)}`;
}

export function usePoll(fn: () => void, ms = 12000) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const id = window.setInterval(() => ref.current(), ms);
    return () => window.clearInterval(id);
  }, [ms]);
}

// ---------------------------------------------------------------- Discover
export function Discover({
  user,
  query,
  setQuery,
  onBook,
  onCreateShop,
}: {
  user: AuthUser | null;
  query: string;
  setQuery: (q: string) => void;
  onBook: (shop: Shop) => void;
  onCreateShop: () => void;
}) {
  const { t } = useLang();
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [hoursMap, setHoursMap] = useState<Map<string, ShopHours[]>>(new Map());
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const rows = await listShops();
      setShops(rows);
      const entries = await Promise.all(
        rows.slice(0, 24).map(async (s) => [s.id, await listHours(s.id).catch(() => [])] as const),
      );
      setHoursMap(new Map(entries));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errGeneric"));
      setShops([]);
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!shops) return [];
    const q = query.trim().toLowerCase();
    if (!q) return shops;
    return shops.filter((s) =>
      [s.name, s.city || "", s.address || "", s.description || ""].join(" ").toLowerCase().includes(q),
    );
  }, [shops, query]);

  return (
    <div className="page-enter mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-9 lg:pb-14">
      <section className="hero-card relative overflow-hidden rounded-[30px] bg-ink text-white">
        <SmartImage src="/images/hero-barber.jpg" alt="" className="absolute inset-0 h-full w-full opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent" />
        <div className="relative max-w-xl p-7 sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 font-ui text-[9px] font-semibold uppercase tracking-[.2em] text-white/85">
            <Scissors size={12} /> {t("heroEyebrow")}
          </span>
          <h1 className="mt-5 font-display text-3xl font-semibold leading-[1.1] tracking-[-.04em] sm:text-[42px]">
            {t("heroTitle")}
          </h1>
          <p className="mt-3 max-w-md font-ui text-sm leading-6 text-white/70">{t("heroSub")}</p>
          <label className="relative mt-6 block max-w-md">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchShops")}
              className="h-12 w-full rounded-full border border-white/20 bg-white pl-11 pr-4 font-ui text-sm text-ink outline-none placeholder:text-muted/70 focus:ring-4 focus:ring-amber/30"
            />
          </label>
        </div>
      </section>

      <div className="mt-9">
        <SectionTitle
          eyebrow="Timo-Jire"
          title={t("discover")}
          action={
            <button onClick={onCreateShop} className="button-secondary !px-4 !py-2.5">
              <Store size={15} /> {t("openYourShop")}
            </button>
          }
        />
        {shops === null ? (
          <p className="py-14 text-center font-ui text-sm text-muted">{t("loading")}</p>
        ) : error ? (
          <EmptyState
            icon={<Store size={26} />}
            title={t("errGeneric")}
            description={error}
            action={<button onClick={load} className="button-primary">{t("retry")}</button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Store size={26} />}
            title={t("noShopsTitle")}
            description={t("noShopsBody")}
            action={
              <button onClick={onCreateShop} className="button-primary">
                <Store size={15} /> {user ? t("openYourShop") : t("signUp")}
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((shop, i) => (
              <article key={shop.id} className="look-card group overflow-hidden rounded-[26px] bg-white">
                <div className="relative">
                  <SmartImage src={coverFor(shop, i)} alt={shop.name} className="h-44 w-full" />
                  <span className="absolute left-4 top-4 rounded-full bg-ink/75 px-3 py-1.5 font-ui text-[9px] font-semibold uppercase tracking-wider text-white backdrop-blur">
                    {shopOpenLabel(hoursMap.get(shop.id) || [], t)}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{shop.name}</h3>
                  {shop.description && (
                    <p className="mt-1.5 line-clamp-2 font-ui text-xs leading-5 text-muted">{shop.description}</p>
                  )}
                  <p className="mt-3 flex items-center gap-1.5 font-ui text-[11px] text-muted">
                    <MapPin size={13} className="text-amber-dark" />
                    {[shop.address, shop.city].filter(Boolean).join(", ") || "—"}
                  </p>
                  <button onClick={() => onBook(shop)} className="button-primary mt-5 w-full justify-center">
                    {t("bookNow")} <ArrowRight size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Booking flow
export function BookingFlow({
  shop,
  user,
  profile,
  onBack,
  onComplete,
  requireAuth,
}: {
  shop: Shop;
  user: AuthUser | null;
  profile: Profile | null;
  onBack: () => void;
  onComplete: (r: BookingResult) => void;
  requireAuth: () => void;
}) {
  const { lang, t } = useLang();
  const [step, setStep] = useState(1);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [chairs, setChairs] = useState<Chair[]>([]);
  const [hours, setHours] = useState<ShopHours[]>([]);
  const [ratings, setRatings] = useState<Map<string, RatingSummary>>(new Map());
  const [loading, setLoading] = useState(true);
  const [catalogBlocked, setCatalogBlocked] = useState(false);
  const [service, setService] = useState<Service | null>(null);
  const [barber, setBarber] = useState<Barber | null>(null);
  const [chair, setChair] = useState<Chair | null>(null);
  const [dateISO, setDateISO] = useState(todayISO());
  const [slot, setSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState<Array<{ starts_at: string; ends_at: string }>>([]);
  const [method, setMethod] = useState<PayMethod>("cash");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setCatalogBlocked(false);
      try {
        const [sv, bb, cc, hh] = await Promise.all([
          listServices(shop.id),
          listBarbers(shop.id),
          listChairs(shop.id),
          listHours(shop.id),
        ]);
        if (!alive) return;
        setServices(sv);
        setBarbers(bb);
        setChairs(cc);
        setHours(hh);
        setRatings(await barberRatings(bb.map((b) => b.id)));
      } catch {
        if (alive) setCatalogBlocked(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [shop.id, user?.id]);

  useEffect(() => {
    if (!barber) return;
    busySlots(shop.id, barber.id, dateISO).then(setBusy).catch(() => setBusy([]));
    setSlot(null);
  }, [shop.id, barber, dateISO]);

  const dates = useMemo(() => {
    const out: Date[] = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      out.push(d);
    }
    return out;
  }, []);

  const slots = useMemo(() => {
    if (!service) return [];
    const date = new Date(`${dateISO}T12:00:00`);
    const h = hoursFor(hours, date);
    if (!h || h.is_closed || !h.opens_at || !h.closes_at) return [];
    const [oh, om] = h.opens_at.split(":").map(Number);
    const [ch, cm] = h.closes_at.split(":").map(Number);
    const open = oh * 60 + om;
    const close = ch * 60 + cm;
    const now = new Date();
    const out: string[] = [];
    for (let m = open; m + service.duration_minutes <= close; m += 30) {
      const start = new Date(`${dateISO}T00:00:00`);
      start.setMinutes(m);
      if (start <= now) continue;
      const end = new Date(start.getTime() + service.duration_minutes * 60000);
      const taken = busy.some((b) => new Date(b.starts_at) < end && new Date(b.ends_at) > start);
      if (!taken) out.push(start.toISOString());
    }
    return out;
  }, [service, hours, dateISO, busy]);

  const barberChairs = useMemo(
    () => (barber ? chairs.filter((c) => c.barber_id === barber.id || !c.barber_id) : chairs),
    [chairs, barber],
  );

  const submit = async () => {
    if (!user) return requireAuth();
    if (!service || !barber || !slot) return;
    setSubmitting(true);
    setError("");
    try {
      const chosenChair = chair || barberChairs[0] || null;
      const { booking, entry } = await createBookingWithQueue({
        shopId: shop.id,
        customerId: user.id,
        serviceId: service.id,
        barberId: barber.id,
        chairId: chosenChair?.id ?? null,
        startsAt: new Date(slot),
        durationMinutes: service.duration_minutes,
        customerName: profile?.full_name || user.user_metadata?.full_name || undefined,
        customerPhone: profile?.phone || undefined,
      });
      await recordPayment({
        shopId: shop.id,
        bookingId: booking.id,
        queueEntryId: entry.id,
        customerId: user.id,
        amount: Number(service.price),
        method,
        status: "unpaid",
        recordedBy: user.id,
      }).catch(() => undefined);
      onComplete({ booking, entry, shop, service, barber, chair: chosenChair, method });
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("errGeneric");
      setError(/duplicate|unique|23505/i.test(msg) ? t("slotTaken") : msg);
      if (barber) busySlots(shop.id, barber.id, dateISO).then(setBusy).catch(() => undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [t("chooseService"), t("chooseBarber"), t("chooseTime"), t("confirmBooking")];

  return (
    <div className="page-enter mx-auto w-full max-w-4xl px-4 pb-28 pt-6 sm:px-6 lg:px-9 lg:pb-14">
      <button onClick={step > 1 ? () => setStep(step - 1) : onBack} className="mb-5 flex items-center gap-2 font-ui text-xs font-semibold text-ink/70 hover:text-ink">
        <ArrowLeft size={16} /> {t("back")}
      </button>
      <div className="relative overflow-hidden rounded-[28px] bg-ink text-white">
        <SmartImage src={coverFor(shop)} alt={shop.name} className="absolute inset-0 h-full w-full opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-transparent" />
        <div className="relative p-7 sm:p-9">
          <h1 className="font-display text-3xl font-semibold tracking-[-.04em]">{shop.name}</h1>
          <p className="mt-2 flex items-center gap-1.5 font-ui text-xs text-white/70">
            <MapPin size={13} /> {[shop.address, shop.city].filter(Boolean).join(", ") || "—"}
            <span className="mx-1">·</span>
            <Clock3 size={13} /> {shopOpenLabel(hours, t)}
          </p>
        </div>
      </div>

      <ol className="mt-7 flex flex-wrap gap-2">
        {steps.map((label, i) => (
          <li
            key={label}
            className={`flex items-center gap-2 rounded-full px-3.5 py-2 font-ui text-[11px] font-semibold ${
              step === i + 1 ? "bg-ink text-amber" : step > i + 1 ? "bg-sand text-ink" : "bg-white text-muted"
            }`}
          >
            {step > i + 1 ? <Check size={12} /> : i + 1} {label}
          </li>
        ))}
      </ol>

      {loading ? (
        <p className="py-16 text-center font-ui text-sm text-muted">{t("loading")}</p>
      ) : catalogBlocked ? (
        <div className="mt-8">
          <EmptyState
            icon={<Scissors size={26} />}
            title={t("loginToBook")}
            description={t("catalogNeedsLogin")}
            action={!user ? <button onClick={requireAuth} className="button-primary">{t("signIn")}</button> : undefined}
          />
        </div>
      ) : (
        <div className="mt-8">
          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {services.length === 0 && <p className="font-ui text-sm text-muted">{t("noShopsBody")}</p>}
              {services.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setService(s);
                    setStep(2);
                  }}
                  className={`rounded-[24px] border bg-white p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${
                    service?.id === s.id ? "border-amber ring-4 ring-amber/15" : "border-ink/[0.07]"
                  }`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-base font-semibold text-ink">{s.name}</span>
                    <span className="font-display text-base font-semibold text-amber-dark">{money(Number(s.price))}</span>
                  </span>
                  {s.description && <span className="mt-1.5 block font-ui text-xs leading-5 text-muted">{s.description}</span>}
                  <span className="mt-3 flex items-center gap-1.5 font-ui text-[11px] text-muted">
                    <Clock3 size={13} /> {s.duration_minutes} {t("minutes")}
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {barbers.map((b, i) => {
                const r = ratings.get(b.id);
                return (
                  <button
                    key={b.id}
                    onClick={() => {
                      setBarber(b);
                      setChair(null);
                      setStep(3);
                    }}
                    className={`overflow-hidden rounded-[24px] border bg-white text-left transition hover:-translate-y-0.5 hover:shadow-lg ${
                      barber?.id === b.id ? "border-amber ring-4 ring-amber/15" : "border-ink/[0.07]"
                    }`}
                  >
                    <SmartImage src={barberImage(i)} alt={b.display_name} className="h-36 w-full" position="center 22%" />
                    <span className="block p-4">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold text-ink">{b.display_name}</span>
                        {r && r.review_count > 0 ? (
                          <Rating value={Number(r.average_rating || 0)} reviews={r.review_count} />
                        ) : (
                          <span className="font-ui text-[10px] text-muted">{t("noReviews")}</span>
                        )}
                      </span>
                      {b.bio && <span className="mt-1 block font-ui text-xs text-muted">{b.bio}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {step === 3 && service && barber && (
            <div>
              {barberChairs.length > 1 && (
                <>
                  <h3 className="mb-3 font-display text-base font-semibold text-ink">{t("chooseChair")}</h3>
                  <div className="mb-6 flex flex-wrap gap-2">
                    {barberChairs.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setChair(c)}
                        className={`rounded-full px-4 py-2.5 font-ui text-xs font-semibold transition ${
                          (chair?.id || barberChairs[0]?.id) === c.id
                            ? "bg-ink text-amber"
                            : "bg-white text-ink border border-ink/10"
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {dates.map((d) => {
                  const iso = todayISO(d);
                  const h = hoursFor(hours, d);
                  const closed = !h || h.is_closed;
                  return (
                    <button
                      key={iso}
                      disabled={closed}
                      onClick={() => setDateISO(iso)}
                      className={`flex w-[64px] shrink-0 flex-col items-center rounded-2xl px-2 py-3 font-ui transition ${
                        dateISO === iso ? "bg-ink text-amber" : "bg-white text-ink border border-ink/[0.08]"
                      } ${closed ? "opacity-40" : ""}`}
                    >
                      <span className="text-[9px] font-semibold uppercase tracking-wider opacity-70">
                        {DAY_NAMES[lang][d.getDay()].slice(0, 3)}
                      </span>
                      <span className="mt-1 font-display text-lg font-semibold">{d.getDate()}</span>
                      <span className="text-[9px] opacity-70">
                        {closed ? t("closed") : d.toLocaleDateString(lang === "so" ? "so-SO" : "en-GB", { month: "short" })}
                      </span>
                    </button>
                  );
                })}
              </div>
              {hoursFor(hours, new Date(`${dateISO}T12:00:00`))?.is_closed ? (
                <p className="mt-6 rounded-2xl bg-sand px-5 py-4 font-ui text-sm text-ink">{t("fridayClosed")}</p>
              ) : slots.length === 0 ? (
                <p className="mt-6 rounded-2xl bg-sand px-5 py-4 font-ui text-sm text-ink">{t("slotTaken")}</p>
              ) : (
                <div className="mt-6 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {slots.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSlot(s)}
                      className={`rounded-full py-3 font-ui text-xs font-semibold transition ${
                        slot === s ? "bg-amber text-ink" : "bg-white text-ink border border-ink/[0.09] hover:border-amber"
                      }`}
                    >
                      {fmtTime(s)}
                    </button>
                  ))}
                </div>
              )}
              <button
                disabled={!slot}
                onClick={() => setStep(4)}
                className="button-primary mt-8 w-full justify-center !py-4 disabled:opacity-40 sm:w-auto sm:px-10"
              >
                {t("continue")} <ArrowRight size={15} />
              </button>
            </div>
          )}

          {step === 4 && service && barber && slot && (
            <div className="mx-auto max-w-lg rounded-[28px] bg-white p-6 shadow-sm sm:p-8">
              <h3 className="font-display text-xl font-semibold tracking-tight text-ink">{t("confirmBooking")}</h3>
              <dl className="mt-5 space-y-3 font-ui text-sm">
                {[
                  [t("service"), `${service.name} · ${service.duration_minutes} ${t("minutes")}`],
                  [t("barber"), barber.display_name],
                  [t("chair"), (chair || barberChairs[0])?.name || "—"],
                  [t("time"), `${fmtDate(slot, lang)} · ${fmtTime(slot)}`],
                  [t("amount"), money(Number(service.price))],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 border-b border-dashed border-ink/10 pb-3">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-semibold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mb-2 mt-6 font-ui text-[11px] font-semibold text-ink">
                {t("paymentMethod")} · {t("payAtShop")}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["cash", t("cash")],
                    ["evc_plus", "EVC Plus"],
                    ["zaad", "Zaad"],
                  ] as Array<[PayMethod, string]>
                ).map(([m, label]) => (
                  <button
                    key={m}
                    onClick={() => setMethod(m)}
                    className={`rounded-full py-3 font-ui text-xs font-semibold transition ${
                      method === m ? "bg-ink text-amber" : "bg-ivory text-ink border border-ink/10"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 font-ui text-xs text-red-700">{error}</p>}
              <button disabled={submitting} onClick={submit} className="button-primary mt-7 w-full justify-center !py-4 disabled:opacity-50">
                {submitting ? t("pleaseWait") : user ? t("confirmBooking") : t("loginToBook")}
              </button>
              {!user && <p className="mt-3 text-center font-ui text-[11px] text-muted">{t("catalogNeedsLogin")}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Confirmation
export function Confirmation({ result, setView }: { result: BookingResult; setView: (v: View) => void }) {
  const { lang, t } = useLang();
  const [ahead, setAhead] = useState<{ ahead: number; waitMinutes: number } | null>(null);
  useEffect(() => {
    queueAhead(result.entry).then(setAhead).catch(() => undefined);
  }, [result.entry]);
  return (
    <div className="page-enter mx-auto w-full max-w-lg px-4 pb-28 pt-10 sm:px-6 lg:pb-14">
      <div className="text-center">
        <span className="success-ring mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber text-ink">
          <Check size={36} strokeWidth={2.6} />
        </span>
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-.04em] text-ink">{t("bookingConfirmed")}</h1>
      </div>
      <div className="mt-8 overflow-hidden rounded-[28px] bg-ink text-white">
        <div className="flex items-center justify-between p-6 pb-0">
          <span className="font-ui text-[10px] font-semibold uppercase tracking-[.2em] text-white/50">{t("ticket")}</span>
          <span className="font-display text-2xl font-semibold text-amber">{ticketCode(result.entry)}</span>
        </div>
        <dl className="space-y-3 p-6 font-ui text-sm">
          {[
            [t("discover"), result.shop.name],
            [t("service"), result.service.name],
            [t("barber"), result.barber.display_name],
            [t("time"), `${fmtDate(result.booking.starts_at, lang)} · ${fmtTime(result.booking.starts_at)}`],
            [t("queuePosition"), `#${result.entry.position}`],
            [t("peopleAhead"), ahead ? (ahead.ahead === 1 ? t("oneAhead") : `${ahead.ahead}`) : "…"],
            [t("estWait"), ahead ? `~${ahead.waitMinutes} ${t("minutes")}` : "…"],
            [t("amount"), `${money(Number(result.service.price))} · ${t("payAtShop")}`],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-b border-dashed border-white/15 pb-3 last:border-0">
              <dt className="text-white/55">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <button onClick={() => setView("queue")} className="button-primary mt-7 w-full justify-center !py-4">
        <Ticket size={16} /> {t("viewQueue")}
      </button>
      <button onClick={() => setView("discover")} className="button-secondary mt-3 w-full justify-center !py-4">
        {t("discover")}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Review prompt
export function ReviewPrompt({
  entry,
  barberName,
  chairName,
  user,
  onDone,
  notify,
}: {
  entry: QueueEntry;
  barberName: string;
  chairName: string;
  user: AuthUser;
  onDone: () => void;
  notify: (m: string) => void;
}) {
  const { t } = useLang();
  const [barberRating, setBarberRating] = useState(5);
  const [chairRating, setChairRating] = useState(5);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const stars = (value: number, set: (n: number) => void, label: string) => (
    <div>
      <p className="mb-2 font-ui text-[11px] font-semibold text-ink">{label}</p>
      <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => set(n)} aria-label={`${n}`} className="p-1">
            <Star size={30} className={n <= value ? "fill-amber text-amber" : "text-ink/20"} />
          </button>
        ))}
      </div>
    </div>
  );

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await submitReview({
        shopId: entry.shop_id,
        queueEntryId: entry.id,
        customerId: user.id,
        barberId: entry.barber_id,
        chairId: entry.chair_id,
        barberRating,
        chairRating,
        feedback: feedback.trim(),
      });
      notify(t("thanksReview"));
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onDone} title={t("rateYourCut")}>
      <div className="space-y-6">
        {stars(barberRating, setBarberRating, `${t("rateBarber")} · ${barberName}`)}
        {stars(chairRating, setChairRating, `${t("rateChair")} · ${chairName}`)}
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder={t("feedbackPlaceholder")}
          rows={3}
          className="form-input resize-none"
        />
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-ui text-xs text-red-700">{error}</p>}
        <button disabled={busy} onClick={submit} className="button-primary w-full justify-center !py-4 disabled:opacity-50">
          {busy ? t("pleaseWait") : t("submitReview")}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Queue screen
export function QueueScreen({
  user,
  setView,
  notify,
  requireAuth,
}: {
  user: AuthUser | null;
  setView: (v: View) => void;
  notify: (m: string) => void;
  requireAuth: () => void;
}) {
  const { lang, t } = useLang();
  const [entries, setEntries] = useState<QueueEntry[] | null>(null);
  const [aheadMap, setAheadMap] = useState<Map<string, { ahead: number; waitMinutes: number }>>(new Map());
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [reviewEntry, setReviewEntry] = useState<QueueEntry | null>(null);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!user) return;
    const [mine, reviews] = await Promise.all([
      myQueueEntries(user.id).catch(() => [] as QueueEntry[]),
      myReviews(user.id).catch(() => []),
    ]);
    const relevant = mine.filter(
      (e) =>
        ["waiting", "called", "in_service"].includes(e.status) ||
        (e.status === "completed" && e.queue_date >= todayISO(new Date(Date.now() - 86400000))),
    );
    setEntries(relevant);
    setReviewedIds(new Set(reviews.map((r) => r.queue_entry_id)));
    const shopIds = [...new Set(relevant.map((e) => e.shop_id))];
    const nameMap = new Map<string, string>();
    await Promise.all(
      shopIds.map(async (sid) => {
        const [bb, cc] = await Promise.all([
          listBarbers(sid, false).catch(() => [] as Barber[]),
          listChairs(sid, false).catch(() => [] as Chair[]),
        ]);
        bb.forEach((b) => nameMap.set(b.id, b.display_name));
        cc.forEach((c) => nameMap.set(c.id, c.name));
      }),
    );
    setNames(nameMap);
    const aheadEntries = await Promise.all(
      relevant
        .filter((e) => e.status === "waiting" || e.status === "called")
        .map(async (e) => [e.id, await queueAhead(e).catch(() => ({ ahead: 0, waitMinutes: 0 }))] as const),
    );
    setAheadMap(new Map(aheadEntries));
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);
  usePoll(load);

  if (!user) {
    return (
      <div className="page-enter mx-auto w-full max-w-4xl px-4 pb-28 pt-8 sm:px-6 lg:px-9">
        <EmptyState
          icon={<Ticket size={26} />}
          title={t("loginToBook")}
          description={t("noQueueBody")}
          action={<button onClick={requireAuth} className="button-primary">{t("signIn")}</button>}
        />
      </div>
    );
  }

  const statusLabel = (s: QueueEntry["status"]) =>
    s === "waiting" ? t("waiting") : s === "called" ? t("called") : s === "in_service" ? t("inService") : t("completed");

  return (
    <div className="page-enter mx-auto w-full max-w-4xl px-4 pb-28 pt-8 sm:px-6 lg:px-9 lg:pb-14">
      <SectionTitle eyebrow="Timo-Jire" title={t("queue")} level={1} />
      {entries === null ? (
        <p className="py-14 text-center font-ui text-sm text-muted">{t("loading")}</p>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<UsersRound size={26} />}
          title={t("noQueueTitle")}
          description={t("noQueueBody")}
          action={<button onClick={() => setView("discover")} className="button-primary">{t("bookNow")}</button>}
        />
      ) : (
        <div className="space-y-4">
          {entries.map((e) => {
            const ahead = aheadMap.get(e.id);
            const needsReview = e.status === "completed" && !reviewedIds.has(e.id);
            return (
              <article key={e.id} className="overflow-hidden rounded-[26px] bg-white shadow-sm">
                <div className="flex items-center justify-between bg-ink px-6 py-4 text-white">
                  <span className="flex items-center gap-2 font-ui text-xs font-semibold">
                    <Ticket size={15} className="text-amber" /> {ticketCode(e)}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 font-ui text-[10px] font-bold uppercase tracking-wider ${
                      e.status === "called" ? "bg-amber text-ink" : "bg-white/10 text-white/80"
                    }`}
                  >
                    {e.status === "called" ? t("yourTurn") : statusLabel(e.status)}
                  </span>
                </div>
                <div className="grid gap-4 p-6 sm:grid-cols-4">
                  <div>
                    <p className="font-ui text-[10px] uppercase tracking-wider text-muted">{t("barber")}</p>
                    <p className="mt-1 font-display text-base font-semibold text-ink">
                      {(e.barber_id && names.get(e.barber_id)) || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="font-ui text-[10px] uppercase tracking-wider text-muted">{t("queuePosition")}</p>
                    <p className="mt-1 font-display text-base font-semibold text-ink">#{e.position}</p>
                  </div>
                  <div>
                    <p className="font-ui text-[10px] uppercase tracking-wider text-muted">{t("peopleAhead")}</p>
                    <p className="mt-1 font-display text-base font-semibold text-ink">
                      {e.status === "waiting" || e.status === "called" ? (ahead?.ahead ?? "…") : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="font-ui text-[10px] uppercase tracking-wider text-muted">{t("estWait")}</p>
                    <p className="mt-1 font-display text-base font-semibold text-ink">
                      {ahead && (e.status === "waiting" || e.status === "called")
                        ? `~${ahead.waitMinutes} ${t("minutes")}`
                        : fmtDate(`${e.queue_date}T12:00:00`, lang)}
                    </p>
                  </div>
                </div>
                {needsReview && (
                  <div className="border-t border-dashed border-ink/10 px-6 py-4">
                    <button onClick={() => setReviewEntry(e)} className="button-primary w-full justify-center !py-3.5">
                      <Star size={15} /> {t("rateYourCut")}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      {reviewEntry && (
        <ReviewPrompt
          entry={reviewEntry}
          barberName={(reviewEntry.barber_id && names.get(reviewEntry.barber_id)) || t("barber")}
          chairName={(reviewEntry.chair_id && names.get(reviewEntry.chair_id)) || t("chair")}
          user={user}
          notify={notify}
          onDone={() => {
            setReviewEntry(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Bookings screen
export function BookingsScreen({
  user,
  setView,
  notify,
  requireAuth,
}: {
  user: AuthUser | null;
  setView: (v: View) => void;
  notify: (m: string) => void;
  requireAuth: () => void;
}) {
  const { lang, t } = useLang();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [names, setNames] = useState<Map<string, string>>(new Map());

  const load = useCallback(async () => {
    if (!user) return;
    const mine = await myBookings(user.id).catch(() => [] as Booking[]);
    setBookings(mine);
    const shopIds = [...new Set(mine.map((b) => b.shop_id))];
    const map = new Map<string, string>();
    await Promise.all(
      shopIds.map(async (sid) => {
        const [sv, bb] = await Promise.all([
          listServices(sid, false).catch(() => [] as Service[]),
          listBarbers(sid, false).catch(() => [] as Barber[]),
        ]);
        sv.forEach((s) => map.set(s.id, s.name));
        bb.forEach((b) => map.set(b.id, b.display_name));
      }),
    );
    setNames(map);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  usePoll(load);

  if (!user) {
    return (
      <div className="page-enter mx-auto w-full max-w-4xl px-4 pb-28 pt-8 sm:px-6 lg:px-9">
        <EmptyState
          icon={<CalendarDays size={26} />}
          title={t("loginToBook")}
          description={t("noBookingsBody")}
          action={<button onClick={requireAuth} className="button-primary">{t("signIn")}</button>}
        />
      </div>
    );
  }

  const statusLabel = (s: Booking["status"]) =>
    s === "confirmed"
      ? t("confirmed")
      : s === "pending"
        ? t("pending")
        : s === "in_service"
          ? t("inService")
          : s === "completed"
            ? t("completed")
            : s === "no_show"
              ? t("noShow")
              : t("cancelled");

  return (
    <div className="page-enter mx-auto w-full max-w-4xl px-4 pb-28 pt-8 sm:px-6 lg:px-9 lg:pb-14">
      <SectionTitle eyebrow="Timo-Jire" title={t("bookings")} level={1} />
      {bookings === null ? (
        <p className="py-14 text-center font-ui text-sm text-muted">{t("loading")}</p>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={26} />}
          title={t("noBookingsTitle")}
          description={t("noBookingsBody")}
          action={<button onClick={() => setView("discover")} className="button-primary">{t("bookNow")}</button>}
        />
      ) : (
        <div className="space-y-3.5">
          {bookings.map((b) => {
            const upcoming =
              ["pending", "confirmed"].includes(b.status) && new Date(b.starts_at) > new Date(Date.now() - 3600000);
            return (
              <article key={b.id} className="flex flex-wrap items-center gap-4 rounded-[24px] bg-white p-5 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-amber-dark">
                  <Scissors size={20} />
                </span>
                <div className="min-w-[160px] flex-1">
                  <p className="font-display text-base font-semibold text-ink">{names.get(b.service_id) || t("service")}</p>
                  <p className="mt-0.5 font-ui text-xs text-muted">
                    {(b.barber_id && names.get(b.barber_id)) || ""} · {fmtDate(b.starts_at, lang)} · {fmtTime(b.starts_at)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1.5 font-ui text-[10px] font-bold uppercase tracking-wider ${
                    b.status === "cancelled" || b.status === "no_show"
                      ? "bg-red-50 text-red-600"
                      : b.status === "completed"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-sand text-amber-dark"
                  }`}
                >
                  {statusLabel(b.status)}
                </span>
                {upcoming && (
                  <button
                    onClick={async () => {
                      await cancelBooking(b).catch(() => undefined);
                      notify(t("notifCancelled"));
                      void load();
                    }}
                    className="font-ui text-xs font-semibold text-red-600 hover:underline"
                  >
                    {t("cancelBooking")}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Profile
export function ProfileScreen({
  user,
  profile,
  hasShop,
  setView,
  notify,
  requireAuth,
  onSignOut,
  refreshProfile,
}: {
  user: AuthUser | null;
  profile: Profile | null;
  hasShop: boolean;
  setView: (v: View) => void;
  notify: (m: string) => void;
  requireAuth: () => void;
  onSignOut: () => void;
  refreshProfile: () => void;
}) {
  const { lang, setLang, t } = useLang();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  useEffect(() => {
    setName(profile?.full_name || user?.user_metadata?.full_name || "");
    setPhone(profile?.phone || "");
  }, [profile, user]);

  if (!user) {
    return (
      <div className="page-enter mx-auto w-full max-w-4xl px-4 pb-28 pt-8 sm:px-6 lg:px-9">
        <EmptyState
          icon={<Store size={26} />}
          title={t("loginToBook")}
          description={t("heroSub")}
          action={<button onClick={requireAuth} className="button-primary">{t("signIn")}</button>}
        />
      </div>
    );
  }

  const save = async () => {
    await updateMyProfile(user.id, {
      full_name: name.trim() || null,
      phone: phone.trim() || null,
      preferred_language: lang,
    }).catch(() => undefined);
    notify(t("profileSaved"));
    refreshProfile();
  };

  return (
    <div className="page-enter mx-auto w-full max-w-2xl px-4 pb-28 pt-8 sm:px-6 lg:px-9 lg:pb-14">
      <SectionTitle eyebrow="Timo-Jire" title={t("profile")} level={1} />
      <div className="rounded-[28px] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-4">
          <SmartImage src="/images/avatar-alex.jpg" alt="" className="h-16 w-16 rounded-full" position="center 25%" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-ink">{name || user.email}</p>
            <p className="truncate font-ui text-xs text-muted">{user.email}</p>
          </div>
        </div>
        <div className="mt-7 space-y-4">
          <label className="block">
            <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("fullName")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className="form-input" />
          </label>
          <label className="block">
            <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("phone")}</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="form-input" placeholder="+252 …" />
          </label>
          <div>
            <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("language")}</span>
            <div className="flex rounded-full border border-ink/10 bg-ivory p-1">
              {(["so", "en"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`flex-1 rounded-full py-2.5 font-ui text-xs font-semibold transition ${lang === l ? "bg-ink text-amber" : "text-muted"}`}
                >
                  {l === "so" ? "Soomaali" : "English"}
                </button>
              ))}
            </div>
          </div>
          <button onClick={save} className="button-primary w-full justify-center !py-3.5">{t("save")}</button>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button onClick={() => setView("owner-overview")} className="button-secondary justify-center !py-4">
          <Store size={16} /> {hasShop ? t("ownerStudio") : t("openYourShop")}
        </button>
        <button onClick={onSignOut} className="button-secondary justify-center !py-4 !text-red-600">
          {t("signOut")}
        </button>
      </div>
    </div>
  );
}
