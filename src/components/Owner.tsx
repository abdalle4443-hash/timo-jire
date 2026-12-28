import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  BarChart3,
  CalendarDays,
  CheckCheck,
  CircleDollarSign,
  Clock3,
  Plus,
  Scissors,
  Star,
  Store,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import {
  barberImage,
  barberRatings,
  chairRatings,
  createBookingWithQueue,
  createShop,
  deleteBarber,
  deleteChair,
  deleteService,
  ensureHours,
  insertBarber,
  insertChair,
  insertService,
  listBarbers,
  listChairs,
  listHours,
  listServices,
  recordPayment,
  setPaymentStatus,
  shopBookingsOn,
  shopPayments,
  shopQueue,
  shopReviews,
  ticketCode,
  todayISO,
  updateBarber,
  updateBookingStatus,
  updateChair,
  updateHoursRow,
  updateQueueStatus,
  updateService,
  updateShop,
  type Barber,
  type Booking,
  type Chair,
  type Membership,
  type PayMethod,
  type Payment,
  type QueueEntry,
  type RatingSummary,
  type Review,
  type Service,
  type Shop,
  type ShopHours,
} from "../lib/api";
import { DAY_NAMES, useLang } from "../lib/i18n";
import type { AuthUser } from "../lib/supabase";
import type { View } from "../types";
import { fmtDate, fmtTime, money, usePoll } from "./Customer";
import { EmptyState, Modal, Rating, SectionTitle, SmartImage, Toggle } from "./ui";

export type OwnerProps = {
  user: AuthUser;
  memberships: Membership[];
  myShops: Shop[];
  shop: Shop | null;
  setShop: (s: Shop) => void;
  refresh: () => void;
  notify: (m: string) => void;
  setView: (v: View) => void;
};

function PageWrap({ children }: { children: ReactNode }) {
  return <div className="page-enter mx-auto w-full max-w-6xl px-4 pb-28 pt-8 sm:px-6 lg:px-9 lg:pb-14">{children}</div>;
}

function ShopSwitcher({ props }: { props: OwnerProps }) {
  const { t } = useLang();
  if (props.myShops.length <= 1) return null;
  return (
    <label className="flex items-center gap-2 font-ui text-xs font-semibold text-ink">
      {t("selectShop")}
      <select
        value={props.shop?.id || ""}
        onChange={(e) => {
          const s = props.myShops.find((x) => x.id === e.target.value);
          if (s) props.setShop(s);
        }}
        className="rounded-full border border-ink/10 bg-white px-4 py-2.5 font-ui text-xs font-semibold outline-none"
      >
        {props.myShops.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------- Onboarding
export function CreateShopForm({ props }: { props: OwnerProps }) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const shop = await createShop({
        name: name.trim(),
        city: city.trim(),
        address: address.trim(),
        phone: phone.trim(),
        description: description.trim(),
        createdBy: props.user.id,
      });
      await ensureHours(shop.id).catch(() => undefined);
      props.notify(t("shopCreated"));
      props.setShop(shop);
      props.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageWrap>
      <div className="mx-auto max-w-xl">
        <SectionTitle eyebrow={t("ownerStudio")} title={t("createShopTitle")} level={1} />
        <p className="-mt-2 mb-7 font-ui text-sm leading-6 text-muted">{t("createShopBody")}</p>
        <div className="space-y-4 rounded-[28px] bg-white p-6 shadow-sm sm:p-8">
          {(
            [
              [t("shopName"), name, setName, "Timo-Jire Barber"],
              [t("city"), city, setCity, "Hargeisa"],
              [t("address"), address, setAddress, ""],
              [t("phone"), phone, setPhone, "+252 …"],
              [t("description"), description, setDescription, ""],
            ] as Array<[string, string, (v: string) => void, string]>
          ).map(([label, value, set, ph]) => (
            <label key={label} className="block">
              <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{label}</span>
              <input value={value} onChange={(e) => set(e.target.value)} placeholder={ph} className="form-input" />
            </label>
          ))}
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-ui text-xs text-red-700">{error}</p>}
          <button disabled={busy || !name.trim()} onClick={submit} className="button-primary w-full justify-center !py-4 disabled:opacity-50">
            <Store size={16} /> {busy ? t("pleaseWait") : t("createShop")}
          </button>
        </div>
      </div>
    </PageWrap>
  );
}

function useShopData(shop: Shop | null) {
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [chairs, setChairs] = useState<Chair[]>([]);
  const [hours, setHours] = useState<ShopHours[]>([]);
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [bRatings, setBRatings] = useState<Map<string, RatingSummary>>(new Map());
  const [cRatings, setCRatings] = useState<Map<string, RatingSummary>>(new Map());

  const load = useCallback(async () => {
    if (!shop) return;
    const [sv, bb, cc, hh, qq, bk, pp, rr] = await Promise.all([
      listServices(shop.id, false).catch(() => [] as Service[]),
      listBarbers(shop.id, false).catch(() => [] as Barber[]),
      listChairs(shop.id, false).catch(() => [] as Chair[]),
      listHours(shop.id).catch(() => [] as ShopHours[]),
      shopQueue(shop.id).catch(() => [] as QueueEntry[]),
      shopBookingsOn(shop.id, todayISO()).catch(() => [] as Booking[]),
      shopPayments(shop.id).catch(() => [] as Payment[]),
      shopReviews(shop.id).catch(() => [] as Review[]),
    ]);
    setServices(sv);
    setBarbers(bb);
    setChairs(cc);
    setHours(hh);
    setQueue(qq);
    setBookings(bk);
    setPayments(pp);
    setReviews(rr);
    setBRatings(await barberRatings(bb.map((b) => b.id)));
    setCRatings(await chairRatings(cc.map((c) => c.id)));
  }, [shop]);

  useEffect(() => {
    void load();
  }, [load]);
  usePoll(load);
  return { services, barbers, chairs, hours, queue, bookings, payments, reviews, bRatings, cRatings, load };
}

function StatCard({ label, value, icon: Icon, dark = false }: { label: string; value: string; icon: typeof TrendingUp; dark?: boolean }) {
  return (
    <div className={`rounded-[24px] p-5 ${dark ? "bg-ink text-white" : "bg-white shadow-sm"}`}>
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${dark ? "bg-amber text-ink" : "bg-sand text-amber-dark"}`}>
        <Icon size={18} />
      </span>
      <p className="mt-4 font-display text-2xl font-semibold tracking-tight">{value}</p>
      <p className={`mt-1 font-ui text-[11px] ${dark ? "text-white/55" : "text-muted"}`}>{label}</p>
    </div>
  );
}

function nameOf(map: Map<string, string>, id: string | null | undefined): string {
  return (id && map.get(id)) || "—";
}

// ---------------------------------------------------------------- Overview
export function OwnerOverview(props: OwnerProps) {
  const { t } = useLang();
  const data = useShopData(props.shop);
  if (!props.shop) return <CreateShopForm props={props} />;

  const today = todayISO();
  const paidToday = data.payments.filter((p) => p.status === "paid" && (p.paid_at || p.created_at).slice(0, 10) === today);
  const monthPrefix = today.slice(0, 7);
  const paidMonth = data.payments.filter(
    (p) => p.status === "paid" && (p.paid_at || p.created_at).slice(0, 7) === monthPrefix,
  );
  const completedToday = data.bookings.filter((b) => b.status === "completed").length;
  const barberNames = new Map(data.barbers.map((b) => [b.id, b.display_name]));

  // Revenue chart: last 7 days from real payments.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = todayISO(d);
    const total = data.payments
      .filter((p) => p.status === "paid" && (p.paid_at || p.created_at).slice(0, 10) === iso)
      .reduce((s, p) => s + Number(p.amount), 0);
    return { iso, label: DAY_NAMES.en[d.getDay()].slice(0, 3), total };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.total));

  return (
    <PageWrap>
      <SectionTitle eyebrow={t("ownerStudio")} title={props.shop.name} level={1} action={<ShopSwitcher props={props} />} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("todayAppointments")} value={String(data.bookings.length)} icon={CalendarDays} />
        <StatCard label={t("currentQueue")} value={String(data.queue.length)} icon={UsersRound} />
        <StatCard label={t("completedToday")} value={String(completedToday)} icon={CheckCheck} />
        <StatCard
          label={t("revenueToday")}
          value={money(paidToday.reduce((s, p) => s + Number(p.amount), 0))}
          icon={CircleDollarSign}
          dark
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-[26px] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-ink">{t("revenue")}</h3>
            <span className="font-ui text-[11px] text-muted">
              {t("revenueMonth")}: <strong className="text-ink">{money(paidMonth.reduce((s, p) => s + Number(p.amount), 0))}</strong>
            </span>
          </div>
          <div className="mt-6 flex h-36 items-end gap-3">
            {days.map((d) => (
              <div key={d.iso} className="flex flex-1 flex-col items-center gap-2">
                <span className="font-ui text-[9px] font-semibold text-muted">{d.total ? money(d.total) : ""}</span>
                <div
                  className="w-full rounded-t-xl bg-gradient-to-t from-amber-dark to-amber transition-all"
                  style={{ height: `${Math.max(4, (d.total / maxDay) * 100)}%` }}
                />
                <span className="font-ui text-[9px] uppercase tracking-wider text-muted">{d.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[26px] bg-white p-6 shadow-sm">
          <h3 className="font-display text-base font-semibold text-ink">{t("barberPerformance")}</h3>
          <div className="mt-4 space-y-3.5">
            {data.barbers.length === 0 && <p className="font-ui text-xs text-muted">{t("noReviews")}</p>}
            {data.barbers.map((b, i) => {
              const r = data.bRatings.get(b.id);
              const done = data.bookings.filter((x) => x.barber_id === b.id && x.status === "completed").length;
              return (
                <div key={b.id} className="flex items-center gap-3">
                  <SmartImage src={barberImage(i)} alt={b.display_name} className="h-10 w-10 rounded-full" position="center 22%" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-ui text-xs font-semibold text-ink">{b.display_name}</p>
                    <p className="font-ui text-[10px] text-muted">
                      {done} {t("cutsDone")}
                    </p>
                  </div>
                  {r && r.review_count > 0 ? (
                    <Rating value={Number(r.average_rating || 0)} reviews={r.review_count} />
                  ) : (
                    <span className="font-ui text-[10px] text-muted">—</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-[26px] bg-white p-6 shadow-sm">
        <h3 className="font-display text-base font-semibold text-ink">{t("reviews")}</h3>
        {data.reviews.length === 0 ? (
          <p className="mt-3 font-ui text-xs text-muted">{t("noReviews")}</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {data.reviews.slice(0, 6).map((r) => (
              <article key={r.id} className="rounded-2xl bg-ivory p-4">
                <div className="flex items-center justify-between">
                  <span className="font-ui text-xs font-semibold text-ink">{nameOf(barberNames, r.barber_id)}</span>
                  <Rating value={r.barber_rating} />
                </div>
                {r.feedback && <p className="mt-2 font-ui text-xs leading-5 text-muted">“{r.feedback}”</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </PageWrap>
  );
}

// ---------------------------------------------------------------- Queue management
export function OwnerQueue(props: OwnerProps) {
  const { t } = useLang();
  const data = useShopData(props.shop);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  if (!props.shop) return <CreateShopForm props={props} />;
  const shop = props.shop;

  const serviceNames = new Map(data.services.map((s) => [s.id, s.name]));
  const barberNames = new Map(data.barbers.map((b) => [b.id, b.display_name]));
  const chairNames = new Map(data.chairs.map((c) => [c.id, c.name]));
  const byBarber = useMemo(() => {
    const map = new Map<string, QueueEntry[]>();
    data.queue.forEach((e) => {
      const key = e.barber_id || "none";
      map.set(key, [...(map.get(key) || []), e]);
    });
    return map;
  }, [data.queue]);

  const act = async (entry: QueueEntry, action: "call" | "start" | "finish" | "skip" | "cancel") => {
    setBusyId(entry.id);
    try {
      if (action === "call") await updateQueueStatus(entry.id, "called");
      if (action === "start") {
        await updateQueueStatus(entry.id, "in_service");
        if (entry.booking_id) await updateBookingStatus(entry.booking_id, "in_service").catch(() => undefined);
      }
      if (action === "finish") {
        await updateQueueStatus(entry.id, "completed");
        if (entry.booking_id) await updateBookingStatus(entry.booking_id, "completed").catch(() => undefined);
        props.notify(t("notifCompleted"));
      }
      if (action === "skip") await updateQueueStatus(entry.id, "skipped");
      if (action === "cancel") {
        await updateQueueStatus(entry.id, "cancelled");
        if (entry.booking_id) await updateBookingStatus(entry.booking_id, "cancelled").catch(() => undefined);
      }
      await data.load();
    } catch (e) {
      props.notify(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusyId(null);
    }
  };

  const statusLabel = (s: QueueEntry["status"]) =>
    s === "waiting" ? t("waiting") : s === "called" ? t("called") : t("inService");

  return (
    <PageWrap>
      <SectionTitle
        eyebrow={shop.name}
        title={t("ownerQueue")}
        level={1}
        action={
          <div className="flex items-center gap-3">
            <ShopSwitcher props={props} />
            <button onClick={() => setWalkInOpen(true)} className="button-primary !px-4 !py-2.5">
              <Plus size={15} /> {t("addWalkIn")}
            </button>
          </div>
        }
      />
      {data.queue.length === 0 ? (
        <EmptyState icon={<UsersRound size={26} />} title={t("queueEmpty")} description={t("noAppointmentsToday")} />
      ) : (
        <div className="space-y-7">
          {[...byBarber.entries()].map(([barberId, entries]) => (
            <section key={barberId}>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-ink">
                <Scissors size={16} className="text-amber-dark" /> {nameOf(barberNames, barberId)}
                <span className="rounded-full bg-sand px-2.5 py-0.5 font-ui text-[10px] font-bold text-amber-dark">
                  {entries.length}
                </span>
              </h3>
              <div className="space-y-3">
                {entries
                  .slice()
                  .sort((a, b) => a.position - b.position)
                  .map((e) => (
                    <article key={e.id} className="flex flex-wrap items-center gap-3 rounded-[22px] bg-white p-4 shadow-sm">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink font-display text-sm font-semibold text-amber">
                        {e.position}
                      </span>
                      <div className="min-w-[140px] flex-1">
                        <p className="font-ui text-sm font-semibold text-ink">
                          {e.customer_name || `${t("customer")} · ${ticketCode(e)}`}
                        </p>
                        <p className="font-ui text-[11px] text-muted">
                          {nameOf(serviceNames, e.service_id)} · {nameOf(chairNames, e.chair_id)} ·{" "}
                          {e.booking_id ? t("online") : t("walkIn")}
                        </p>
                      </div>
                      <span className="rounded-full bg-sand px-3 py-1.5 font-ui text-[10px] font-bold uppercase tracking-wider text-amber-dark">
                        {statusLabel(e.status)}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {e.status === "waiting" && (
                          <button disabled={busyId === e.id} onClick={() => act(e, "call")} className="button-primary !px-4 !py-2.5 disabled:opacity-50">
                            {t("callNext")}
                          </button>
                        )}
                        {(e.status === "waiting" || e.status === "called") && (
                          <button disabled={busyId === e.id} onClick={() => act(e, "start")} className="button-secondary !px-4 !py-2.5 disabled:opacity-50">
                            {t("startService")}
                          </button>
                        )}
                        {e.status === "in_service" && (
                          <button disabled={busyId === e.id} onClick={() => act(e, "finish")} className="button-primary !px-4 !py-2.5 disabled:opacity-50">
                            <CheckCheck size={15} /> {t("finishService")}
                          </button>
                        )}
                        {e.status !== "in_service" && (
                          <>
                            <button disabled={busyId === e.id} onClick={() => act(e, "skip")} className="button-secondary !px-3.5 !py-2.5 disabled:opacity-50">
                              {t("skip")}
                            </button>
                            <button disabled={busyId === e.id} onClick={() => act(e, "cancel")} className="button-secondary !px-3.5 !py-2.5 !text-red-600 disabled:opacity-50">
                              {t("cancel")}
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {walkInOpen && (
        <WalkInModal
          props={props}
          services={data.services.filter((s) => s.is_active)}
          barbers={data.barbers.filter((b) => b.is_active)}
          chairs={data.chairs.filter((c) => c.is_active)}
          onClose={() => setWalkInOpen(false)}
          onDone={async () => {
            setWalkInOpen(false);
            await data.load();
          }}
        />
      )}
    </PageWrap>
  );
}

function WalkInModal({
  props,
  services,
  barbers,
  chairs,
  onClose,
  onDone,
}: {
  props: OwnerProps;
  services: Service[];
  barbers: Barber[];
  chairs: Chair[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [serviceId, setServiceId] = useState(services[0]?.id || "");
  const [barberId, setBarberId] = useState(barbers[0]?.id || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shop = props.shop!;

  const submit = async () => {
    const service = services.find((s) => s.id === serviceId);
    if (!service || !barberId || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const chair = chairs.find((c) => c.barber_id === barberId) || chairs.find((c) => !c.barber_id) || null;
      await createBookingWithQueue({
        shopId: shop.id,
        customerId: props.user.id,
        serviceId: service.id,
        barberId,
        chairId: chair?.id ?? null,
        startsAt: new Date(),
        durationMinutes: service.duration_minutes,
        customerName: name.trim(),
      });
      props.notify(`${name.trim()} · ${t("queue")}`);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t("addWalkIn")}>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("walkInName")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="form-input" />
        </label>
        <label className="block">
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("service")}</span>
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="form-input">
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {money(Number(s.price))}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("barber")}</span>
          <select value={barberId} onChange={(e) => setBarberId(e.target.value)} className="form-input">
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.display_name}
              </option>
            ))}
          </select>
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-ui text-xs text-red-700">{error}</p>}
        <button disabled={busy || !name.trim() || !serviceId || !barberId} onClick={submit} className="button-primary w-full justify-center !py-3.5 disabled:opacity-50">
          {busy ? t("pleaseWait") : t("addWalkIn")}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Appointments
export function OwnerAppointments(props: OwnerProps) {
  const { lang, t } = useLang();
  const data = useShopData(props.shop);
  if (!props.shop) return <CreateShopForm props={props} />;
  const serviceNames = new Map(data.services.map((s) => [s.id, s.name]));
  const barberNames = new Map(data.barbers.map((b) => [b.id, b.display_name]));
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
    <PageWrap>
      <SectionTitle eyebrow={props.shop.name} title={t("appointments")} level={1} action={<ShopSwitcher props={props} />} />
      {data.bookings.length === 0 ? (
        <EmptyState icon={<CalendarDays size={26} />} title={t("noAppointmentsToday")} description={t("queueEmpty")} />
      ) : (
        <div className="overflow-hidden rounded-[26px] bg-white shadow-sm">
          {data.bookings.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] px-5 py-4 last:border-0">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sand font-ui text-[11px] font-bold text-amber-dark">
                {fmtTime(b.starts_at)}
              </span>
              <div className="min-w-[150px] flex-1">
                <p className="font-ui text-sm font-semibold text-ink">
                  {b.customer_name || nameOf(serviceNames, b.service_id)}
                </p>
                <p className="font-ui text-[11px] text-muted">
                  {nameOf(serviceNames, b.service_id)} · {nameOf(barberNames, b.barber_id)} · {fmtDate(b.starts_at, lang)}
                </p>
              </div>
              <span className="rounded-full bg-sand px-3 py-1.5 font-ui text-[10px] font-bold uppercase tracking-wider text-amber-dark">
                {statusLabel(b.status)}
              </span>
              {["pending", "confirmed"].includes(b.status) && (
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await updateBookingStatus(b.id, "no_show").catch(() => undefined);
                      await data.load();
                    }}
                    className="button-secondary !px-3.5 !py-2"
                  >
                    {t("noShow")}
                  </button>
                  <button
                    onClick={async () => {
                      await updateBookingStatus(b.id, "cancelled").catch(() => undefined);
                      await data.load();
                    }}
                    className="button-secondary !px-3.5 !py-2 !text-red-600"
                  >
                    {t("cancel")}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </PageWrap>
  );
}

// ---------------------------------------------------------------- Catalog management
export function OwnerCatalog(props: OwnerProps) {
  const { lang, t } = useLang();
  const data = useShopData(props.shop);
  const [editing, setEditing] = useState<{ kind: "service" | "barber" | "chair"; id?: string } | null>(null);
  if (!props.shop) return <CreateShopForm props={props} />;
  const shop = props.shop;

  const remove = async (kind: "service" | "barber" | "chair", id: string) => {
    try {
      if (kind === "service") await deleteService(id);
      if (kind === "barber") await deleteBarber(id);
      if (kind === "chair") await deleteChair(id);
      props.notify(t("saved"));
    } catch (e) {
      props.notify(e instanceof Error ? e.message : t("errGeneric"));
    }
    await data.load();
  };

  const row = (
    key: string,
    title: string,
    sub: string,
    active: boolean,
    onEdit: () => void,
    onRemove: () => void,
    extra?: ReactNode,
  ) => (
    <div key={key} className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] px-5 py-4 last:border-0">
      <div className="min-w-[150px] flex-1">
        <p className="font-ui text-sm font-semibold text-ink">{title}</p>
        <p className="font-ui text-[11px] text-muted">{sub}</p>
      </div>
      {extra}
      <span className={`rounded-full px-2.5 py-1 font-ui text-[9px] font-bold uppercase tracking-wider ${active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
        {active ? t("active") : t("closed")}
      </span>
      <button onClick={onEdit} className="button-secondary !px-3.5 !py-2">{t("edit")}</button>
      <button onClick={onRemove} className="button-secondary !px-3.5 !py-2 !text-red-600">{t("remove")}</button>
    </div>
  );

  return (
    <PageWrap>
      <SectionTitle eyebrow={shop.name} title={t("catalog")} level={1} action={<ShopSwitcher props={props} />} />
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-[26px] bg-white shadow-sm">
          <div className="flex items-center justify-between px-5 pt-5">
            <h3 className="font-display text-base font-semibold text-ink">{t("services")}</h3>
            <button onClick={() => setEditing({ kind: "service" })} className="button-primary !px-3.5 !py-2">
              <Plus size={14} /> {t("addService")}
            </button>
          </div>
          <div className="mt-2">
            {data.services.map((s) =>
              row(
                s.id,
                s.name,
                `${money(Number(s.price))} · ${s.duration_minutes} ${t("minutes")}`,
                s.is_active,
                () => setEditing({ kind: "service", id: s.id }),
                () => remove("service", s.id),
              ),
            )}
            {data.services.length === 0 && <p className="px-5 py-6 font-ui text-xs text-muted">{t("noReviews")}</p>}
          </div>
        </section>

        <section className="overflow-hidden rounded-[26px] bg-white shadow-sm">
          <div className="flex items-center justify-between px-5 pt-5">
            <h3 className="font-display text-base font-semibold text-ink">{t("barbers")}</h3>
            <button onClick={() => setEditing({ kind: "barber" })} className="button-primary !px-3.5 !py-2">
              <Plus size={14} /> {t("addBarber")}
            </button>
          </div>
          <div className="mt-2">
            {data.barbers.map((b) => {
              const r = data.bRatings.get(b.id);
              return row(
                b.id,
                b.display_name,
                b.bio || "",
                b.is_active,
                () => setEditing({ kind: "barber", id: b.id }),
                () => remove("barber", b.id),
                r && r.review_count > 0 ? <Rating value={Number(r.average_rating || 0)} reviews={r.review_count} /> : undefined,
              );
            })}
            {data.barbers.length === 0 && <p className="px-5 py-6 font-ui text-xs text-muted">{t("noReviews")}</p>}
          </div>
        </section>

        <section className="overflow-hidden rounded-[26px] bg-white shadow-sm">
          <div className="flex items-center justify-between px-5 pt-5">
            <h3 className="font-display text-base font-semibold text-ink">{t("chairs")}</h3>
            <button onClick={() => setEditing({ kind: "chair" })} className="button-primary !px-3.5 !py-2">
              <Plus size={14} /> {t("addChair")}
            </button>
          </div>
          <div className="mt-2">
            {data.chairs.map((c) => {
              const r = data.cRatings.get(c.id);
              const barberName = data.barbers.find((b) => b.id === c.barber_id)?.display_name || "—";
              return row(
                c.id,
                c.name,
                `${t("barber")}: ${barberName}`,
                c.is_active,
                () => setEditing({ kind: "chair", id: c.id }),
                () => remove("chair", c.id),
                r && r.review_count > 0 ? <Rating value={Number(r.average_rating || 0)} reviews={r.review_count} /> : undefined,
              );
            })}
            {data.chairs.length === 0 && <p className="px-5 py-6 font-ui text-xs text-muted">{t("noReviews")}</p>}
          </div>
        </section>

        <section className="rounded-[26px] bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
            <Clock3 size={16} className="text-amber-dark" /> {t("hours")}
          </h3>
          <div className="mt-4 space-y-2.5">
            {[0, 1, 2, 3, 4, 5, 6].map((day) => {
              const h = data.hours.find((x) => x.weekday === day);
              return (
                <div key={day} className="flex flex-wrap items-center gap-3 rounded-2xl bg-ivory px-4 py-3">
                  <span className="w-20 font-ui text-xs font-semibold text-ink">{DAY_NAMES[lang][day]}</span>
                  {h && !h.is_closed ? (
                    <>
                      <input
                        type="time"
                        value={(h.opens_at || "08:00").slice(0, 5)}
                        onChange={async (e) => {
                          await updateHoursRow(h.id, { opens_at: e.target.value }).catch(() => undefined);
                          await data.load();
                        }}
                        className="rounded-lg border border-ink/10 bg-white px-2.5 py-1.5 font-ui text-xs"
                      />
                      <span className="text-muted">–</span>
                      <input
                        type="time"
                        value={(h.closes_at || "20:00").slice(0, 5)}
                        onChange={async (e) => {
                          await updateHoursRow(h.id, { closes_at: e.target.value }).catch(() => undefined);
                          await data.load();
                        }}
                        className="rounded-lg border border-ink/10 bg-white px-2.5 py-1.5 font-ui text-xs"
                      />
                    </>
                  ) : (
                    <span className="font-ui text-xs text-muted">{t("closed")}</span>
                  )}
                  <span className="ml-auto">
                    <Toggle
                      checked={!!h && !h.is_closed}
                      label={DAY_NAMES[lang][day]}
                      onChange={async () => {
                        if (!h) {
                          await ensureHours(shop.id).catch(() => undefined);
                        } else {
                          await updateHoursRow(h.id, {
                            is_closed: !h.is_closed,
                            opens_at: h.opens_at || "08:00",
                            closes_at: h.closes_at || "20:00",
                          }).catch(() => undefined);
                        }
                        await data.load();
                      }}
                    />
                  </span>
                </div>
              );
            })}
          </div>
          <ShopDetailsForm props={props} />
        </section>
      </div>

      {editing && (
        <CatalogModal
          props={props}
          kind={editing.kind}
          existing={
            editing.kind === "service"
              ? data.services.find((s) => s.id === editing.id)
              : editing.kind === "barber"
                ? data.barbers.find((b) => b.id === editing.id)
                : data.chairs.find((c) => c.id === editing.id)
          }
          barbers={data.barbers}
          onClose={() => setEditing(null)}
          onDone={async () => {
            setEditing(null);
            await data.load();
          }}
        />
      )}
    </PageWrap>
  );
}

function ShopDetailsForm({ props }: { props: OwnerProps }) {
  const { t } = useLang();
  const shop = props.shop!;
  const [name, setName] = useState(shop.name);
  const [city, setCity] = useState(shop.city || "");
  const [address, setAddress] = useState(shop.address || "");
  const [phone, setPhone] = useState(shop.phone || "");
  const [description, setDescription] = useState(shop.description || "");
  useEffect(() => {
    setName(shop.name);
    setCity(shop.city || "");
    setAddress(shop.address || "");
    setPhone(shop.phone || "");
    setDescription(shop.description || "");
  }, [shop]);
  return (
    <div className="mt-7 border-t border-dashed border-ink/10 pt-5">
      <h4 className="font-display text-sm font-semibold text-ink">{t("shopDetails")}</h4>
      <div className="mt-4 space-y-3">
        {(
          [
            [t("shopName"), name, setName],
            [t("city"), city, setCity],
            [t("address"), address, setAddress],
            [t("phone"), phone, setPhone],
            [t("description"), description, setDescription],
          ] as Array<[string, string, (v: string) => void]>
        ).map(([label, value, set]) => (
          <label key={label} className="block">
            <span className="mb-1.5 block font-ui text-[10px] font-semibold text-ink">{label}</span>
            <input value={value} onChange={(e) => set(e.target.value)} className="form-input" />
          </label>
        ))}
        <button
          onClick={async () => {
            await updateShop(shop.id, {
              name: name.trim() || shop.name,
              city: city.trim() || null,
              address: address.trim() || null,
              phone: phone.trim() || null,
              description: description.trim() || null,
            }).catch((e) => props.notify(e instanceof Error ? e.message : t("errGeneric")));
            props.notify(t("saved"));
            props.refresh();
          }}
          className="button-primary w-full justify-center !py-3"
        >
          {t("save")}
        </button>
      </div>
    </div>
  );
}

function CatalogModal({
  props,
  kind,
  existing,
  barbers,
  onClose,
  onDone,
}: {
  props: OwnerProps;
  kind: "service" | "barber" | "chair";
  existing?: Service | Barber | Chair;
  barbers: Barber[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useLang();
  const shop = props.shop!;
  const [name, setName] = useState(
    existing ? ("display_name" in existing ? existing.display_name : existing.name) : "",
  );
  const [description, setDescription] = useState(
    existing && "description" in existing ? existing.description || "" : existing && "bio" in existing ? existing.bio || "" : "",
  );
  const [price, setPrice] = useState(existing && "price" in existing ? String(existing.price) : "5");
  const [duration, setDuration] = useState(
    existing && "duration_minutes" in existing ? String(existing.duration_minutes) : "30",
  );
  const [barberId, setBarberId] = useState(existing && "barber_id" in existing ? existing.barber_id || "" : "");
  const [active, setActive] = useState(existing ? existing.is_active : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const title =
    kind === "service" ? (existing ? t("edit") : t("addService")) : kind === "barber" ? (existing ? t("edit") : t("addBarber")) : existing ? t("edit") : t("addChair");

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (kind === "service") {
        const body = {
          shop_id: shop.id,
          name: name.trim(),
          description: description.trim() || null,
          price: Number(price) || 0,
          duration_minutes: Math.max(5, Number(duration) || 30),
          is_active: active,
        };
        if (existing) await updateService(existing.id, body);
        else await insertService(body);
      } else if (kind === "barber") {
        const body = { shop_id: shop.id, display_name: name.trim(), bio: description.trim() || null, is_active: active };
        if (existing) await updateBarber(existing.id, body);
        else await insertBarber({ ...body, user_id: null });
      } else {
        const body = { shop_id: shop.id, name: name.trim(), barber_id: barberId || null, is_active: active };
        if (existing) await updateChair(existing.id, body);
        else await insertChair(body);
      }
      props.notify(t("saved"));
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={title}>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="form-input" />
        </label>
        {kind !== "chair" && (
          <label className="block">
            <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">
              {kind === "barber" ? t("specialty") : t("description")}
            </span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className="form-input" />
          </label>
        )}
        {kind === "service" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("price")}</span>
              <input type="number" min="0" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} className="form-input" />
            </label>
            <label className="block">
              <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("durationMin")}</span>
              <input type="number" min="5" step="5" value={duration} onChange={(e) => setDuration(e.target.value)} className="form-input" />
            </label>
          </div>
        )}
        {kind === "chair" && (
          <label className="block">
            <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("barber")}</span>
            <select value={barberId} onChange={(e) => setBarberId(e.target.value)} className="form-input">
              <option value="">—</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.display_name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-ivory px-4 py-3">
          <span className="font-ui text-xs font-semibold text-ink">{t("active")}</span>
          <Toggle checked={active} onChange={() => setActive(!active)} label={t("active")} />
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-ui text-xs text-red-700">{error}</p>}
        <button disabled={busy || !name.trim()} onClick={submit} className="button-primary w-full justify-center !py-3.5 disabled:opacity-50">
          {busy ? t("pleaseWait") : t("save")}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Revenue & payments
export function OwnerRevenue(props: OwnerProps) {
  const { lang, t } = useLang();
  const data = useShopData(props.shop);
  const [recordOpen, setRecordOpen] = useState(false);
  if (!props.shop) return <CreateShopForm props={props} />;
  const shop = props.shop;
  const today = todayISO();
  const sum = (rows: Payment[]) => rows.reduce((s, p) => s + Number(p.amount), 0);
  const paid = data.payments.filter((p) => p.status === "paid");
  const paidToday = paid.filter((p) => (p.paid_at || p.created_at).slice(0, 10) === today);
  const paidMonth = paid.filter((p) => (p.paid_at || p.created_at).slice(0, 7) === today.slice(0, 7));
  const unpaid = data.payments.filter((p) => p.status === "unpaid");
  const byMethod = (m: PayMethod) => sum(paidMonth.filter((p) => p.method === m));
  const methodLabel = (m: PayMethod) => (m === "cash" ? t("cash") : m === "evc_plus" ? "EVC Plus" : "Zaad");

  return (
    <PageWrap>
      <SectionTitle
        eyebrow={shop.name}
        title={t("revenue")}
        level={1}
        action={
          <div className="flex items-center gap-3">
            <ShopSwitcher props={props} />
            <button onClick={() => setRecordOpen(true)} className="button-primary !px-4 !py-2.5">
              <Plus size={15} /> {t("recordPayment")}
            </button>
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("revenueToday")} value={money(sum(paidToday))} icon={CircleDollarSign} dark />
        <StatCard label={t("revenueMonth")} value={money(sum(paidMonth))} icon={BarChart3} />
        <StatCard label={t("unpaid")} value={money(sum(unpaid))} icon={Clock3} />
        <StatCard label={t("completedToday")} value={String(data.bookings.filter((b) => b.status === "completed").length)} icon={CheckCheck} />
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {(["cash", "evc_plus", "zaad"] as PayMethod[]).map((m) => (
          <div key={m} className="rounded-[24px] bg-white p-5 shadow-sm">
            <p className="font-ui text-[11px] font-semibold uppercase tracking-wider text-muted">{methodLabel(m)}</p>
            <p className="mt-2 font-display text-xl font-semibold text-ink">{money(byMethod(m))}</p>
            <p className="font-ui text-[10px] text-muted">{t("revenueMonth")}</p>
          </div>
        ))}
      </div>

      <section className="mt-5 overflow-hidden rounded-[26px] bg-white shadow-sm">
        <h3 className="px-5 pt-5 font-display text-base font-semibold text-ink">{t("recentPayments")}</h3>
        <div className="mt-2">
          {data.payments.length === 0 && <p className="px-5 py-6 font-ui text-xs text-muted">{t("noPayments")}</p>}
          {data.payments.slice(0, 30).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] px-5 py-3.5 last:border-0">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-amber-dark">
                <CircleDollarSign size={17} />
              </span>
              <div className="min-w-[130px] flex-1">
                <p className="font-ui text-sm font-semibold text-ink">{money(Number(p.amount))} · {methodLabel(p.method)}</p>
                <p className="font-ui text-[11px] text-muted">
                  {fmtDate(p.paid_at || p.created_at, lang)} · {fmtTime(p.paid_at || p.created_at)}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1.5 font-ui text-[10px] font-bold uppercase tracking-wider ${p.status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-sand text-amber-dark"}`}>
                {p.status === "paid" ? t("paid") : t("unpaid")}
              </span>
              {p.status === "unpaid" ? (
                <button
                  onClick={async () => {
                    await setPaymentStatus(p.id, "paid").catch(() => undefined);
                    await data.load();
                  }}
                  className="button-primary !px-3.5 !py-2"
                >
                  {t("markPaid")}
                </button>
              ) : (
                <button
                  onClick={async () => {
                    await setPaymentStatus(p.id, "unpaid").catch(() => undefined);
                    await data.load();
                  }}
                  className="button-secondary !px-3.5 !py-2"
                >
                  {t("markUnpaid")}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      {recordOpen && (
        <RecordPaymentModal
          props={props}
          queue={data.queue}
          services={data.services}
          onClose={() => setRecordOpen(false)}
          onDone={async () => {
            setRecordOpen(false);
            await data.load();
          }}
        />
      )}
    </PageWrap>
  );
}

function RecordPaymentModal({
  props,
  queue,
  services,
  onClose,
  onDone,
}: {
  props: OwnerProps;
  queue: QueueEntry[];
  services: Service[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useLang();
  const shop = props.shop!;
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PayMethod>("cash");
  const [entryId, setEntryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const servicePrice = (e: QueueEntry) => services.find((s) => s.id === e.service_id)?.price;

  const submit = async () => {
    const entry = queue.find((e) => e.id === entryId) || null;
    const amt = Number(amount) || (entry ? Number(servicePrice(entry) || 0) : 0);
    if (!amt) return;
    setBusy(true);
    setError("");
    try {
      await recordPayment({
        shopId: shop.id,
        bookingId: entry?.booking_id ?? null,
        queueEntryId: entry?.id ?? null,
        customerId: entry?.customer_id ?? null,
        amount: amt,
        method,
        status: "paid",
        recordedBy: props.user.id,
      });
      props.notify(t("saved"));
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t("recordPayment")}>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("queue")}</span>
          <select value={entryId} onChange={(e) => setEntryId(e.target.value)} className="form-input">
            <option value="">—</option>
            {queue.map((e) => (
              <option key={e.id} value={e.id}>
                {ticketCode(e)} · {e.customer_name || t("customer")}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("amount")} ($)</span>
          <input type="number" min="0" step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)} className="form-input" placeholder="5" />
        </label>
        <div>
          <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("paymentMethod")}</span>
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
                className={`rounded-full py-3 font-ui text-xs font-semibold transition ${method === m ? "bg-ink text-amber" : "bg-ivory text-ink border border-ink/10"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-ui text-xs text-red-700">{error}</p>}
        <button disabled={busy} onClick={submit} className="button-primary w-full justify-center !py-3.5 disabled:opacity-50">
          {busy ? t("pleaseWait") : t("save")}
        </button>
        <p className="flex items-center gap-1.5 font-ui text-[10px] text-muted">
          <Star size={11} className="text-amber" /> {t("payAtShop")}
        </p>
      </div>
    </Modal>
  );
}
