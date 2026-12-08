import {
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  FileVideo2,
  Fingerprint,
  Gauge,
  KeyRound,
  Layers,
  Link2,
  LockKeyhole,
  PlayCircle,
  ServerCog,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { AppPreview } from "@/components/app-preview";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Badge, ButtonLink } from "@/components/ui";

const STEPS = [
  {
    number: "01",
    title: "Create a private library",
    body: "One click mints a 32-byte token. The database stores only its SHA-256 hash.",
    icon: KeyRound,
  },
  {
    number: "02",
    title: "Paste a direct link",
    body: "DirectStream inspects the origin, saves encrypted headers if you need them, and labels the result honestly.",
    icon: Link2,
  },
  {
    number: "03",
    title: "Install in Nuvio",
    body: "Add the token-scoped manifest URL once. Your catalog appears on every device using that install.",
    icon: PlayCircle,
  },
];

const FEATURES = [
  {
    title: "Honest status, not hype",
    body: "Ready, possibly compatible, auth required, expired, unsupported. Every label explains what the server actually observed.",
    icon: Gauge,
    tone: "blue",
  },
  {
    title: "AES-256-GCM header vault",
    body: "Authorization headers are encrypted with a key only the server holds and bound to the link ID with authenticated data.",
    icon: LockKeyhole,
    tone: "green",
  },
  {
    title: "SSRF guard on every hop",
    body: "DNS is resolved, validated, and pinned. Redirects are followed manually, capped at five, and checked again.",
    icon: ShieldCheck,
    tone: "blue",
  },
  {
    title: "Proxy only when you ask",
    body: "Direct playback is the default. The compatibility proxy is per link, clearly labeled, and warned about hosting limits.",
    icon: ServerCog,
    tone: "amber",
  },
  {
    title: "No media, no mystery host",
    body: "Your files stay on your storage. DirectStream stores links and metadata, not bytes.",
    icon: Database,
    tone: "slate",
  },
  {
    title: "Token-scoped from day one",
    body: "Unknown and missing tokens get the exact same 404. Rotating a token instantly invalidates the old install URL.",
    icon: Fingerprint,
    tone: "red",
  },
];

const LIMITS = [
  {
    title: "Codecs are not inspected",
    body: "The inspector reads HTTP headers and a tiny byte range. It cannot promise that a specific device can decode the file.",
  },
  {
    title: "Signed URLs expire",
    body: "If the origin starts returning 404 or 410, re-test the link. A fresh signed URL must be added or replaced.",
  },
  {
    title: "DRM is out of scope",
    body: "DirectStream plays plain direct media. It does not decrypt, download, or bypass any access control.",
  },
  {
    title: "The proxy has hosting limits",
    body: "Streaming through Vercel can hit response-size or duration caps. Direct mode or a self-hosted deployment avoids that ceiling.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
            <div className="animate-fade-up min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="blue">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Nuvio addon · bring your own storage
                </Badge>
                <Badge tone="neutral">Open source</Badge>
              </div>

              <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-mist-100 sm:text-5xl lg:text-6xl">
                Your direct links,
                <br />
                <span className="text-gradient">playing in Nuvio.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-7 text-mist-300 sm:text-lg">
                Paste authorized direct media URLs into a private library. Nuvio lists them as a
                clean catalog and plays them — with an honest status for every link, encrypted
                header storage, and no mystery middleman.
              </p>

              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                <ButtonLink href="/configure" size="lg" className="w-full sm:w-auto">
                  Create your library
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink
                  href="#how-it-works"
                  size="lg"
                  variant="secondary"
                  className="w-full sm:w-auto"
                >
                  See how it works
                </ButtonLink>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-mist-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  No credit card
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Postgres optional to start
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Your files stay put
                </span>
              </div>
            </div>

            <div className="animate-fade-up min-w-0 [animation-delay:120ms]">
              <AppPreview />
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="border-y border-white/[0.06] bg-white/[0.015]">
          <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
            {[
              { icon: KeyRound, label: "Token hashed at rest", detail: "SHA-256, never plaintext" },
              { icon: ShieldCheck, label: "Private ranges blocked", detail: "DNS validated and pinned" },
              { icon: FileVideo2, label: "Links, not bytes", detail: "Direct playback by default" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-electric-200">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-mist-200">{item.label}</p>
                  <p className="text-xs text-mist-500">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
                How it works
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-mist-100 sm:text-4xl">
                Three steps. No server-side media library.
              </h2>
              <p className="mt-3 text-sm leading-6 text-mist-400 sm:text-base">
                DirectStream is a catalog and a guardrail, not a hosting service. The media stays at
                the URL you control.
              </p>
            </div>

            <div className="mt-9 grid gap-4 md:grid-cols-3">
              {STEPS.map((step) => (
                <div key={step.number} className="glass relative overflow-hidden rounded-3xl p-6">
                  <span className="absolute right-4 top-3 font-mono text-5xl font-semibold text-white/[0.04]">
                    {step.number}
                  </span>
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-electric-400/25 bg-electric-500/10 text-electric-200">
                    <step.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-mist-100">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-mist-400">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="security" className="scroll-mt-20 border-t border-white/[0.06]">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
                  Built carefully
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-mist-100 sm:text-4xl">
                  Security you can audit.
                </h2>
                <p className="mt-3 text-sm leading-6 text-mist-400 sm:text-base">
                  The source is public. The token model, SSRF guard, encryption, and proxy behavior
                  are all covered by tests.
                </p>
              </div>
              <Badge tone="green" className="w-fit">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                80 automated tests
              </Badge>
            </div>

            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const toneClasses = {
                  blue: "border-electric-400/20 bg-electric-500/[0.06] text-electric-200",
                  green: "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200",
                  amber: "border-amber-300/20 bg-amber-300/[0.06] text-amber-200",
                  red: "border-ember-500/20 bg-ember-500/[0.06] text-rose-200",
                  slate: "border-white/10 bg-white/[0.04] text-mist-300",
                } as const;
                return (
                  <div
                    key={feature.title}
                    className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-5 transition hover:border-white/[0.14] hover:bg-white/[0.035]"
                  >
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-xl border ${toneClasses[feature.tone as keyof typeof toneClasses]}`}
                    >
                      <feature.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-mist-100">{feature.title}</h3>
                    <p className="mt-1.5 text-xs leading-6 text-mist-400">{feature.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Limits */}
        <section id="limits" className="scroll-mt-20 border-t border-white/[0.06]">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ember-300">
                  Honest limits
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-mist-100 sm:text-4xl">
                  What this app will not pretend to do.
                </h2>
                <p className="mt-3 text-sm leading-6 text-mist-400">
                  A good status page tells you the bad news too. These are the boundaries baked into
                  the design.
                </p>
                <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                  <div className="flex items-start gap-2.5">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <p className="text-xs leading-5 text-mist-400">
                      Only add media you own or are authorized to access. DirectStream does not grant
                      rights and does not bypass DRM or authentication.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {LIMITS.map((limit) => (
                  <div key={limit.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="flex items-center gap-2">
                      <Eye className="h-3.5 w-3.5 text-mist-500" aria-hidden="true" />
                      <h3 className="text-sm font-medium text-mist-200">{limit.title}</h3>
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-mist-500">{limit.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-white/[0.06]">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <div className="relative overflow-hidden rounded-[2rem] border border-electric-400/20 bg-gradient-to-br from-electric-500/[0.14] via-ink-900/60 to-ember-500/[0.08] p-6 shadow-glass sm:p-10">
              <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-electric-500/20 blur-[90px]" />
              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
                    Bring your library. Keep your files.
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-mist-300">
                    The app is deployable today. Add Postgres when you are ready; without it, every
                    screen explains exactly what is missing.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <ButtonLink href="/configure" size="lg" className="w-full sm:w-auto">
                    Start now
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </ButtonLink>
                  <ButtonLink
                    href="/configure?mode=signin"
                    size="lg"
                    variant="secondary"
                    className="w-full sm:w-auto"
                  >
                    I have a token
                  </ButtonLink>
                </div>
              </div>
              <div className="relative mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-mist-400">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="h-3 w-3 text-electric-300" aria-hidden="true" />
                  Node.js runtime
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3 w-3 text-electric-300" aria-hidden="true" />
                  Postgres or in-memory tests
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3 w-3 text-electric-300" aria-hidden="true" />
                  Token rotation built in
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
