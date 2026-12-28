import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckCheck,
  Compass,
  LayoutDashboard,
  LogOut,
  Scissors,
  Store,
  Ticket,
  UserRound,
  UsersRound,
} from "lucide-react";
import {
  getMyMemberships,
  getMyProfile,
  listShops,
  myQueueEntries,
  queueAhead,
  type Membership,
  type Profile,
  type Shop,
} from "./lib/api";
import { useLang, type TKey } from "./lib/i18n";
import { getCurrentUser, signOut, type AuthUser } from "./lib/supabase";
import type { View } from "./types";
import { AuthScreen } from "./components/AuthScreen";
import {
  BookingFlow,
  BookingsScreen,
  Confirmation,
  Discover,
  ProfileScreen,
  QueueScreen,
  usePoll,
  type BookingResult,
} from "./components/Customer";
import {
  CreateShopForm,
  OwnerAppointments,
  OwnerCatalog,
  OwnerOverview,
  OwnerQueue,
  OwnerRevenue,
  type OwnerProps,
} from "./components/Owner";
import { Logo, SmartImage, Toast } from "./components/ui";

type Notice = { id: string; title: string; body: string; target: View };

export default function App() {
  const { lang, setLang, t } = useLang();
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [myShops, setMyShops] = useState<Shop[]>([]);
  const [ownerShop, setOwnerShop] = useState<Shop | null>(null);
  const [view, setView] = useState<View>("discover");
  const [bookingShop, setBookingShop] = useState<Shop | null>(null);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("timo-jire-read-notices") || "[]") as string[];
    } catch {
      return [];
    }
  });

  const notify = useCallback((m: string) => setToast(m), []);
  const clearToast = useCallback(() => setToast(null), []);
  const navigate = useCallback((v: View) => {
    setView(v);
    setNoticesOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const refreshAccount = useCallback(async (user: AuthUser | null) => {
    if (!user) {
      setProfile(null);
      setMemberships([]);
      setMyShops([]);
      setOwnerShop(null);
      return;
    }
    const [prof, mems, shops] = await Promise.all([
      getMyProfile(user.id).catch(() => null),
      getMyMemberships(user.id).catch(() => [] as Membership[]),
      listShops().catch(() => [] as Shop[]),
    ]);
    setProfile(prof);
    if (prof?.preferred_language === "en" || prof?.preferred_language === "so") {
      setLang(prof.preferred_language);
    }
    setMemberships(mems);
    const mine = shops.filter((s) => mems.some((m) => m.shop_id === s.id));
    setMyShops(mine);
    setOwnerShop((current) => mine.find((s) => s.id === current?.id) || mine[0] || null);
  }, [setLang]);

  useEffect(() => {
    getCurrentUser()
      .then(async (user) => {
        setAuthUser(user);
        await refreshAccount(user);
      })
      .finally(() => setAuthLoading(false));
  }, [refreshAccount]);

  const hasShop = memberships.length > 0;
  const isOwnerView = view.startsWith("owner-");

  // In-app notifications derived from real queue state (polled).
  const loadNotices = useCallback(async () => {
    if (!authUser) {
      setNotices([]);
      return;
    }
    const entries = await myQueueEntries(authUser.id).catch(() => []);
    const out: Notice[] = [];
    for (const e of entries.slice(0, 10)) {
      if (e.status === "called") {
        out.push({ id: `${e.id}-called`, title: t("notifCalled"), body: `#${e.position}`, target: "queue" });
      } else if (e.status === "waiting") {
        const ahead = await queueAhead(e).catch(() => ({ ahead: 99, waitMinutes: 0 }));
        if (ahead.ahead <= 2) {
          out.push({
            id: `${e.id}-ahead-${ahead.ahead}`,
            title: t("notifApproaching"),
            body: ahead.ahead === 1 ? t("oneAhead") : `${ahead.ahead} ${t("peopleAhead")}`,
            target: "queue",
          });
        } else {
          out.push({ id: `${e.id}-confirmed`, title: t("notifConfirmed"), body: `#${e.position}`, target: "queue" });
        }
      } else if (e.status === "completed") {
        out.push({ id: `${e.id}-completed`, title: t("notifCompleted"), body: t("rateYourCut"), target: "queue" });
      } else if (e.status === "cancelled") {
        out.push({ id: `${e.id}-cancelled`, title: t("notifCancelled"), body: `#${e.position}`, target: "bookings" });
      }
    }
    setNotices(out);
  }, [authUser, t]);
  useEffect(() => {
    void loadNotices();
  }, [loadNotices]);
  usePoll(loadNotices, 15000);
  const unread = notices.filter((n) => !readIds.includes(n.id)).length;

  const markRead = () => {
    const ids = notices.map((n) => n.id);
    setReadIds(ids);
    try {
      localStorage.setItem("timo-jire-read-notices", JSON.stringify(ids));
    } catch {
      /* ignore */
    }
  };

  const customerNav: Array<{ id: View; label: TKey; icon: typeof Compass }> = [
    { id: "discover", label: "discover", icon: Compass },
    { id: "bookings", label: "bookings", icon: CalendarDays },
    { id: "queue", label: "queue", icon: Ticket },
    { id: "profile", label: "profile", icon: UserRound },
  ];
  const ownerNav: Array<{ id: View; label: TKey; icon: typeof Compass }> = [
    { id: "owner-overview", label: "overview", icon: LayoutDashboard },
    { id: "owner-queue", label: "ownerQueue", icon: UsersRound },
    { id: "owner-appointments", label: "appointments", icon: CalendarDays },
    { id: "owner-catalog", label: "catalog", icon: Scissors },
    { id: "owner-revenue", label: "revenue", icon: BarChart3 },
  ];
  const nav = isOwnerView ? ownerNav : customerNav;

  const ownerProps: OwnerProps | null = authUser
    ? {
        user: authUser,
        memberships,
        myShops,
        shop: ownerShop,
        setShop: setOwnerShop,
        refresh: () => void refreshAccount(authUser),
        notify,
        setView: navigate,
      }
    : null;

  const requireAuth = useCallback(() => navigate("auth"), [navigate]);

  const renderView = () => {
    switch (view) {
      case "auth":
        return (
          <AuthScreen
            onAuthenticated={async () => {
              const user = await getCurrentUser();
              setAuthUser(user);
              await refreshAccount(user);
              navigate(bookingShop ? "booking" : "discover");
            }}
            onBrowse={() => navigate("discover")}
          />
        );
      case "discover":
        return (
          <Discover
            user={authUser}
            query={query}
            setQuery={setQuery}
            onBook={(shop) => {
              setBookingShop(shop);
              navigate("booking");
            }}
            onCreateShop={() => (authUser ? navigate("owner-overview") : requireAuth())}
          />
        );
      case "booking":
        return bookingShop ? (
          <BookingFlow
            key={bookingShop.id}
            shop={bookingShop}
            user={authUser}
            profile={profile}
            onBack={() => navigate("discover")}
            requireAuth={requireAuth}
            onComplete={(result) => {
              setBookingResult(result);
              navigate("confirmation");
              void loadNotices();
            }}
          />
        ) : (
          <Discover user={authUser} query={query} setQuery={setQuery} onBook={(s) => { setBookingShop(s); navigate("booking"); }} onCreateShop={() => navigate("owner-overview")} />
        );
      case "confirmation":
        return bookingResult ? (
          <Confirmation result={bookingResult} setView={navigate} />
        ) : (
          <QueueScreen user={authUser} setView={navigate} notify={notify} requireAuth={requireAuth} />
        );
      case "queue":
        return <QueueScreen user={authUser} setView={navigate} notify={notify} requireAuth={requireAuth} />;
      case "bookings":
        return <BookingsScreen user={authUser} setView={navigate} notify={notify} requireAuth={requireAuth} />;
      case "profile":
        return (
          <ProfileScreen
            user={authUser}
            profile={profile}
            hasShop={hasShop}
            setView={navigate}
            notify={notify}
            requireAuth={requireAuth}
            refreshProfile={() => void refreshAccount(authUser)}
            onSignOut={async () => {
              await signOut();
              setAuthUser(null);
              await refreshAccount(null);
              navigate("discover");
            }}
          />
        );
      case "owner-overview":
        return ownerProps ? <OwnerOverview {...ownerProps} /> : null;
      case "owner-queue":
        return ownerProps ? <OwnerQueue {...ownerProps} /> : null;
      case "owner-appointments":
        return ownerProps ? <OwnerAppointments {...ownerProps} /> : null;
      case "owner-catalog":
        return ownerProps ? <OwnerCatalog {...ownerProps} /> : null;
      case "owner-revenue":
        return ownerProps ? <OwnerRevenue {...ownerProps} /> : null;
      default:
        return null;
    }
  };

  const displayName = profile?.full_name || authUser?.user_metadata?.full_name || authUser?.email || "";

  const langToggle = useMemo(
    () => (
      <div className="flex rounded-full border border-ink/10 bg-white p-1" role="group" aria-label={t("language")}>
        {(["so", "en"] as const).map((l) => (
          <button
            key={l}
            onClick={() => setLang(l)}
            className={`rounded-full px-3 py-1.5 font-ui text-[10px] font-bold transition ${lang === l ? "bg-ink text-amber" : "text-muted"}`}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>
    ),
    [lang, setLang, t],
  );

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber border-t-transparent" />
      </div>
    );
  }
  if (view === "auth") return <>{renderView()}{toast && <Toast key={toast} message={toast} onDone={clearToast} />}</>;

  return (
    <div className="min-h-screen bg-ivory font-ui text-ink">
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[244px] flex-col overflow-hidden bg-ink px-5 py-7 text-white lg:flex">
        <div className="absolute -left-24 top-1/3 h-64 w-64 rounded-full border-[45px] border-white/[0.018]" />
        <button onClick={() => navigate(isOwnerView ? "owner-overview" : "discover")} className="relative w-fit text-left">
          <Logo light />
        </button>
        <div className="relative mb-5 mt-9 flex items-center justify-between px-2">
          <span className="font-ui text-[8px] font-bold uppercase tracking-[0.22em] text-white/30">
            {isOwnerView ? t("ownerStudio") : t("discover")}
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-amber" />
        </div>
        <nav className="relative space-y-1.5" aria-label="Main">
          {nav.map(({ id, label, icon: Icon }) => {
            const active = view === id || (id === "discover" && (view === "booking" || view === "confirmation"));
            return (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3.5 text-left font-ui text-xs font-medium transition duration-300 ${
                  active ? "bg-white/[0.09] text-white" : "text-white/45 hover:bg-white/[0.05] hover:text-white/85"
                }`}
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${active ? "bg-amber text-ink" : "bg-white/[0.04] text-white/45"}`}>
                  <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span className="flex-1">{t(label)}</span>
              </button>
            );
          })}
        </nav>
        <div className="relative mt-auto space-y-4">
          {authUser ? (
            <>
              <button
                onClick={() => navigate(isOwnerView ? "discover" : "owner-overview")}
                className="w-full rounded-[22px] border border-white/[0.08] bg-white/[0.045] p-4 text-left transition hover:bg-white/[0.08]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber text-ink">
                  <Store size={17} />
                </span>
                <span className="mt-3 block font-display text-sm font-semibold">
                  {isOwnerView ? t("viewAsCustomer") : hasShop ? t("ownerStudio") : t("openYourShop")}
                </span>
              </button>
              <div className="flex items-center gap-3 border-t border-white/[0.08] px-1 pt-5">
                <SmartImage src="/images/avatar-alex.jpg" alt="" className="h-10 w-10 rounded-full" position="center 25%" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-ui text-xs font-semibold">{displayName}</p>
                  <p className="truncate font-ui text-[9px] text-white/35">{authUser.email}</p>
                </div>
                <button
                  aria-label={t("signOut")}
                  title={t("signOut")}
                  onClick={async () => {
                    await signOut();
                    setAuthUser(null);
                    await refreshAccount(null);
                    navigate("discover");
                  }}
                  className="text-white/40 hover:text-amber"
                >
                  <LogOut size={16} />
                </button>
              </div>
            </>
          ) : (
            <button onClick={requireAuth} className="button-primary w-full justify-center">
              {t("signIn")}
            </button>
          )}
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[244px]">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-ink/[0.07] bg-ivory/95 px-4 backdrop-blur-xl sm:px-6 lg:h-[76px] lg:px-9">
          <button onClick={() => navigate(isOwnerView ? "owner-overview" : "discover")} className="lg:hidden">
            <Logo />
          </button>
          <div className="hidden lg:block">
            <p className="font-display text-sm font-semibold text-ink">
              {isOwnerView ? ownerShop?.name || t("ownerStudio") : t("heroTitle")}
            </p>
            <p className="font-ui text-[9px] uppercase tracking-wider text-muted">
              {isOwnerView ? t("ownerStudio") : "Timo-Jire"}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {langToggle}
            {authUser && (
              <button onClick={() => setNoticesOpen(!noticesOpen)} className="icon-button relative bg-white/65" aria-label={t("notifications")}>
                <Bell size={18} />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-dark px-1 font-ui text-[8px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
            )}
            {!authUser && (
              <button onClick={requireAuth} className="button-primary !px-4 !py-2.5">
                {t("signIn")}
              </button>
            )}
            {authUser && (
              <button onClick={() => navigate("profile")} className="hidden items-center gap-2.5 rounded-full p-1 pr-2 transition hover:bg-white sm:flex">
                <SmartImage src="/images/avatar-alex.jpg" alt="" className="h-9 w-9 rounded-full" position="center 25%" />
                <span className="hidden max-w-[140px] truncate text-left font-ui text-[11px] font-semibold text-ink xl:block">
                  {displayName}
                </span>
              </button>
            )}
          </div>
        </header>

        {noticesOpen && (
          <>
            <button className="fixed inset-0 z-40 cursor-default" onClick={() => setNoticesOpen(false)} aria-label="Close" />
            <section className="fixed right-3 top-[70px] z-50 w-[calc(100%-24px)] max-w-[370px] overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white shadow-2xl animate-fade lg:right-8 lg:top-[84px]">
              <div className="flex items-center justify-between border-b border-ink/[0.07] p-5">
                <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{t("notifications")}</h2>
                <button onClick={markRead} className="flex items-center gap-1.5 font-ui text-[9px] font-semibold text-amber-dark">
                  <CheckCheck size={14} /> {t("completed")}
                </button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {notices.length === 0 ? (
                  <p className="p-5 font-ui text-xs text-muted">{t("noNotifications")}</p>
                ) : (
                  notices.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => navigate(n.target)}
                      className="flex w-full gap-3 border-b border-ink/[0.06] p-4 text-left last:border-0 hover:bg-sand/45"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand text-amber-dark">
                        <Bell size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-ui text-xs font-semibold text-ink">
                          {n.title}
                          {!readIds.includes(n.id) && <span className="h-1.5 w-1.5 rounded-full bg-amber" />}
                        </span>
                        <span className="mt-0.5 block font-ui text-[10px] text-muted">{n.body}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        <main>
          {isOwnerView && !authUser ? (
            <div className="mx-auto max-w-2xl px-4 py-16">
              <button onClick={requireAuth} className="button-primary w-full justify-center !py-4">
                {t("signIn")}
              </button>
            </div>
          ) : isOwnerView && ownerProps && !ownerShop && view !== "owner-overview" ? (
            <CreateShopForm props={ownerProps} />
          ) : (
            renderView()
          )}
        </main>
      </div>

      {view !== "booking" && view !== "confirmation" && (
        <nav
          className="fixed inset-x-0 bottom-0 z-50 flex h-[72px] items-start justify-around border-t border-ink/[0.08] bg-ivory/95 px-1 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur-xl lg:hidden"
          aria-label="Mobile"
        >
          {nav.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={`flex min-w-[58px] flex-1 flex-col items-center gap-1 font-ui text-[9px] font-medium transition ${active ? "text-ink" : "text-muted"}`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full transition ${active ? "bg-ink text-amber" : "text-muted"}`}>
                  <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span>{t(label)}</span>
              </button>
            );
          })}
        </nav>
      )}

      {toast && <Toast key={toast} message={toast} onDone={clearToast} />}
    </div>
  );
}
