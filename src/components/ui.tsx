import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ImageOff, Star, X } from "lucide-react";
import { cn } from "../utils/cn";

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3" aria-label="Timo-Jire home">
      <div className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path d="M10 11.5h20M20 11.5v17" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M12.5 29.5c4.8-4.2 10.2-4.2 15 0" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="30.5" cy="28.5" r="2.2" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className={`leading-none ${light ? "text-ivory" : "text-ink"}`}>
          <div className="font-display text-[17px] font-semibold tracking-[-0.04em]">TIMO<span className="text-amber">–</span>JIRE</div>
          <div className={`mt-1.5 font-ui text-[8px] font-semibold uppercase tracking-[0.28em] ${light ? "text-white/45" : "text-ink/45"}`}>Look sharp. Live well.</div>
        </div>
      )}
    </div>
  );
}

export function SmartImage({
  src,
  alt,
  className = "",
  imageClassName = "",
  position = "center",
}: {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  position?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn("relative overflow-hidden bg-[#dfd9ce]", className)}>
      {!loaded && !failed && <div className="image-shimmer absolute inset-0 z-10" aria-hidden="true" />}
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-sand text-ink/45">
          <ImageOff size={22} />
          <span className="font-ui text-[10px] uppercase tracking-wider">Image unavailable</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          className={cn("h-full w-full object-cover transition duration-700", loaded ? "scale-100 opacity-100" : "scale-[1.03] opacity-0", imageClassName)}
          style={{ objectPosition: position }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export function Rating({ value, reviews, light = false }: { value: number; reviews?: number; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-ui text-xs font-semibold ${light ? "text-white" : "text-ink"}`}>
      <Star size={13} className="fill-amber text-amber" strokeWidth={1.5} />
      {value.toFixed(1)}
      {reviews !== undefined && <span className={`font-normal ${light ? "text-white/55" : "text-muted"}`}>({reviews})</span>}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 cursor-default bg-ink/65 backdrop-blur-sm animate-fade" onClick={onClose} aria-label="Close dialog" />
      <div className={`modal-panel relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-ivory p-6 shadow-2xl sm:max-w-md sm:rounded-[28px] sm:p-7 ${className}`}>
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold tracking-[-0.03em] text-ink">{title}</h2>
          <button onClick={onClose} className="icon-button -mr-2 -mt-2" aria-label="Close">
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 3200);
    return () => window.clearTimeout(timer);
  }, [message, onDone]);
  return (
    <div className="toast fixed left-1/2 top-5 z-[120] flex w-[calc(100%-32px)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl bg-ink px-4 py-3.5 text-white shadow-2xl sm:top-7">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber text-ink"><Check size={15} strokeWidth={3} /></span>
      <p className="font-ui text-sm font-medium leading-5">{message}</p>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-300 ${checked ? "bg-amber" : "bg-ink/15"}`}
    >
      <span className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-300 ${checked ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-[330px] flex-col items-center justify-center rounded-[26px] border border-dashed border-ink/15 bg-white/45 px-7 py-12 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] bg-sand text-ink/60">{icon}</div>
      <h3 className="font-display text-xl font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-2 max-w-xs font-ui text-sm leading-6 text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function SectionTitle({ eyebrow, title, action, level = 2 }: { eyebrow?: string; title: string; action?: ReactNode; level?: 1 | 2 }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-2 font-ui text-[10px] font-bold uppercase tracking-[0.2em] text-amber-dark">{eyebrow}</p>}
        <Heading className={`font-display font-semibold leading-tight tracking-[-0.035em] text-ink ${level === 1 ? "text-[28px] sm:text-[34px]" : "text-[22px] sm:text-2xl"}`}>{title}</Heading>
      </div>
      {action}
    </div>
  );
}
