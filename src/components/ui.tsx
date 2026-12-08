"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  ClipboardCheck,
  Loader2,
  LockKeyhole,
  X,
  type LucideIcon,
} from "lucide-react";
import { clsx } from "clsx";
import type { LinkStatus, PlaybackMode } from "@/lib/types";
import {
  PLAYBACK_LABELS,
  STATUS_DESCRIPTIONS,
  STATUS_LABELS,
} from "@/lib/format";

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-electric-400/40 bg-electric-500 text-ink-950 shadow-blue-glow hover:bg-electric-400 hover:shadow-[0_0_46px_-8px_rgba(74,167,255,0.7)] active:bg-electric-500",
  secondary:
    "border-white/14 bg-white/[0.06] text-mist-100 hover:border-white/25 hover:bg-white/[0.1] active:bg-white/[0.08]",
  ghost:
    "border-transparent bg-transparent text-mist-200 hover:bg-white/[0.06] hover:text-white",
  danger:
    "border-ember-500/40 bg-ember-500/12 text-rose-100 hover:bg-ember-500/22 hover:border-ember-400/60",
  subtle:
    "border-white/10 bg-ink-800/70 text-mist-200 hover:border-white/20 hover:bg-ink-700/80",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 rounded-lg px-3 text-xs gap-1.5",
  md: "h-10 rounded-xl px-4 text-sm gap-2",
  lg: "h-12 rounded-2xl px-6 text-[15px] gap-2.5",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: LucideIcon;
}

function buttonClasses(variant: ButtonVariant, size: ButtonSize, className?: string): string {
  return clsx(
    "inline-flex select-none items-center justify-center whitespace-nowrap border font-semibold tracking-tight transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-55",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className,
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = "primary",
    size = "md",
    loading = false,
    icon: Icon,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClasses(variant, size, className)}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : Icon ? (
        <Icon className="h-4 w-4" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon: Icon,
  children,
  className,
  ...rest
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
}) {
  return (
    <Link href={href} className={buttonClasses(variant, size, className)} {...rest}>
      {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </Link>
  );
}

export function IconButton({
  label,
  icon: Icon,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        "inline-grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mist-300 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white disabled:opacity-50",
        className,
      )}
      {...rest}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={clsx("input-base", className)} {...rest} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={clsx("input-base scroll-thin min-h-[88px] resize-y", className)}
      {...rest}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <span className="relative block">
        <select
          ref={ref}
          className={clsx("input-base appearance-none pr-10", className)}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400"
          aria-hidden="true"
        />
      </span>
    );
  },
);

export function Field({
  label,
  htmlFor,
  hint,
  aside,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  aside?: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label className="label-base mb-0" htmlFor={htmlFor}>
          {label}
        </label>
        {aside}
      </div>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-rose-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs leading-5 text-mist-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={clsx("flex items-start gap-3", disabled && "opacity-60")}>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors duration-200",
          checked
            ? "border-electric-400/60 bg-electric-500/90"
            : "border-white/15 bg-white/10",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <span
          className={clsx(
            "absolute top-0.5 h-[1.125rem] w-[1.125rem] rounded-full bg-white shadow transition-all duration-200",
            checked ? "left-[22px]" : "left-0.5",
          )}
        />
      </button>
      <label htmlFor={id} className="min-w-0 cursor-pointer select-none">
        <span className="block text-sm font-medium text-mist-100">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-5 text-mist-400">{description}</span>
        ) : null}
      </label>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges and status                                                   */
/* ------------------------------------------------------------------ */

export const STATUS_STYLES: Record<LinkStatus, string> = {
  ready: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  possibly_compatible: "border-amber-300/30 bg-amber-300/10 text-amber-100",
  auth_required: "border-ember-400/35 bg-ember-500/12 text-rose-100",
  unsupported: "border-orange-400/30 bg-orange-400/10 text-orange-100",
  expired: "border-rose-400/30 bg-rose-500/12 text-rose-100",
  unreachable: "border-white/15 bg-white/[0.06] text-mist-300",
  unknown: "border-white/15 bg-white/[0.06] text-mist-300",
};

export function StatusPill({
  status,
  withDot = true,
  className,
}: {
  status: LinkStatus;
  withDot?: boolean;
  className?: string;
}) {
  const dot: Record<LinkStatus, string> = {
    ready: "bg-emerald-400",
    possibly_compatible: "bg-amber-300",
    auth_required: "bg-ember-400",
    unsupported: "bg-orange-400",
    expired: "bg-rose-400",
    unreachable: "bg-mist-400",
    unknown: "bg-mist-400",
  };
  return (
    <span
      className={clsx(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5 tracking-wide",
        STATUS_STYLES[status],
        className,
      )}
      title={STATUS_DESCRIPTIONS[status]}
    >
      {withDot ? (
        <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", dot[status])} aria-hidden="true" />
      ) : null}
      <span className="truncate">{STATUS_LABELS[status]}</span>
    </span>
  );
}

const PLAYBACK_STYLES: Record<PlaybackMode, string> = {
  direct: "border-electric-400/25 bg-electric-500/10 text-electric-100",
  proxy: "border-emerald-400/25 bg-emerald-400/10 text-emerald-100",
  player_headers: "border-amber-300/25 bg-amber-300/10 text-amber-100",
  inspect_only: "border-white/12 bg-white/[0.05] text-mist-300",
};

export function PlaybackBadge({ mode }: { mode: PlaybackMode }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5",
        PLAYBACK_STYLES[mode],
      )}
    >
      {mode === "proxy" ? (
        <LockKeyhole className="h-3 w-3" aria-hidden="true" />
      ) : null}
      {PLAYBACK_LABELS[mode]}
    </span>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "blue" | "red" | "green";
  className?: string;
}) {
  const tones = {
    neutral: "border-white/12 bg-white/[0.05] text-mist-300",
    blue: "border-electric-400/25 bg-electric-500/10 text-electric-100",
    red: "border-ember-500/30 bg-ember-500/10 text-rose-100",
    green: "border-emerald-400/25 bg-emerald-400/10 text-emerald-100",
  } as const;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Copy button                                                         */
/* ------------------------------------------------------------------ */

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { copied, copy };
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  ariaLabel,
  variant = "secondary",
  size = "sm",
  className,
  onResult,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  onResult?: (ok: boolean) => void;
}) {
  const { copied, copy } = useCopy();
  const accessibleName = ariaLabel ?? (label || (copied ? copiedLabel : "Copy to clipboard"));
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      icon={copied ? ClipboardCheck : Clipboard}
      onClick={async () => {
        const ok = await copy(value);
        onResult?.(ok);
      }}
      aria-label={accessibleName}
      aria-live="polite"
    >
      {copied ? copiedLabel : label}
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/* Loading states                                                      */
/* ------------------------------------------------------------------ */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("h-4 w-4 animate-spin", className)} aria-hidden="true" />;
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={clsx(
        "animate-shimmer rounded-xl bg-white/[0.055] bg-[length:700px_100%] bg-[linear-gradient(90deg,rgba(255,255,255,0.03),rgba(255,255,255,0.09),rgba(255,255,255,0.03))]",
        className,
      )}
    />
  );
}

export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-fade-in space-y-6" aria-label="Loading" role="status">
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-14 text-center",
        className,
      )}
    >
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-electric-200">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-mist-100">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-6 text-mist-400">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Banner                                                              */
/* ------------------------------------------------------------------ */

export function Banner({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: "info" | "warning" | "error" | "success";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const tones = {
    info: "border-electric-400/25 bg-electric-500/[0.07] text-electric-50",
    warning: "border-amber-300/25 bg-amber-300/[0.07] text-amber-50",
    error: "border-ember-500/30 bg-ember-500/[0.08] text-rose-50",
    success: "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-50",
  } as const;
  const icons = {
    info: CheckCircle2,
    warning: AlertTriangle,
    error: AlertTriangle,
    success: CheckCircle2,
  } as const;
  const Icon = icons[tone];
  return (
    <div className={clsx("rounded-2xl border p-4", tones[tone])}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-90" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          {children ? <div className="mt-1 text-sm leading-6 opacity-85">{children}</div> : null}
          {action ? <div className="mt-3">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation dialog                                                 */
/* ------------------------------------------------------------------ */

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, loading, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
        onClick={() => {
          if (!loading) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="animate-drawer relative w-full max-w-md rounded-3xl border border-white/12 bg-ink-850/95 p-6 shadow-glass"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-ember-500/30 bg-ember-500/10 text-rose-200">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              if (!loading) onClose();
            }}
            className="rounded-lg p-1 text-mist-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <h2 id="confirm-title" className="mt-4 text-lg font-semibold text-mist-100">
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-mist-400">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Section heading                                                     */
/* ------------------------------------------------------------------ */

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export { Check };
