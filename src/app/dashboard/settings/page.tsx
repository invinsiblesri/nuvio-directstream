"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LogOut,
  RefreshCw,
  RotateCcw,
  ServerCog,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  api,
  ApiClientError,
  type HealthResponse,
  type InstallUrls,
  type RotateResponse,
} from "@/lib/client/api";
import { useLibrary } from "@/components/library-provider";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  ConfirmDialog,
  CopyButton,
  Skeleton,
} from "@/components/ui";
import { InstallPanel } from "@/components/install-panel";
import { TokenReveal } from "@/components/token-reveal";
import { formatDateUtc } from "@/lib/format";

export default function SettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const { data, loading, reload } = useLibrary();

  const [install, setInstall] = useState<InstallUrls | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [rotated, setRotated] = useState<RotateResponse | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const loadInstall = useCallback(async () => {
    try {
      const response = await api.getInstall();
      setInstall({ installUrl: response.installUrl, deepLink: response.deepLink });
      setInstallError(null);
    } catch (caught) {
      setInstallError(
        caught instanceof ApiClientError ? caught.message : "Could not load the install URL.",
      );
    }
  }, []);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const response = await api.health();
      setHealth(response);
      setHealthError(null);
    } catch (caught) {
      setHealthError(caught instanceof ApiClientError ? caught.message : "Health check failed.");
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInstall();
    void loadHealth();
  }, [loadInstall, loadHealth]);

  async function rotate() {
    setRotating(true);
    try {
      const response = await api.rotateToken();
      setRotated(response);
      setInstall({ installUrl: response.installUrl, deepLink: response.deepLink });
      setConfirmRotate(false);
      toast.success("Token rotated", "Old install URLs stopped working immediately.");
      void reload();
    } catch (caught) {
      toast.error(
        "Rotation failed",
        caught instanceof ApiClientError ? caught.message : "Try again shortly.",
      );
    } finally {
      setRotating(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await api.logout();
      router.replace("/");
    } catch {
      toast.error("Could not sign out");
      setSigningOut(false);
    }
  }

  const stats = data?.library.stats;

  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
          Settings
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
          Access and deployment
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
          The install URL is a password. Rotate it if it leaks, and check deployment health when
          something behaves unexpectedly.
        </p>
      </div>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-mist-100">Library identity</h2>
          <Badge tone="green">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Token hashed at rest
          </Badge>
        </div>
        {loading && !data ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : data ? (
          <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">
                  Library ID
                </dt>
                <dd className="mt-1 flex min-w-0 items-center gap-2">
                  <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-mist-200">
                    {data.library.id}
                  </code>
                  <CopyButton
                    value={data.library.id}
                    label=""
                    copiedLabel=""
                    ariaLabel="Copy library ID"
                    variant="ghost"
                    size="sm"
                    className="shrink-0 px-2"
                  />
                </dd>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">
                  Created
                </dt>
                <dd className="mt-1 text-sm text-mist-200">{formatDateUtc(data.library.createdAt)}</dd>
              </div>
            </dl>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Links", stats?.total ?? 0],
                ["Ready", stats?.ready ?? 0],
                ["Needs attention", stats?.needsAttention ?? 0],
                ["Proxied", stats?.proxied ?? 0],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-center"
                >
                  <p className="text-lg font-semibold text-mist-100">{value}</p>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-mist-500">{label}</p>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <h2 className="text-base font-semibold text-mist-100">Install & access</h2>
        <p className="mt-1 text-xs leading-5 text-mist-500">
          This URL contains the current token. Every client using the old URL stops working after a
          rotation.
        </p>
        <div className="mt-4">
          {install ? (
            <InstallPanel installUrl={install.installUrl} deepLink={install.deepLink} compact />
          ) : installError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3">
              <p className="text-xs text-amber-100/80">{installError}</p>
              <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => void loadInstall()}>
                Retry
              </Button>
            </div>
          ) : (
            <Skeleton className="h-11 w-full" />
          )}
        </div>
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold text-mist-100">
              <RotateCcw className="h-4 w-4 text-electric-300" aria-hidden="true" />
              Rotate token
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-mist-500">
              Generates a new 32-byte token, replaces the stored SHA-256 hash, and updates the cookie
              on this device. Nuvio will need the new install URL.
            </p>
          </div>
          <Button
            variant="secondary"
            icon={KeyRound}
            onClick={() => setConfirmRotate(true)}
            disabled={rotating}
          >
            Rotate token
          </Button>
        </div>

        {rotated ? (
          <div className="mt-4 space-y-4 rounded-2xl border border-electric-400/25 bg-electric-500/[0.05] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-electric-50">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              New token active
            </div>
            <TokenReveal token={rotated.token} />
            <div className="rounded-xl border border-white/10 bg-ink-950/35 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">
                Re-install URL
              </p>
              <div className="mt-1.5 flex min-w-0 items-center gap-2">
                <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-mist-200">
                  {rotated.installUrl}
                </code>
                <CopyButton value={rotated.installUrl} label="Copy" size="sm" />
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-mist-100">
            <ServerCog className="h-4 w-4 text-electric-300" aria-hidden="true" />
            Deployment health
          </h2>
          <Button
            variant="ghost"
            size="sm"
            icon={RefreshCw}
            onClick={() => void loadHealth()}
            loading={healthLoading}
          >
            Recheck
          </Button>
        </div>

        {healthError ? (
          <div className="mt-4 rounded-2xl border border-ember-500/30 bg-ember-500/[0.08] p-4 text-sm text-rose-100">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Health check did not answer
            </p>
            <p className="mt-1 text-xs leading-5 text-rose-100/70">{healthError}</p>
          </div>
        ) : healthLoading && !health ? (
          <div className="mt-4 space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : health ? (
          <>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <HealthRow
                label="Database"
                ok={health.database.configured && health.database.reachable !== false}
                detail={
                  !health.database.configured
                    ? "DATABASE_URL is not set"
                    : health.database.mode === "memory-preview"
                      ? "In-memory preview (development only)"
                      : health.database.reachable === false
                        ? "Configured but unreachable"
                        : "Configured and reachable"
                }
              />
              <HealthRow
                label="Header encryption"
                ok={health.headersEncryption.configured}
                detail={
                  health.headersEncryption.configured
                    ? "32-byte key loaded"
                    : "HEADERS_ENCRYPTION_KEY missing or invalid"
                }
              />
              <HealthRow label="Runtime" ok detail={health.runtime} />
              <HealthRow
                label="Proxy timeout"
                ok
                detail={`${Math.round(health.proxyTimeoutMs / 1000)} seconds`}
              />
            </div>

            {health.diagnostics?.length ? (
              <div className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-300/[0.05] p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-100">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Diagnostics
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-amber-100/75">
                  {health.diagnostics.map((line) => (
                    <li key={line} className="flex gap-2">
                      <span className="text-amber-300">→</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="mt-3 text-[11px] text-mist-500">
              Checked {formatDateUtc(health.time)} · v{health.version}
            </p>
          </>
        ) : null}
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-mist-100">This device</h2>
            <p className="mt-1 text-xs leading-5 text-mist-500">
              Signing out clears the httpOnly session cookie. It does not delete the library or
              change the token.
            </p>
          </div>
          <Button
            variant="danger"
            icon={LogOut}
            onClick={() => void signOut()}
            loading={signingOut}
          >
            Sign out
          </Button>
        </div>
      </section>

      <section className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-mist-200">Documentation</h2>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-mist-400">
          <Link href="/dashboard" className="hover:text-white">
            Library
          </Link>
          <a
            href="https://github.com/invinsiblesri/nuvio-directstream#readme"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white"
          >
            README
          </a>
          <a
            href="https://github.com/invinsiblesri/nuvio-directstream/blob/main/docs/MANUAL-ACCEPTANCE.md"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white"
          >
            Manual acceptance
          </a>
          <a
            href="https://github.com/invinsiblesri/nuvio-directstream/blob/main/docs/PROTOCOL-NOTES.md"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white"
          >
            Protocol notes
          </a>
        </div>
      </section>

      <ConfirmDialog
        open={confirmRotate}
        title="Rotate the library token?"
        description="Every Nuvio client using the current install URL will stop working immediately. This device's session is updated, but other browsers will be signed out."
        confirmLabel="Rotate token"
        loading={rotating}
        tone="danger"
        onConfirm={() => void rotate()}
        onClose={() => setConfirmRotate(false)}
      />
    </div>
  );
}

function HealthRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
      ) : (
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-ember-400" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-mist-200">{label}</p>
        <p className="break-words text-[11px] leading-4 text-mist-500">{detail}</p>
      </div>
    </div>
  );
}
