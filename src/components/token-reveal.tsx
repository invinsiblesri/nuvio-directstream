"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, ShieldAlert } from "lucide-react";
import { useCopy } from "@/components/ui";
import { useToast } from "@/components/toast";

export function TokenReveal({ token }: { token: string }) {
  const toast = useToast();
  const { copied, copy } = useCopy();
  const [hidden, setHidden] = useState(false);

  return (
    <div className="rounded-2xl border border-ember-500/25 bg-ember-500/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-rose-50">This is the only time the token is shown</p>
          <p className="mt-0.5 text-xs leading-5 text-rose-100/70">
            Store it in a password manager. The database only holds a SHA-256 hash, so it cannot be
            recovered later — only rotated.
          </p>

          <div className="mt-3 flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-ink-950/60 px-3 py-2.5">
            <KeyRound className="h-4 w-4 shrink-0 text-ember-200" aria-hidden="true" />
            <code className="min-w-0 flex-1 break-all font-mono text-[12px] leading-5 text-mist-100">
              {hidden ? "•".repeat(Math.min(token.length, 43)) : token}
            </code>
            <button
              type="button"
              aria-label={hidden ? "Show token" : "Hide token"}
              onClick={() => setHidden((value) => !value)}
              className="rounded-lg p-1 text-mist-400 transition hover:bg-white/10 hover:text-white"
            >
              {hidden ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              aria-label="Copy token"
              onClick={async () => {
                const ok = await copy(token);
                if (ok) toast.success("Token copied");
                else toast.error("Could not copy the token");
              }}
              className="rounded-lg p-1 text-mist-400 transition hover:bg-white/10 hover:text-white"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TokenInput({
  value,
  onChange,
  disabled,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
          placeholder="Paste your 43-character library token"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "token-error" : "token-hint"}
          className="input-base pr-11 font-mono text-[13px]"
        />
        <button
          type="button"
          aria-label={visible ? "Hide token" : "Show token"}
          onClick={() => setVisible((current) => !current)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-mist-400 transition hover:bg-white/10 hover:text-white"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <p id="token-error" className="mt-1.5 text-xs text-rose-300">
          {error}
        </p>
      ) : (
        <p id="token-hint" className="mt-1.5 text-xs leading-5 text-mist-500">
          Sent in a POST body, stored in an httpOnly cookie, and never placed in a URL.
        </p>
      )}
    </div>
  );
}


