"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button, IconButton, Input } from "@/components/ui";

export interface HeaderRow {
  id: string;
  name: string;
  value: string;
}

export function newHeaderRow(): HeaderRow {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `row-${Math.random().toString(36).slice(2)}`,
    name: "",
    value: "",
  };
}

export function rowsToHeaders(rows: HeaderRow[]): {
  headers: Record<string, string>;
  error: string | null;
} {
  const headers: Record<string, string> = {};
  const seen = new Set<string>();

  for (const row of rows) {
    const name = row.name.trim();
    if (!name && !row.value) continue;
    if (!name) return { headers: {}, error: "Every header value needs a header name." };

    const key = name.toLowerCase();
    if (seen.has(key)) {
      return { headers: {}, error: `The “${key}” header is listed twice.` };
    }
    seen.add(key);

    if (/[\r\n]/.test(row.value)) {
      return { headers: {}, error: `The value for “${key}” contains a line break.` };
    }
    headers[key] = row.value;
  }

  return { headers, error: null };
}

export function HeadersEditor({
  rows,
  onChange,
  note,
  label = "Request headers",
}: {
  rows: HeaderRow[];
  onChange: (rows: HeaderRow[]) => void;
  note?: string;
  label?: string;
}) {
  const [reveal, setReveal] = useState(false);

  function update(id: string, patch: Partial<HeaderRow>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mist-400">
          {label}
        </p>
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            icon={reveal ? EyeOff : Eye}
            onClick={() => setReveal((value) => !value)}
          >
            {reveal ? "Hide values" : "Show values"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => onChange([...rows, newHeaderRow()])}
          >
            Add header
          </Button>
        </div>
      </div>

      {note ? <p className="mt-1.5 text-xs leading-5 text-mist-500">{note}</p> : null}

      {rows.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-4 py-6 text-center">
          <p className="text-xs leading-5 text-mist-500">
            No request headers. Public URLs usually do not need any.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {rows.map((row, index) => (
            <div
              key={row.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-2xl border border-white/[0.07] bg-ink-950/35 p-2 sm:grid-cols-[1fr_1.4fr_auto]"
            >
              <Input
                aria-label={`Header ${index + 1} name`}
                placeholder="Authorization"
                value={row.name}
                onChange={(event) => update(row.id, { name: event.target.value })}
                autoComplete="off"
                spellCheck={false}
                className="font-mono text-xs"
              />
              <Input
                aria-label={`Header ${index + 1} value`}
                placeholder="Bearer …"
                type={reveal ? "text" : "password"}
                value={row.value}
                onChange={(event) => update(row.id, { value: event.target.value })}
                autoComplete="off"
                spellCheck={false}
                className="col-span-2 font-mono text-xs sm:col-span-1"
              />
              <IconButton
                label={`Remove header ${index + 1}`}
                icon={Trash2}
                onClick={() => onChange(rows.filter((item) => item.id !== row.id))}
                className="col-start-2 row-start-1 hover:border-ember-400/40 hover:bg-ember-500/10 hover:text-rose-200 sm:col-start-auto sm:row-start-auto"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
