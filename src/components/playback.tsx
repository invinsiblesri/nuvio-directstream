"use client";

import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Eye,
  Play,
  Send,
  ServerCog,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  XCircle,
} from "lucide-react";
import type { LinkStatus, PlaybackMode } from "@/lib/types";
import { StatusPill } from "@/components/ui";
import { STATUS_DESCRIPTIONS, STATUS_LABELS, formatBytes, formatRelativeTime } from "@/lib/format";
import type { TestInspection } from "@/lib/client/api";

const MODES: Array<{
  id: PlaybackMode;
  title: string;
  description: string;
  icon: typeof Play;
  requiresHeaders: boolean;
}> = [
  {
    id: "direct",
    title: "Direct",
    description: "Nuvio opens the original URL. No bandwidth passes through this app.",
    icon: Play,
    requiresHeaders: false,
  },
  {
    id: "proxy",
    title: "Compatibility proxy",
    description: "This deployment fetches the file and forwards it, adding saved headers.",
    icon: ServerCog,
    requiresHeaders: true,
  },
  {
    id: "player_headers",
    title: "Send headers to player",
    description: "Nuvio receives the saved header values and makes the request itself.",
    icon: Send,
    requiresHeaders: true,
  },
  {
    id: "inspect_only",
    title: "Inspect only",
    description: "Store and test the link, but do not attempt playback with saved headers.",
    icon: Eye,
    requiresHeaders: true,
  },
];

export function modeFromFlags(link: {
  headerCount: number;
  proxyEnabled: boolean;
  exposeHeaders: boolean;
}): PlaybackMode {
  if (link.headerCount === 0) return "direct";
  if (link.proxyEnabled) return "proxy";
  if (link.exposeHeaders) return "player_headers";
  return "inspect_only";
}

export function flagsForMode(mode: PlaybackMode): {
  proxyEnabled: boolean;
  exposeHeaders: boolean;
} {
  return {
    proxyEnabled: mode === "proxy",
    exposeHeaders: mode === "player_headers",
  };
}

export function PlaybackModePicker({
  value,
  onChange,
  headerCount,
}: {
  value: PlaybackMode;
  onChange: (mode: PlaybackMode) => void;
  headerCount: number;
}) {
  return (
    <div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {MODES.map((mode) => {
          const disabled = mode.id === "direct" ? headerCount > 0 : mode.requiresHeaders && headerCount === 0;
          const selected = value === mode.id;
          const Icon = mode.icon;
          return (
            <button
              key={mode.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onChange(mode.id)}
              className={`min-w-0 rounded-2xl border p-3.5 text-left transition ${
                selected
                  ? "border-electric-400/50 bg-electric-500/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  : disabled
                    ? "cursor-not-allowed border-white/[0.06] bg-white/[0.015] opacity-45"
                    : "border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                  <Icon
                    className={`h-4 w-4 ${selected ? "text-electric-300" : "text-mist-400"}`}
                    aria-hidden="true"
                  />
                  {mode.title}
                </span>
                <span
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                    selected
                      ? "border-electric-300 bg-electric-400"
                      : "border-white/20 bg-transparent"
                  }`}
                >
                  {selected ? (
                    <CheckCircle2 className="h-3 w-3 text-ink-950" aria-hidden="true" />
                  ) : null}
                </span>
              </span>
              <span className="mt-1.5 block text-xs leading-5 text-mist-400">
                {mode.description}
              </span>
              {mode.id === "proxy" ? (
                <span className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-200/90">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Large files may exceed hosting limits.
                </span>
              ) : null}
              {mode.id === "player_headers" ? (
                <span className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-200/90">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Header values are sent to the player.
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {headerCount === 0 ? (
        <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-mist-500">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric-300" aria-hidden="true" />
          Add at least one request header to unlock the proxy, player-header, and inspect modes.
        </p>
      ) : null}
    </div>
  );
}

const STATUS_ICONS: Record<LinkStatus, typeof CheckCircle2> = {
  ready: CheckCircle2,
  possibly_compatible: AlertTriangle,
  auth_required: ShieldAlert,
  unsupported: XCircle,
  expired: WifiOff,
  unreachable: WifiOff,
  unknown: AlertTriangle,
};

export function InspectionSummary({
  inspection,
  compact = false,
}: {
  inspection: TestInspection;
  compact?: boolean;
}) {
  const Icon = STATUS_ICONS[inspection.status];

  return (
    <div
      className={`rounded-2xl border p-4 ${
        inspection.status === "ready"
          ? "border-emerald-400/25 bg-emerald-400/[0.06]"
          : inspection.status === "possibly_compatible"
            ? "border-amber-300/25 bg-amber-300/[0.06]"
            : "border-white/10 bg-white/[0.03]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Icon
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              inspection.status === "ready" ? "text-emerald-300" : "text-amber-200"
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-mist-100">
              {STATUS_LABELS[inspection.status]}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-mist-300">{inspection.statusDetail}</p>
          </div>
        </div>
        <StatusPill status={inspection.status} withDot={false} />
      </div>

      {!compact ? (
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3 text-xs sm:grid-cols-4">
          <Fact label="HTTP" value={inspection.httpStatus ? String(inspection.httpStatus) : "—"} />
          <Fact label="Type" value={inspection.mime ?? "Unknown"} mono />
          <Fact
            label="Size"
            value={inspection.size !== null ? formatBytes(inspection.size) : "Unknown"}
          />
          <Fact
            label="Range"
            value={
              inspection.rangeSupported === null
                ? "Unknown"
                : inspection.rangeSupported
                  ? "Supported"
                  : "Not advertised"
            }
          />
          {inspection.finalHost ? (
            <Fact label="Final host" value={inspection.finalHost} mono />
          ) : null}
          {inspection.filename ? <Fact label="Filename" value={inspection.filename} /> : null}
          <Fact label="Redirects" value={String(inspection.redirects)} />
          <Fact label="Checked" value={formatRelativeTime(inspection.checkedAt)} />
        </div>
      ) : null}

      {!compact && inspection.status !== "ready" ? (
        <p className="mt-2 text-[11px] leading-5 text-mist-500">
          {STATUS_DESCRIPTIONS[inspection.status]}
        </p>
      ) : null}
    </div>
  );
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">{label}</p>
      <p className={`mt-0.5 truncate text-mist-200 ${mono ? "font-mono text-[11px]" : ""}`} title={value}>
        {value}
      </p>
    </div>
  );
}

export function ModeNote({ mode, headerCount }: { mode: PlaybackMode; headerCount: number }) {
  if (mode === "proxy") {
    return (
      <div className="flex items-start gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-3 text-xs leading-5 text-amber-100/90">
        <ArrowRightLeft className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Playback goes through this deployment. Vercel Hobby caps responses and function duration; very
        large files may stop early. Self-host or use direct mode for full-size playback.
      </div>
    );
  }

  if (mode === "player_headers") {
    return (
      <div className="flex items-start gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-3 text-xs leading-5 text-amber-100/90">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {headerCount} saved header {headerCount === 1 ? "value is" : "values are"} returned to Nuvio in
        the stream response. Only enable this if you trust the client and its logs.
      </div>
    );
  }

  if (mode === "inspect_only") {
    return (
      <div className="flex items-start gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-5 text-mist-400">
        <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        The link is stored and can be re-tested, but Nuvio will receive a note instead of a working
        stream while headers are not exposed or proxied.
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] p-3 text-xs leading-5 text-emerald-100/90">
      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Direct playback uses your original URL. No media passes through this server.
    </div>
  );
}
