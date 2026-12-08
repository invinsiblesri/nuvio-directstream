"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleHelp,
  Database,
  FlaskConical,
  KeyRound,
  LifeBuoy,
  ListChecks,
  Play,
  RefreshCw,
  ServerCog,
  Timer,
  Wifi,
  XCircle,
} from "lucide-react";
import type { LinkStatus } from "@/lib/types";
import {
  api,
  ApiClientError,
  type HealthResponse,
  type InspectionDto,
  type InstallUrls,
} from "@/lib/client/api";
import { HeadersEditor, rowsToHeaders, type HeaderRow } from "@/components/headers-editor";
import { useToast } from "@/components/toast";
import {
  Badge,
  Banner,
  Button,
  Input,
  SectionHeading,
  Skeleton,
  StatusPill,
} from "@/components/ui";
import {
  STATUS_DESCRIPTIONS,
  formatBytes,
  formatDateUtc,
} from "@/lib/format";

const STATUS_ORDER: LinkStatus[] = [
  "ready",
  "possibly_compatible",
  "auth_required",
  "unsupported",
  "expired",
  "unreachable",
  "unknown",
];

type HealthState =
  | { kind: "loading" }
  | { kind: "ready"; health: HealthResponse; ok: boolean }
  | { kind: "error"; message: string };

interface EndpointCheck {
  label: string;
  detail: string;
  ok: boolean;
}

export default function HelpPage() {
  const toast = useToast();

  const [health, setHealth] = useState<HealthState>({ kind: "loading" });
  const [checks, setChecks] = useState<EndpointCheck[] | null>(null);
  const [checking, setChecking] = useState(false);

  const [url, setUrl] = useState("");
  const [rows, setRows] = useState<HeaderRow[]>([]);
  const [testing, setTesting] = useState(false);
  const [inspection, setInspection] = useState<InspectionDto | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setHealth({ kind: "loading" });
    try {
      // Read the body even on 503, because degraded health is still useful data.
      const response = await fetch("/api/health", { cache: "no-store" });
      const body = (await response.json()) as HealthResponse;
      setHealth({ kind: "ready", health: body, ok: response.ok && body.status === "ok" });
    } catch {
      setHealth({
        kind: "error",
        message: "The health endpoint could not be reached from the browser.",
      });
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  async function runEndpointChecks() {
    setChecking(true);
    setChecks(null);
    const results: EndpointCheck[] = [];
    try {
      const install: InstallUrls & { manifestPath?: string } = await api.getInstall();

      try {
        const response = await fetch(install.installUrl, { cache: "no-store" });
        const body = (await response.json()) as {
          id?: string;
          name?: string;
          catalogs?: Array<{ id?: string; name?: string }>;
        };
        const hasCatalog = Array.isArray(body.catalogs) && body.catalogs.length > 0;
        const cors = response.headers.get("access-control-allow-origin");
        const cache = response.headers.get("cache-control");
        const referrer = response.headers.get("referrer-policy");
        const headersOk =
          cors === "*" && /no-store/i.test(cache ?? "") && referrer === "no-referrer";
        results.push({
          label: "Manifest",
          detail: response.ok
            ? `${body.name ?? body.id ?? "manifest"} · ${hasCatalog ? "catalog declared" : "no catalog"}`
            : `HTTP ${response.status} — the token may have been rotated`,
          ok: response.ok && hasCatalog,
        });
        results.push({
          label: "CORS / cache / referrer headers",
          detail: headersOk
            ? "Access-Control-Allow-Origin: * · Cache-Control: private, no-store · Referrer-Policy: no-referrer"
            : `Unexpected headers (CORS ${cors ?? "missing"}, cache ${cache ?? "missing"}, referrer ${referrer ?? "missing"})`,
          ok: headersOk,
        });
      } catch {
        results.push({ label: "Manifest", detail: "Request failed", ok: false });
      }

      const catalogUrl = install.installUrl.replace(/\/manifest\.json$/, "/catalog/movie/direct-links.json");
      try {
        const response = await fetch(catalogUrl, { cache: "no-store" });
        const body = (await response.json()) as { metas?: unknown[] };
        const count = Array.isArray(body.metas) ? body.metas.length : -1;
        results.push({
          label: "Catalog",
          detail: response.ok
            ? `${count} ${count === 1 ? "item" : "items"} on the first page`
            : `HTTP ${response.status}`,
          ok: response.ok && count >= 0,
        });
      } catch {
        results.push({ label: "Catalog", detail: "Request failed", ok: false });
      }
    } catch (caught) {
      toast.error(
        "Diagnostics failed",
        caught instanceof ApiClientError ? caught.message : "Could not load the install URL.",
      );
    } finally {
      setChecks(results);
      setChecking(false);
    }
  }

  async function testLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setTestError("Paste a URL to test.");
      return;
    }

    const { headers, error } = rowsToHeaders(rows);
    if (error) {
      setTestError(error);
      return;
    }

    setTesting(true);
    setTestError(null);
    setInspection(null);
    try {
      const response = await api.testLink({
        url: trimmed,
        ...(Object.keys(headers).length ? { headers } : {}),
      });
      setInspection(response.inspection);
    } catch (caught) {
      setTestError(
        caught instanceof ApiClientError ? caught.message : "The test could not be completed.",
      );
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
            Diagnostics
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
            Help &amp; diagnostics
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
            Test a URL without saving it, verify the addon endpoints, and read the honest status
            glossary. Nothing here downloads a whole media file.
          </p>
        </div>
        <Button variant="secondary" size="md" icon={RefreshCw} onClick={() => void loadHealth()}>
          Re-check health
        </Button>
      </div>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-electric-400/25 bg-electric-500/10 text-electric-200">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-mist-100">Deployment health</h2>
              <p className="text-[11px] text-mist-500">Server-side checks from /api/health</p>
            </div>
          </div>
          {health.kind === "ready" ? (
            <Badge tone={health.ok ? "green" : "red"}>
              {health.ok ? "Healthy" : "Degraded"}
            </Badge>
          ) : null}
        </div>

        {health.kind === "loading" ? (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : health.kind === "error" ? (
          <div className="mt-4">
            <Banner tone="error" title="Health check unavailable">
              {health.message}
            </Banner>
          </div>
        ) : (
          <>
            <dl className="mt-4 grid gap-2 sm:grid-cols-2">
              <Fact
                icon={Database}
                label="Database"
                value={
                  health.health.database.configured
                    ? health.health.database.reachable === null
                      ? "Configured, reachability unknown"
                      : health.health.database.reachable
                        ? `Reachable · ${health.health.database.mode ?? "postgres"}`
                        : "Configured but not answering"
                    : "Not configured"
                }
                good={health.health.database.reachable === true}
                warn={!health.health.database.configured || health.health.database.reachable === false}
              />
              <Fact
                icon={KeyRound}
                label="Header encryption"
                value={
                  health.health.headersEncryption.configured
                    ? "Key valid · AES-256-GCM"
                    : "Key missing or invalid"
                }
                good={health.health.headersEncryption.configured}
                warn={!health.health.headersEncryption.configured}
              />
              <Fact
                icon={ServerCog}
                label="Runtime"
                value={`${health.health.runtime} · v${health.health.version}`}
                good
              />
              <Fact
                icon={Timer}
                label="Proxy timeout"
                value={`${Math.round(health.health.proxyTimeoutMs / 1000)}s upstream`}
                good
              />
              <Fact
                icon={Wifi}
                label="Public origin"
                value={health.health.appUrl ?? "APP_URL not set — derived from the request"}
                good={Boolean(health.health.appUrl)}
                warn={!health.health.appUrl}
              />
              <Fact
                icon={Activity}
                label="Checked"
                value={formatDateUtc(health.health.time)}
                good
              />
            </dl>
            {health.health.diagnostics?.length ? (
              <ul className="mt-3 space-y-1.5 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-3 text-xs leading-5 text-amber-100/90">
                {health.health.diagnostics.map((line) => (
                  <li key={line} className="flex gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-electric-400/25 bg-electric-500/10 text-electric-200">
              <ListChecks className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-mist-100">Addon endpoint check</h2>
              <p className="text-[11px] text-mist-500">
                Fetches the token-scoped manifest and catalog from this browser
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={FlaskConical}
            loading={checking}
            onClick={() => void runEndpointChecks()}
          >
            Run check
          </Button>
        </div>

        {checks ? (
          <ul className="mt-4 space-y-2">
            {checks.map((check) => (
              <li
                key={check.label}
                className="flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3"
              >
                {check.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-mist-100">{check.label}</p>
                  <p className="mt-0.5 text-xs leading-5 text-mist-400">{check.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-4 py-5 text-xs leading-5 text-mist-500">
            Run the check to confirm that the install URL, manifest, and catalog respond. The raw
            token is never printed here.
          </p>
        )}
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <SectionHeading
          eyebrow="Test link"
          title="Inspect without saving"
          description="HEAD first, a capped ranged GET only when needed. Large files are never downloaded."
        />

        <form onSubmit={testLink} className="mt-4 space-y-3">
          <Input
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              if (testError) setTestError(null);
            }}
            placeholder="https://cdn.example.com/movie.mp4"
            aria-label="URL to test"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
          />

          <HeadersEditor
            rows={rows}
            onChange={setRows}
            note="Optional. Values are used only for this test and are never stored by this page."
            label="Headers for this test"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" icon={Play} loading={testing}>
              Test link
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setRows([]);
                setInspection(null);
                setTestError(null);
              }}
            >
              Clear
            </Button>
          </div>
        </form>

        {testError ? (
          <div className="mt-4">
            <Banner tone="error" title="Test failed">
              {testError}
            </Banner>
          </div>
        ) : null}

        {inspection ? (
          <div className="mt-4 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={inspection.status} />
              <span className="text-xs text-mist-400">{STATUS_DESCRIPTIONS[inspection.status]}</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-mist-300">{inspection.statusDetail}</p>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <MiniFact
                label="HTTP status"
                value={
                  inspection.httpStatus === null ? "No response" : String(inspection.httpStatus)
                }
              />
              <MiniFact label="Final host" value={inspection.finalHost ?? "Unknown"} />
              <MiniFact label="MIME type" value={inspection.mime ?? "Unknown"} />
              <MiniFact
                label="Size"
                value={inspection.size !== null ? formatBytes(inspection.size) : "Not declared"}
              />
              <MiniFact
                label="Range support"
                value={
                  inspection.rangeSupported === null
                    ? "Unknown"
                    : inspection.rangeSupported
                      ? "Yes"
                      : "No"
                }
              />
              <MiniFact label="Auth required" value={inspection.authRequired ? "Yes" : "No"} />
              <MiniFact label="Redirects" value={String(inspection.redirects)} />
              <MiniFact
                label="Checked with headers"
                value={inspection.checkedWithHeaders ? "Yes" : "No"}
              />
              <MiniFact label="Filename" value={inspection.filename ?? "Unknown"} />
              <MiniFact label="Checked" value={formatDateUtc(inspection.checkedAt)} />
            </dl>
            <p className="mt-3 text-[11px] leading-5 text-mist-500">
              Codecs, audio tracks, subtitles, and DRM are not inspected. A Ready status means the
              origin declared a video type and answered — not that this device can decode it.
            </p>
          </div>
        ) : null}
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <SectionHeading
          eyebrow="Glossary"
          title="What each status means"
          description="The inspector never claims a link is playable just because it returned HTTP 200."
        />
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          {STATUS_ORDER.map((status) => (
            <div key={status} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
              <dt>
                <StatusPill status={status} />
              </dt>
              <dd className="mt-2 text-xs leading-5 text-mist-400">
                {STATUS_DESCRIPTIONS[status]}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <SectionHeading
          eyebrow="Playback"
          title="Choosing a playback mode"
          description="Direct is the default. Only use the proxy when the origin needs headers the player cannot send."
        />
        <ul className="mt-4 space-y-2 text-sm leading-6 text-mist-300">
          <li className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
            <strong className="text-mist-100">Direct.</strong> Nuvio opens the original URL. No
            bandwidth passes through this app, and signed query parameters are preserved.
          </li>
          <li className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
            <strong className="text-mist-100">Compatibility proxy.</strong> This deployment fetches
            the origin, decrypts saved headers, and forwards Range requests. Hosting bandwidth and
            duration limits apply; large files are a poor fit.
          </li>
          <li className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
            <strong className="text-mist-100">Send headers to player.</strong> The stream response
            includes <code className="font-mono text-xs">behaviorHints.proxyHeaders.request</code>
            {" "}and sets <code className="font-mono text-xs">notWebReady</code>. The player receives
            the header values, so use it only when you trust the client.
          </li>
          <li className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
            <strong className="text-mist-100">Inspect only.</strong> The link stays in the library
            for testing but is not exposed for playback.
          </li>
        </ul>
      </section>

      <section className="glass rounded-3xl p-5 sm:p-6">
        <SectionHeading
          eyebrow="Troubleshooting"
          title="Common fixes"
          description="The full guide lives in the repository."
          action={
            <a
              href="https://github.com/invinsiblesri/nuvio-directstream/blob/main/docs/TROUBLESHOOTING.md"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-electric-200 hover:text-white"
            >
              Open guide
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          }
        />
        <div className="mt-4 space-y-2">
          {[
            {
              q: "The manifest 404s in Nuvio",
              a: "The token path must be exact. Unknown, missing, and rotated tokens all return the same 404 by design. Copy the install URL again from Settings.",
            },
            {
              q: "The catalog is empty",
              a: "Save the link first (testing alone does not add it). Then remove and re-add the addon or restart Nuvio, because clients cache addon responses.",
            },
            {
              q: "A link says Ready but will not play",
              a: "Ready only proves the origin declared a video type. The codec, container, audio track, and device support are not inspected. Try another file or player.",
            },
            {
              q: "A signed URL stopped working",
              a: "Signed URLs expire. Open the link and press Inspect again, then replace the URL with a freshly signed one if the origin returns 404 or 410.",
            },
            {
              q: "Proxy playback fails on Vercel",
              a: "Functions have response-size and duration limits. Use direct mode for large files, or self-host with buffering disabled.",
            },
            {
              q: "A legitimate URL is blocked",
              a: "Private, loopback, link-local, CGNAT, and metadata addresses are intentionally blocked on every hop. Expose the media through a public HTTPS endpoint.",
            },
          ].map((item) => (
            <details
              key={item.q}
              className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-mist-100 [&::-webkit-details-marker]:hidden">
                {item.q}
                <CircleHelp className="h-4 w-4 shrink-0 text-mist-500" aria-hidden="true" />
              </summary>
              <p className="mt-2 text-xs leading-6 text-mist-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="glass-soft flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-electric-200">
            <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-mist-100">Need the full reference?</h2>
            <p className="mt-0.5 text-xs leading-5 text-mist-400">
              Deployment, protocol notes, and the manual acceptance matrix are in the docs.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="https://github.com/invinsiblesri/nuvio-directstream#readme"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-mist-200 transition hover:border-white/25 hover:text-white"
          >
            README
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href="https://github.com/invinsiblesri/nuvio-directstream/blob/main/docs/MANUAL-ACCEPTANCE.md"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-mist-200 transition hover:border-white/25 hover:text-white"
          >
            Acceptance matrix
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  good = false,
  warn = false,
}: {
  icon: typeof Database;
  label: string;
  value: string;
  good?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${
          warn ? "text-amber-300" : good ? "text-emerald-300" : "text-mist-500"
        }`}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">
          {label}
        </dt>
        <dd className="mt-0.5 break-words text-sm leading-5 text-mist-200">{value}</dd>
      </div>
    </div>
  );
}

function MiniFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-950/30 px-3 py-2">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
        {label}
      </dt>
      <dd className="mt-0.5 break-words font-mono text-xs text-mist-200">{value}</dd>
    </div>
  );
}
