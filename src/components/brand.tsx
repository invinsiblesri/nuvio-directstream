import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

export function Logo({
  size = 40,
  showWordmark = true,
  href = "/",
  tagline = "direct links, your library",
}: {
  size?: number;
  showWordmark?: boolean;
  href?: string | null;
  tagline?: string;
}) {
  const mark = (
    <span className="flex min-w-0 items-center gap-3">
      <span
        className="relative grid shrink-0 place-items-center overflow-hidden rounded-[14px] border border-white/15 bg-ink-900 shadow-blue-glow"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo.svg"
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-cover"
        />
      </span>
      {showWordmark ? (
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold leading-5 tracking-tight text-mist-100">
            {APP_NAME}
          </span>
          <span className="hidden truncate text-[11px] font-medium uppercase tracking-[0.18em] text-mist-400 sm:block">
            {tagline}
          </span>
        </span>
      ) : null}
    </span>
  );

  if (!href) return mark;
  return (
    <Link href={href} className="rounded-2xl transition hover:opacity-90">
      {mark}
    </Link>
  );
}

export function SiteBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="panel-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
      <div className="absolute -left-48 -top-64 h-[34rem] w-[34rem] rounded-full bg-electric-500/12 blur-[130px]" />
      <div className="absolute -right-40 top-32 h-[28rem] w-[28rem] rounded-full bg-ember-500/8 blur-[140px]" />
      <div className="absolute bottom-[-18rem] left-1/3 h-[30rem] w-[30rem] rounded-full bg-electric-700/10 blur-[150px]" />
    </div>
  );
}

export function WordmarkLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-1.5 text-sm font-medium text-electric-200 transition hover:text-white"
    >
      {children}
      <ArrowUpRight
        className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
