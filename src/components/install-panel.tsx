"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Copy as CopyIcon,
  Info,
  Link2,
  Smartphone,
} from "lucide-react";
import { Badge, Banner, Button, CopyButton, useCopy } from "@/components/ui";
import { useToast } from "@/components/toast";

export function InstallPanel({
  installUrl,
  deepLink,
  compact = false,
}: {
  installUrl: string;
  deepLink: string;
  compact?: boolean;
}) {
  const toast = useToast();
  const { copied, copy } = useCopy();
  const [showManual, setShowManual] = useState(false);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="green">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          Ready to install
        </Badge>
        <Badge tone="neutral">Nuvio addon</Badge>
      </div>

      <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-ink-950/60 px-3 py-2.5">
          <Link2 className="h-4 w-4 shrink-0 text-mist-400" aria-hidden="true" />
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-mist-200" title={installUrl}>
            {installUrl}
          </code>
          <CopyButton
            value={installUrl}
            label={copied ? "Copied" : "Copy"}
            variant="ghost"
            size="sm"
            className="shrink-0"
            onResult={(ok) => {
              if (ok) toast.success("Manifest URL copied", "Paste it in Nuvio if the deep link does not open.");
              else toast.error("Could not copy", "Select the URL and copy it manually.");
            }}
          />
        </div>
        <div className="flex gap-2">
          <a
            href={deepLink}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-electric-400/40 bg-electric-500 px-4 text-sm font-semibold text-ink-950 shadow-blue-glow transition hover:bg-electric-400 sm:flex-none"
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            Open in Nuvio
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <Button
            variant="secondary"
            size="md"
            icon={copied ? CheckCircle2 : CopyIcon}
            aria-label="Copy link"
            onClick={async () => {
              const ok = await copy(deepLink);
              if (ok) toast.success("Deep link copied");
              else toast.error("Could not copy the deep link");
            }}
            className="shrink-0"
          >
            <span className="hidden sm:inline">Copy link</span>
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-5 text-mist-400">
          The token in this URL is the only key to your library. Treat it like a password.
        </p>
        <button
          type="button"
          onClick={() => setShowManual((value) => !value)}
          className="text-xs font-medium text-electric-200 transition hover:text-white"
        >
          {showManual ? "Hide manual install" : "How to install manually"}
        </button>
      </div>

      {showManual ? (
        <div className="mt-3 rounded-2xl border border-white/10 bg-ink-950/45 p-4">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric-300" aria-hidden="true" />
            <ol className="min-w-0 list-decimal space-y-1.5 pl-4 text-xs leading-5 text-mist-300">
              <li>Open Nuvio and go to Settings → Addons → Add addon.</li>
              <li>Paste the manifest URL above, or tap the deep link on the same device.</li>
              <li>Return to the home screen and open the new “Direct Links” catalog.</li>
            </ol>
          </div>
        </div>
      ) : null}

      {!compact ? (
        <div className="mt-4">
          <Banner tone="info" title="Keep this install URL private">
            Anyone with the link can read and play this library. Rotate the token in{" "}
            <Link href="/dashboard/settings" className="underline decoration-white/30 underline-offset-2 hover:text-white">
              Settings
            </Link>{" "}
            if it leaks.
          </Banner>
        </div>
      ) : null}
    </div>
  );
}
