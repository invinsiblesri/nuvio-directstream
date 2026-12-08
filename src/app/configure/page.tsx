"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Banner, Button, Field } from "@/components/ui";
import { InstallPanel } from "@/components/install-panel";
import { TokenInput, TokenReveal } from "@/components/token-reveal";
import { useToast } from "@/components/toast";
import {
  api,
  ApiClientError,
  type CreateLibraryResponse,
  type SignInResponse,
} from "@/lib/client/api";

type Tab = "create" | "signin";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export default function ConfigurePage() {
  const router = useRouter();
  const toast = useToast();

  const [tab, setTab] = useState<Tab>("create");
  const [creating, setCreating] = useState(false);
  const [signing, setSigning] = useState(false);
  const [token, setToken] = useState("");
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [created, setCreated] = useState<CreateLibraryResponse | null>(null);
  const [signedIn, setSignedIn] = useState<SignInResponse | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [next, setNext] = useState("/dashboard");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    const reasonParam = params.get("reason");
    const nextParam = params.get("next");
    if (mode === "signin") setTab("signin");
    if (reasonParam === "session") setReason("Your session expired or the token was rotated. Sign in again to continue.");
    if (nextParam && nextParam.startsWith("/")) setNext(nextParam);
  }, []);

  async function createLibrary() {
    setCreating(true);
    setError(null);
    try {
      const response = await api.createLibrary();
      setCreated(response);
      toast.success("Library created", "Your session cookie is set on this device.");
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not create the library.", 0);
      setError(apiError);
    } finally {
      setCreating(false);
    }
  }

  async function signIn() {
    setTokenError(null);
    setError(null);
    if (!TOKEN_PATTERN.test(token)) {
      setTokenError("A library token is exactly 43 URL-safe characters. Check for missing characters.");
      return;
    }

    setSigning(true);
    try {
      const response = await api.signIn(token);
      setSignedIn(response);
      toast.success("Signed in", "Opening your library…");
      router.push(next);
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not sign in.", 0);
      setError(apiError);
      if (apiError.status === 401) {
        setTokenError("That token did not match any library.");
      }
    } finally {
      setSigning(false);
    }
  }

  if (created) {
    return (
      <div className="flex min-h-dvh flex-col">
        <SiteHeader signedIn />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Library created
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-mist-100 sm:text-4xl">
              Save your token, then install the addon.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
              The token is the key to your catalog. It is shown once here and stored in an httpOnly
              cookie on this device.
            </p>

            <div className="mt-6 space-y-5">
              <TokenReveal token={created.token} />

              <section className="glass rounded-3xl p-5 sm:p-6">
                <h2 className="text-base font-semibold text-mist-100">Install in Nuvio</h2>
                <p className="mt-1 text-xs leading-5 text-mist-500">
                  On the device with Nuvio installed, tap “Open in Nuvio”, or paste the manifest URL
                  into Nuvio’s addon screen.
                </p>
                <div className="mt-4">
                  <InstallPanel installUrl={created.installUrl} deepLink={created.deepLink} />
                </div>
              </section>

              <Banner tone="info" title="Nothing appears in Nuvio until you add a link">
                Open the dashboard, paste a direct media URL, and let the inspector label it. The
                catalog is live immediately after that.
              </Banner>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => router.push("/")}>
                  Back to home
                </Button>
                <Button size="lg" onClick={() => router.push("/dashboard/links/new")}>
                  Add your first link
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (signedIn) {
    return (
      <div className="flex min-h-dvh flex-col">
        <SiteHeader signedIn />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-electric-300" aria-hidden="true" />
          <p className="mt-3 text-sm text-mist-300">Opening your library…</p>
          <Link href="/dashboard" className="mt-2 text-xs text-electric-200 hover:text-white">
            Continue manually
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)] lg:gap-12">
          <div className="animate-fade-up min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
              Configuration
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-mist-100 sm:text-4xl">
              {tab === "create" ? "Create a private library." : "Sign in to your library."}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-mist-400">
              {tab === "create"
                ? "One token, one catalog. The token is generated on the server and only its hash is written to the database."
                : "Use the token you saved when the library was created. If it is lost, create a new library or rotate it from a signed-in device."}
            </p>

            {reason ? (
              <div className="mt-5">
                <Banner tone="warning" title="Session required">
                  {reason}
                </Banner>
              </div>
            ) : null}

            <div className="mt-6 inline-flex rounded-2xl border border-white/10 bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => setTab("create")}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                  tab === "create"
                    ? "bg-white/[0.09] text-white shadow-sm"
                    : "text-mist-400 hover:text-mist-200"
                }`}
                aria-pressed={tab === "create"}
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  New library
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab("signin")}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                  tab === "signin"
                    ? "bg-white/[0.09] text-white shadow-sm"
                    : "text-mist-400 hover:text-mist-200"
                }`}
                aria-pressed={tab === "signin"}
              >
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  I have a token
                </span>
              </button>
            </div>

            <div className="glass mt-5 rounded-3xl p-5 sm:p-6">
              {tab === "create" ? (
                <div>
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-electric-400/25 bg-electric-500/10 text-electric-200">
                      <Wand2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-mist-100">What gets created</h2>
                      <p className="mt-1 text-xs leading-5 text-mist-500">
                        A library row, a hashed token, and an install URL shaped like{" "}
                        <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[10px] text-mist-300">
                          /&lt;token&gt;/manifest.json
                        </code>
                        .
                      </p>
                    </div>
                  </div>

                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {[
                      ["32-byte token", "SHA-256 hash stored"],
                      ["httpOnly cookie", "No token in URLs"],
                      ["Rotate anytime", "Old installs stop"],
                      ["No media stored", "Files stay at origin"],
                    ].map(([title, detail]) => (
                      <li
                        key={title}
                        className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-mist-200">{title}</span>
                          <span className="block text-[11px] text-mist-500">{detail}</span>
                        </span>
                      </li>
                    ))}
                  </ul>

                  {error ? <ConfigureError error={error} /> : null}

                  <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[11px] leading-5 text-mist-500">
                      Requires <code className="font-mono">DATABASE_URL</code> and one migration run.
                    </p>
                    <Button
                      size="lg"
                      onClick={() => void createLibrary()}
                      loading={creating}
                      icon={creating ? undefined : Wand2}
                    >
                      {creating ? "Creating library…" : "Create library"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <Field label="Library token" htmlFor="library-token">
                    <TokenInput
                      value={token}
                      onChange={(value) => {
                        setToken(value);
                        setTokenError(null);
                      }}
                      disabled={signing}
                      error={tokenError}
                    />
                  </Field>

                  {error ? <ConfigureError error={error} /> : null}

                  <Button
                    size="lg"
                    className="w-full"
                    onClick={() => void signIn()}
                    loading={signing}
                    icon={signing ? undefined : KeyRound}
                  >
                    {signing ? "Signing in…" : "Open my library"}
                  </Button>

                  <p className="text-center text-[11px] leading-5 text-mist-500">
                    Lost the token? You can still create a fresh library. Saved links cannot be
                    transferred between tokens.
                  </p>
                </div>
              )}
            </div>
          </div>

          <aside className="min-w-0 space-y-4 lg:pt-16">
            <div className="glass-soft rounded-3xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                Security model
              </div>
              <ul className="mt-3 space-y-3 text-xs leading-5 text-mist-400">
                <li className="flex gap-2.5">
                  <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-300" aria-hidden="true" />
                  <span>
                    The token authenticates both the config site and the addon routes. Config
                    mutations require an httpOnly cookie or a bearer token — never a query string.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-300" aria-hidden="true" />
                  <span>
                    Unknown and missing tokens receive an identical <code className="font-mono">404</code>{" "}
                    response. Token guesses reveal nothing about which route exists.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-300" aria-hidden="true" />
                  <span>
                    Rotation replaces the stored hash. Every old install URL stops working
                    immediately.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-amber-300/20 bg-amber-300/[0.04] p-5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-amber-50">Before you start</p>
                  <p className="mt-1 text-xs leading-5 text-amber-100/70">
                    A deployment without <code className="font-mono">DATABASE_URL</code> will return a
                    503 with diagnostics. That is intentional: no fake success, no silent data loss.
                  </p>
                  <Link
                    href="https://github.com/invinsiblesri/nuvio-directstream#deployment"
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-amber-100 hover:text-white"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Read deployment notes
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            <p className="px-1 text-[11px] leading-5 text-mist-500">
              Nuvio and Stremio are third-party clients. This project is not affiliated with either.
            </p>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function ConfigureError({ error }: { error: ApiClientError }) {
  return (
    <div className="mt-5 rounded-2xl border border-ember-500/30 bg-ember-500/[0.08] p-4">
      <div className="flex items-start gap-2 text-sm text-rose-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold">{error.message}</p>
          {error.code === "database_not_configured" ? (
            <p className="mt-1 text-xs leading-5 text-rose-100/65">
              This is a deployment configuration issue, not a bug in the form.
            </p>
          ) : null}
        </div>
      </div>
      {error.diagnostics.length ? (
        <ul className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-ink-950/35 p-3 text-xs leading-5 text-rose-100/75">
          {error.diagnostics.map((line) => (
            <li key={line} className="flex gap-2">
              <span className="text-ember-300">→</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
