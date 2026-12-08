import { CheckCircle2, Play, Search, ShieldCheck, Wifi } from "lucide-react";

const POSTERS = [
  { name: "The Long Take", meta: "4K · 2.1 GB", poster: "/brand/posters/poster-1.jpg", status: "Ready" },
  { name: "Neon Harbor", meta: "1080p · 890 MB", poster: "/brand/posters/poster-3.jpg", status: "Ready" },
  { name: "Night Signal", meta: "1080p · 1.4 GB", poster: "/brand/posters/poster-5.jpg", status: "Check" },
];

export function AppPreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-[520px]"
      role="img"
      aria-label="Preview of the DirectStream catalog inside Nuvio, showing three saved movie links with status labels."
    >
      <div className="pointer-events-none absolute -inset-4 rounded-[2.4rem] bg-electric-500/[0.08] blur-2xl" />

      <div className="glass relative overflow-hidden rounded-[1.8rem] p-2.5 shadow-glass">
        <div
          className="relative overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-ink-950/80"
          style={{
            backgroundImage: "url(/brand/background.jpg)",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute inset-0 bg-ink-950/72" />

          <div className="relative">
            {/* window chrome */}
            <div className="flex items-center gap-2 border-b border-white/[0.08] px-3.5 py-2.5">
              <span className="h-2 w-2 rounded-full bg-ember-400/80" />
              <span className="h-2 w-2 rounded-full bg-amber-300/80" />
              <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
              <span className="ml-2 truncate font-mono text-[10px] text-mist-500">
                nuvio://directstream/manifest.json
              </span>
              <span className="ml-auto inline-flex items-center gap-1 text-[9px] font-medium text-emerald-300">
                <Wifi className="h-2.5 w-2.5" aria-hidden="true" />
                online
              </span>
            </div>

            <div className="p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-electric-300">
                    Nuvio
                  </p>
                  <p className="truncate text-sm font-semibold text-mist-100">Direct Links</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-medium text-emerald-200">
                  <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                  token-scoped
                </span>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5">
                <Search className="h-3 w-3 text-mist-500" aria-hidden="true" />
                <span className="text-[10px] text-mist-500">Search your direct links…</span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {POSTERS.map((item, index) => (
                  <div key={item.name} className="min-w-0">
                    <div
                      className="relative aspect-[2/3] overflow-hidden rounded-lg border border-white/10 bg-ink-800"
                      style={{
                        backgroundImage: `url(${item.poster})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }}
                    >
                      <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-ink-950/70 px-1.5 py-0.5 text-[7px] font-medium text-mist-200 backdrop-blur">
                        {index === 2 ? (
                          <span className="h-1 w-1 rounded-full bg-amber-300" />
                        ) : (
                          <span className="h-1 w-1 rounded-full bg-emerald-400" />
                        )}
                        {item.status}
                      </span>
                      <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-full border border-white/25 bg-ink-950/55 text-white/90 backdrop-blur">
                        <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[10px] font-medium text-mist-200">{item.name}</p>
                    <p className="truncate text-[8px] text-mist-500">{item.meta}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-2">
                <span className="flex min-w-0 items-center gap-1.5 text-[9px] text-mist-400">
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span className="truncate">3 links · inspected moments ago</span>
                </span>
                <span className="shrink-0 font-mono text-[8px] text-mist-500">directstream:</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-soft absolute -bottom-5 -left-2 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-glass sm:flex">
        <span className="grid h-8 w-8 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[11px] font-semibold text-mist-100">Headers encrypted</p>
          <p className="text-[9px] text-mist-500">AES-256-GCM · link-bound</p>
        </div>
      </div>

      <div className="glass-soft absolute -right-1 -top-4 hidden items-center gap-2 rounded-2xl px-3 py-2 shadow-glass sm:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-electric-400" />
        <p className="text-[10px] font-medium text-mist-200">SSRF guard active</p>
      </div>
    </div>
  );
}
