"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Film,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand";
import { useLibrary, LibraryProvider } from "@/components/library-provider";
import { Button, ButtonLink, Spinner } from "@/components/ui";
import { useToast } from "@/components/toast";
import { api } from "@/lib/client/api";
import { formatDateUtc } from "@/lib/format";

const NAV = [
  { href: "/dashboard", label: "Home", icon: LayoutGrid, exact: true },
  { href: "/dashboard/library", label: "My Library", icon: Film, exact: true },
  { href: "/dashboard/links/new", label: "Add a link", icon: Plus, exact: true },
  { href: "/dashboard/help", label: "Help & diagnostics", icon: LifeBuoy, exact: true },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, exact: true },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-1" aria-label="Dashboard">
      {NAV.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? "border border-electric-400/25 bg-electric-500/12 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "border border-transparent text-mist-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? "text-electric-300" : ""}`} aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { data, error, reload } = useLibrary();

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-4">
        <Logo tagline="your library" />
      </div>

      <div className="mt-7 flex-1 overflow-y-auto px-3">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-mist-500">
          Workspace
        </p>
        <NavLinks onNavigate={onNavigate} />

        <div className="mt-6 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist-500">
              Library
            </span>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300/80" aria-hidden="true" />
          </div>
          {data ? (
            <>
              <p className="mt-2 truncate font-mono text-[11px] text-mist-300" title={data.library.id}>
                {data.library.id}
              </p>
              <p className="mt-1 text-[11px] text-mist-500">
                Created {formatDateUtc(data.library.createdAt)}
              </p>
            </>
          ) : error ? (
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-rose-200 hover:text-white"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Retry loading
            </button>
          ) : (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-mist-500">
              <Spinner className="h-3 w-3" /> Loading…
            </div>
          )}
        </div>

        <a
          href="https://github.com/invinsiblesri/nuvio-directstream#readme"
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-mist-500 transition hover:bg-white/[0.04] hover:text-mist-200"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Documentation
          <ArrowUpRight className="ml-auto h-3 w-3" aria-hidden="true" />
        </a>
      </div>

      <div className="border-t border-white/[0.06] p-3">
        <button
          type="button"
          onClick={async () => {
            try {
              await api.logout();
              toast.success("Signed out", "The library cookie was cleared on this device.");
              router.replace("/");
            } catch {
              toast.error("Could not sign out");
            }
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-mist-400 transition hover:bg-ember-500/10 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

function HealthPill() {
  const [state, setState] = useState<"idle" | "checking" | "ok" | "warn">("idle");

  async function check() {
    setState("checking");
    try {
      const health = await api.health();
      setState(health.status === "ok" ? "ok" : "warn");
    } catch {
      setState("warn");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void check()}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
        state === "ok"
          ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
          : state === "warn"
            ? "border-amber-300/25 bg-amber-300/10 text-amber-100"
            : "border-white/10 bg-white/[0.04] text-mist-400 hover:text-white"
      }`}
      title="Check deployment health"
    >
      {state === "checking" ? (
        <Spinner className="h-3 w-3" />
      ) : state === "ok" ? (
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
      ) : state === "warn" ? (
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-mist-400" aria-hidden="true" />
      )}
      {state === "ok"
        ? "Systems normal"
        : state === "warn"
          ? "Needs attention"
          : state === "checking"
            ? "Checking"
            : "Health"}
    </button>
  );
}

function DashboardChrome({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { data, loading, error, reload } = useLibrary();
  const router = useRouter();

  return (
    <div className="min-h-dvh lg:flex">
      <aside
        aria-label="Primary navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-[268px] border-r border-white/[0.06] bg-ink-950/55 backdrop-blur-2xl lg:block"
      >
        <SidebarContent />
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <aside
            aria-label="Navigation menu"
            className="animate-drawer relative h-full w-[84%] max-w-[300px] border-r border-white/10 bg-ink-900/95"
          >
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-mist-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1 lg:pl-[268px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-ink-950/65 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mist-200 lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Link href="/dashboard" className="truncate font-medium text-mist-200 hover:text-white">
              {data ? "Direct Links" : "Nuvio DirectStream"}
            </Link>
            {data ? (
              <>
                <span className="text-white/20" aria-hidden="true">
                  /
                </span>
                <span className="truncate text-xs text-mist-500">
                  {data.library.stats.total} {data.library.stats.total === 1 ? "link" : "links"}
                </span>
              </>
            ) : null}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <HealthPill />
            <ButtonLink
              href="/dashboard/links/new"
              size="sm"
              icon={Plus}
              aria-label="Add link"
              className="px-2.5 sm:px-4"
            >
              <span className="hidden sm:inline">Add link</span>
            </ButtonLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {loading && !data ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-mist-400">
              <Spinner className="h-6 w-6 text-electric-300" />
              Loading your library…
            </div>
          ) : error && !data ? (
            <div className="mx-auto max-w-lg rounded-3xl border border-ember-500/25 bg-ember-500/[0.06] p-6">
              <div className="flex items-center gap-2 text-rose-100">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                <h2 className="text-base font-semibold">The library could not load</h2>
              </div>
              <p className="mt-2 text-sm leading-6 text-mist-300">{error.message}</p>
              {error.diagnostics.length ? (
                <ul className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-ink-950/40 p-3 text-xs leading-5 text-mist-400">
                  {error.diagnostics.map((line) => (
                    <li key={line} className="flex gap-2">
                      <span className="text-electric-300">→</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" icon={RefreshCw} onClick={() => void reload()}>
                  Try again
                </Button>
                {error.status === 401 ? (
                  <Button onClick={() => router.push("/configure")}>Sign in</Button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="animate-fade-in">{children}</div>
          )}
        </main>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <LibraryProvider>
      <DashboardChrome>{children}</DashboardChrome>
    </LibraryProvider>
  );
}
