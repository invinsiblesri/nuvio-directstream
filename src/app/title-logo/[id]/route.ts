import { ADDON_CORS } from "@/lib/addon/headers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function titleLines(value: string): string[] {
  const words = value.trim().replace(/\s+/g, " ").slice(0, 100).split(" ").filter(Boolean);
  if (!words.length) return ["DirectStream"];
  const lines = ["", ""];
  let line = 0;
  for (const word of words) {
    const target = lines[line] ?? "";
    if (target.length + word.length + (target ? 1 : 0) > 20 && line === 0) {
      line = 1;
    }
    const current = lines[line] ?? "";
    const next = `${current}${current ? " " : ""}${word}`.slice(0, 26);
    lines[line] = next;
    if (next.length >= 24 && line === 0) line = 1;
  }
  return lines.filter(Boolean).slice(0, 2);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  await context.params;
  const requestedName = new URL(request.url).searchParams.get("name")?.trim().slice(0, 120);
  const name = requestedName || "DirectStream";
  const lines = titleLines(name).map(escapeXml);
  const text = lines
    .map((line, index) => `<text x="24" y="${82 + index * 34}" fill="#ffffff" font-family="Arial,Helvetica,sans-serif" font-size="28" font-weight="700">${line}</text>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" role="img" aria-label="${escapeXml(name)}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#07152f"/><stop offset="1" stop-color="#2189ff"/></linearGradient></defs>
  <rect width="320" height="180" rx="18" fill="url(#g)"/>
  ${text}
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      ...ADDON_CORS,
      "content-type": "image/svg+xml; charset=utf-8",
      "content-disposition": "inline",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
