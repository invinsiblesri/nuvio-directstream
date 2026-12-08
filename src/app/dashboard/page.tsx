"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Film,
  LifeBuoy,
  Link2,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { api, ApiClientError, type InstallUrls, type LinkDto } from "@/lib/client/api";
import { useLibrary } from "@/components/library-provider";
import { useToast } from "@/components/toast";
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  EmptyState,
  Input,
  SectionHeading,
  Skeleton,
} from "@/components/ui";
import { InstallPanel } from "@/components/install-panel";
import { LinkRow } from "@/components/link-row";

const RECENT_LIMIT = 4;

export default function DashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: library, reload: reloadLibrary } = useLibrary();

  const [recent, setRecent] = useState<LinkDto[] | null>(null);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [install, setInstall] = useState<InstallUrls | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);

  const [quickUrl, setQuickUrl] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickLoading, setQuickLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingRecent(true);
    api
      .listLinks({ page: 1, limit: RECENT_LIMIT, sort: "recent" })
      .then((response) => {
        if (!active) return;
        setRecent(response.links);
        setRecentError(null);
      })
      .catch((caught) => {
        if (!active) return;
        setRecentError(
          caught instanceof ApiClientError ? caught.message : "Could not load recent links.",
        );
      })
      .finally(() => {
        if (active) setLoadingRecent(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    api
      .getInstall()
      .then((response) => {
        if (active) setInstall({ installUrl: response.installUrl, deepLink: response.deepLink });
      })
      .catch((caught) => {
        if (active) {
          setInstallError(
            caught instanceof ApiClientError ? caught.message : "Could not load the install URL.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = library?.library.stats;

  const statCards = useMemo(
    () => [
      {
        label: "Total links",
        value: stats?.total ?? 0,
        detail: "in this library",
        icon: Film,
        tone: "text-electric-200 border-electric-400/20 bg-electric-500/[0.07]",
      },
      {
        label: "Ready",
        value: stats?.ready ?? 0,
        detail: "declared media type",
        icon: ShieldCheck,
        tone: "text-emerald-200 border-emerald-400/20 bg-emerald-400/[0.07]",
      },
      {
        label: "Attention",
        value: stats?.needsAttention ?? 0,
        detail: "check the status",
        icon: TriangleAlert,
        tone: "text-amber-200 border-amber-300/20 bg-amber-300/[0.07]",
      },
      {
        label: "With headers",
        value: stats?.withHeaders ?? 0,
        detail: `${stats?.proxied ?? 0} proxied`,
        icon: SlidersHorizontal,
        tone: "text-mist-200 border-white/10 bg-white/[0.04]",
      },
    ],
    [stats],
  );

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
    void reloadLibrary();
  }, [reloadLibrary]);

  async function quickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = quickUrl.trim();
    if (!url) {
      setQuickError("Paste a direct media URL first.");
      return;
    }

    setQuickLoading(true);
    setQuickError(null);
    try {
      const response = await api.createLink({ url });
      toast.success("Link saved", `${response.link.displayName} is now in your Nuvio catalog.`);
      setQuickUrl("");
      router.push(`/dashboard/links/${response.link.id}`);
    } catch (caught) {
      setQuickError(
        caught instanceof ApiClientError ? caught.message : "The link could not be saved.",
      );
    } finally {
      setQuickLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
            Home
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
            Direct Links
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
            Paste an authorized direct media URL once, then play it in Nuvio. Nothing is downloaded,
            transcoded, or rehosted.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="md" icon={RefreshCw} onClick={refresh}>
            Refresh
          </Button>
          <ButtonLink href="/dashboard/links/new" size="md" icon={Plus}>
            Add link
          </ButtonLink>
        </div>
      </div>

      <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-electric-500/15 blur-3xl"
        />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">
              <Zap className="h-3 w-3" aria-hidden="true" />
              Quick add
            </Badge>
            <span className="text-[11px] text-mist-500">
              Public URLs only. Use the full composer for headers and playback modes.
            </span>
          </div>
          <form onSubmit={quickAdd} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500"
                aria-hidden="true"
              />
              <Input
                value={quickUrl}
                onChange={(event) => {
                  setQuickUrl(event.target.value);
                  if (quickError) setQuickError(null);
                }}
                placeholder="https://cdn.example.com/movie.mp4"
                aria-label="Direct media URL"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                className="pl-9"
              />
            </div>
            <Button type="submit" size="lg" icon={Sparkles} loading={quickLoading}>
              Add link
            </Button>
          </form>
          {quickError ? (
            <div className="mt-3">
              <Banner tone="error" title="Could not save that link">
                {quickError}
              </Banner>
            </div>
          ) : null}
          <p className="mt-3 text-[11px] leading-5 text-mist-500">
            Only add media you own or are authorized to access. Signed URLs expire; re-test them
            from the link page when playback stops.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="glass-soft rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist-500">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100">
                  {!stats ? <Skeleton className="h-8 w-12" /> : card.value}
                </p>
                <p className="mt-0.5 text-[11px] text-mist-500">{card.detail}</p>
              </div>
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${card.tone}`}
              >
                <card.icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>
        ))}
      </div>

      <section className="glass rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-electric-400/25 bg-electric-500/10 text-electric-200">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-mist-100">Install in Nuvio</h2>
              <p className="text-[11px] text-mist-500">Token-scoped manifest · secret URL</p>
            </div>
          </div>
          <Badge tone="neutral">Once per client</Badge>
        </div>
        <div className="mt-4">
          {install ? (
            <InstallPanel installUrl={install.installUrl} deepLink={install.deepLink} compact />
          ) : installError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3">
              <p className="text-xs text-amber-100/80">{installError}</p>
              <Button
                variant="ghost"
                size="sm"
                icon={RefreshCw}
                onClick={() => {
                  setInstallError(null);
                  api
                    .getInstall()
                    .then((response) =>
                      setInstall({ installUrl: response.installUrl, deepLink: response.deepLink }),
                    )
                    .catch(() => setInstallError("Still unavailable. Reload the page."));
                }}
              >
                Retry
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading
          eyebrow="Recent"
          title="Recently added"
          description="The four newest links in this library."
          action={
            <ButtonLink href="/dashboard/library" variant="secondary" size="sm">
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          }
        />

        {loadingRecent && recent === null ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-[92px] rounded-2xl" />
            ))}
          </div>
        ) : recentError ? (
          <div className="rounded-3xl border border-ember-500/25 bg-ember-500/[0.06] p-5">
            <div className="flex items-center gap-2 text-rose-100">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <p className="text-sm font-semibold">Recent links could not load</p>
            </div>
            <p className="mt-1.5 text-sm text-mist-300">{recentError}</p>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              className="mt-3"
              onClick={refresh}
            >
              Try again
            </Button>
          </div>
        ) : recent && recent.length > 0 ? (
          <ul className="space-y-2">
            {recent.map((link) => (
              <li key={link.id}>
                <LinkRow link={link} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Film}
            title="No links yet"
            description="Your catalog is empty. Add a direct media URL and it will show up in Nuvio immediately."
            action={
              <ButtonLink href="/dashboard/links/new" icon={Plus}>
                Add your first link
              </ButtonLink>
            }
          />
        )}
      </section>

      <section className="glass-soft flex flex-col gap-4 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-electric-200">
            <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-mist-100">Something not working?</h2>
            <p className="mt-0.5 text-xs leading-5 text-mist-400">
              Test any URL, read the status glossary, and check deployment health.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/help"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-electric-200 transition hover:text-white"
        >
          Help &amp; diagnostics
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
