import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Scissors, ShieldCheck } from "lucide-react";
import { ApiError, resendConfirmation, signIn, signUp } from "../lib/supabase";
import { useLang, type TKey } from "../lib/i18n";
import { Logo, SmartImage } from "./ui";

function friendlyError(e: unknown, t: (k: TKey) => string): { message: string; notConfirmed: boolean } {
  const raw = e instanceof Error ? e.message : "";
  const status = e instanceof ApiError ? e.status : 0;
  const lower = raw.toLowerCase();
  if (status === 429 || lower.includes("rate limit")) return { message: t("errRateLimit"), notConfirmed: false };
  if (lower.includes("email not confirmed") || lower.includes("not confirmed"))
    return { message: t("errEmailNotConfirmed"), notConfirmed: true };
  if (lower.includes("invalid login credentials") || lower.includes("invalid credentials"))
    return { message: t("errInvalidCredentials"), notConfirmed: false };
  if (lower.includes("already registered") || lower.includes("already exists") || lower.includes("user already"))
    return { message: t("errUserExists"), notConfirmed: false };
  if (lower.includes("password") && (lower.includes("least") || lower.includes("weak") || lower.includes("short")))
    return { message: t("errWeakPassword"), notConfirmed: false };
  if (lower.includes("invalid") && lower.includes("email"))
    return { message: t("errInvalidEmail"), notConfirmed: false };
  return { message: raw || t("errGeneric"), notConfirmed: false };
}

export function AuthScreen({
  onAuthenticated,
  onBrowse,
}: {
  onAuthenticated: () => void;
  onBrowse: () => void;
}) {
  const { lang, setLang, t } = useLang();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showResend, setShowResend] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signup") {
        const result = await signUp(email.trim(), password, name.trim());
        if (result.session) onAuthenticated();
        else {
          setNotice(t("confirmEmailNotice"));
          setShowResend(true);
        }
      } else {
        await signIn(email.trim(), password);
        onAuthenticated();
      }
    } catch (e) {
      const friendly = friendlyError(e, t);
      setError(friendly.message);
      if (friendly.notConfirmed) setShowResend(true);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!email.trim()) return;
    setBusy(true);
    setError("");
    try {
      await resendConfirmation(email.trim());
      setNotice(t("confirmationResent"));
    } catch (e) {
      setError(friendlyError(e, t).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-ink lg:block">
        <SmartImage src="/images/hero-barber.jpg" alt="Barber at work" className="absolute inset-0 h-full w-full opacity-55" imageClassName="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/15" />
        <div className="relative flex h-full min-h-screen flex-col justify-between p-12 xl:p-16">
          <Logo light />
          <div className="max-w-xl pb-10 text-white">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 font-ui text-[10px] font-semibold uppercase tracking-[.2em] text-white/80">
              <Scissors size={13} /> {t("heroEyebrow")}
            </span>
            <h1 className="font-display text-5xl font-semibold leading-[1.08] tracking-[-.05em] xl:text-6xl">{t("heroTitle")}</h1>
            <p className="mt-6 max-w-md font-ui text-sm leading-7 text-white/65">{t("heroSub")}</p>
          </div>
          <p className="font-ui text-[10px] tracking-wide text-white/40">TIMO–JIRE · LOOK SHARP. LIVE WELL.</p>
        </div>
      </section>
      <section className="flex min-h-screen items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[430px]">
          <div className="mb-12 flex items-center justify-between lg:hidden">
            <Logo />
            <span className="rounded-full bg-sand px-3 py-1.5 font-ui text-[9px] font-semibold uppercase tracking-wider text-muted">{t("secureAccess")}</span>
          </div>
          <div className="mb-6 flex justify-end">
            <div className="flex rounded-full border border-ink/10 bg-white p-1" role="group" aria-label={t("language")}>
              {(["so", "en"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`rounded-full px-3.5 py-1.5 font-ui text-[11px] font-semibold transition ${lang === l ? "bg-ink text-amber" : "text-muted"}`}
                >
                  {l === "so" ? "Soomaali" : "English"}
                </button>
              ))}
            </div>
          </div>
          <div className="mb-9">
            <p className="font-ui text-[10px] font-bold uppercase tracking-[.2em] text-amber-dark">
              {mode === "signin" ? t("welcomeBack") : t("getStarted")}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-.045em] text-ink">
              {mode === "signin" ? t("signInTitle") : t("signUpTitle")}
            </h2>
            <p className="mt-3 font-ui text-sm leading-6 text-muted">{t("heroSub")}</p>
          </div>
          <form onSubmit={submit} className="space-y-5">
            {mode === "signup" && (
              <label className="block">
                <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("fullName")}</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="form-input py-3.5" placeholder={t("fullName")} autoComplete="name" />
              </label>
            )}
            <label className="block">
              <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("email")}</span>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="form-input py-3.5" placeholder="you@example.com" autoComplete="email" />
            </label>
            <label className="block">
              <span className="mb-2 block font-ui text-[11px] font-semibold text-ink">{t("password")}</span>
              <span className="relative block">
                <input required minLength={6} type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} className="form-input py-3.5 pr-12" placeholder="••••••••" autoComplete={mode === "signin" ? "current-password" : "new-password"} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted" aria-label="Toggle password visibility">
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-ui text-xs leading-5 text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 font-ui text-xs leading-5 text-emerald-800">{notice}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-4 font-ui text-xs font-semibold text-white transition hover:bg-amber hover:text-ink disabled:opacity-50">
              {busy ? t("pleaseWait") : mode === "signin" ? t("signIn") : t("signUp")}
              {!busy && <ArrowRight size={15} />}
            </button>
          </form>
          {showResend && (
            <button onClick={resend} disabled={busy} className="mt-4 w-full text-center font-ui text-xs font-semibold text-amber-dark hover:underline disabled:opacity-50">
              {t("resendConfirmation")}
            </button>
          )}
          <div className="mt-7 text-center">
            <p className="font-ui text-xs text-muted">
              {mode === "signin" ? t("newHere") : t("haveAccount")}{" "}
              <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setNotice(""); }} className="font-semibold text-amber-dark hover:underline">
                {mode === "signin" ? t("signUp") : t("signIn")}
              </button>
            </p>
            <button onClick={onBrowse} className="mt-4 font-ui text-xs font-semibold text-ink/70 underline decoration-amber decoration-2 underline-offset-4 hover:text-ink">
              {t("browseWithoutLogin")}
            </button>
          </div>
          <div className="mt-12 flex items-center justify-center gap-2 border-t border-ink/[.08] pt-6 font-ui text-[10px] text-muted">
            <ShieldCheck size={14} /> {t("protectedBy")}
          </div>
        </div>
      </section>
    </div>
  );
}
