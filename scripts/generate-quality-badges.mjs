import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = readFileSync(join(root, "src/lib/source-quality-tags.ts"), "utf8");
const outputDirectory = join(root, "public/brand/badges");
mkdirSync(outputDirectory, { recursive: true });

const pattern = /tag\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)"/g;
const tags = [];
for (const match of source.matchAll(pattern)) {
  tags.push({ label: match[1], slug: match[2], accent: match[3] });
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderSvg(label, accent) {
  const width = Math.max(96, Math.ceil(label.length * 10.5 + 42));
  const height = 52;
  const pillWidth = width - 16;
  const pillHeight = 34;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <filter id="glow" x="-30%" y="-50%" width="160%" height="200%">
      <feGaussianBlur stdDeviation="3.5" result="blur"/>
      <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.85 0" result="colored"/>
      <feMerge><feMergeNode in="colored"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.25"/>
      <stop offset="0.52" stop-color="#05070f" stop-opacity="0.92"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0.17"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="8" y="9" width="${pillWidth}" height="${pillHeight}" rx="17" fill="url(#bg)" stroke="${accent}" stroke-opacity="0.92" stroke-width="1.5" filter="url(#glow)"/>
  <rect x="11" y="11" width="${pillWidth - 6}" height="${pillHeight - 4}" rx="15" fill="url(#sheen)"/>
  <circle cx="22" cy="26" r="4.5" fill="${accent}" filter="url(#glow)"/>
  <text x="34" y="31" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="16" font-weight="800" letter-spacing="0.2" fill="#f4f7ff">${escapeXml(label)}</text>
</svg>`;
}

for (const { label, slug, accent } of tags) {
  const png = await sharp(Buffer.from(renderSvg(label, accent))).png().toBuffer();
  writeFileSync(join(outputDirectory, `${slug}-glow.png`), png);
}

console.log(`Generated ${tags.length} premium glowing quality badges.`);
