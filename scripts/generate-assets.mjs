import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const brandDir = path.join(root, "public", "brand");
const posterDir = path.join(brandDir, "posters");
const appDir = path.join(root, "src", "app");
await mkdir(posterDir, { recursive: true });
await mkdir(appDir, { recursive: true });

function logoMark(size) {
  const s = size;
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="g" x1="80" y1="64" x2="432" y2="464" gradientUnits="userSpaceOnUse">
        <stop stop-color="#4AA7FF"/>
        <stop offset="0.55" stop-color="#2189FF"/>
        <stop offset="1" stop-color="#0C55DC"/>
      </linearGradient>
      <linearGradient id="r" x1="320" y1="96" x2="448" y2="224" gradientUnits="userSpaceOnUse">
        <stop stop-color="#FF8B97"/>
        <stop offset="1" stop-color="#FF4458"/>
      </linearGradient>
      <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="18" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <rect width="512" height="512" rx="128" fill="#070B16"/>
    <rect x="26" y="26" width="460" height="460" rx="108" fill="url(#g)" opacity="0.16" stroke="#4AA7FF" stroke-opacity="0.28" stroke-width="2"/>
    <circle cx="382" cy="130" r="26" fill="url(#r)" filter="url(#glow)"/>
    <path d="M196 160.5c0-17.2 18.9-27.7 33.5-18.7l152.3 97.5c13.8 8.8 13.8 29.1 0 37.9L229.5 375.2c-14.6 9-33.5-1.5-33.5-18.7V160.5Z" fill="#F4F7FF"/>
    <path d="M196 160.5c0-17.2 18.9-27.7 33.5-18.7l152.3 97.5c13.8 8.8 13.8 29.1 0 37.9L229.5 375.2c-14.6 9-33.5-1.5-33.5-18.7V160.5Z" fill="none" stroke="#D9ECFF" stroke-opacity="0.5" stroke-width="4"/>
  </svg>`;
}

const logoSvg = logoMark(512);

await sharp(Buffer.from(logoSvg)).png().resize(512, 512).toFile(path.join(brandDir, "logo.png"));
await sharp(Buffer.from(logoSvg)).png().resize(1024, 1024).toFile(path.join(brandDir, "logo-1024.png"));
await writeFile(path.join(brandDir, "logo.svg"), logoSvg, "utf8");
await writeFile(path.join(root, "src", "app", "icon.svg"), logoSvg.replace('width="512" height="512"', 'width="32" height="32"'), "utf8");

const palettes = [
  ["#0B6BF5", "#4AA7FF", "#FF4458"],
  ["#7C3AED", "#3B82F6", "#FF6675"],
  ["#0891B2", "#22D3EE", "#FF4458"],
  ["#1D4ED8", "#60A5FA", "#FB7185"],
  ["#4338CA", "#818CF8", "#FF8B97"],
  ["#0E7490", "#2DD4BF", "#FF4458"],
];

const backgroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1600" y2="900" gradientUnits="userSpaceOnUse">
      <stop stop-color="#05070F"/>
      <stop offset="0.45" stop-color="#0B1630"/>
      <stop offset="1" stop-color="#08122A"/>
    </linearGradient>
    <radialGradient id="blue" cx="0.18" cy="0.2" r="0.6">
      <stop stop-color="#2189FF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#2189FF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="red" cx="0.86" cy="0.78" r="0.5">
      <stop stop-color="#FF4458" stop-opacity="0.32"/>
      <stop offset="1" stop-color="#FF4458" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <rect width="1600" height="900" fill="url(#blue)"/>
  <rect width="1600" height="900" fill="url(#red)"/>
  <g opacity="0.09" stroke="#D9ECFF">
    ${Array.from({ length: 34 }, (_, n) => `<line x1="${n * 60 - 200}" y1="0" x2="${n * 60 + 400}" y2="900" stroke-width="1"/>`).join("")}
  </g>
  <circle cx="1310" cy="230" r="150" fill="none" stroke="#D9ECFF" stroke-opacity="0.14" stroke-width="2"/>
  <circle cx="1310" cy="230" r="86" fill="#D9ECFF" fill-opacity="0.05"/>
  <path d="M1080 360c0-28 30-45 54-31l150 94c24 15 24 51 0 66l-150 94c-24 14-54-3-54-31V360Z" fill="#F4F7FF" fill-opacity="0.12"/>
</svg>`;

await sharp(Buffer.from(backgroundSvg))
  .jpeg({ quality: 76, mozjpeg: true })
  .resize(1600, 900)
  .toFile(path.join(brandDir, "background.jpg"));

for (let i = 0; i < palettes.length; i += 1) {
  const [a, b, c] = palettes[i];
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="600" y2="900" gradientUnits="userSpaceOnUse">
        <stop stop-color="#080B16"/>
        <stop offset="0.55" stop-color="${a}"/>
        <stop offset="1" stop-color="#05070F"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.2" cy="0.15" r="0.8">
        <stop stop-color="${b}" stop-opacity="0.85"/>
        <stop offset="1" stop-color="${b}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glow2" cx="0.9" cy="0.8" r="0.55">
        <stop stop-color="${c}" stop-opacity="0.6"/>
        <stop offset="1" stop-color="${c}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="600" height="900" fill="url(#bg)"/>
    <rect width="600" height="900" fill="url(#glow)"/>
    <rect width="600" height="900" fill="url(#glow2)"/>
    <g opacity="0.16" stroke="#F4F7FF">
      ${Array.from({ length: 18 }, (_, n) => `<line x1="${n * 40 - 60}" y1="0" x2="${n * 40 + 180}" y2="900" stroke-width="1"/>`).join("")}
    </g>
    <circle cx="470" cy="160" r="68" fill="none" stroke="#F4F7FF" stroke-opacity="0.28" stroke-width="2"/>
    <circle cx="470" cy="160" r="34" fill="#F4F7FF" fill-opacity="0.12"/>
    <path d="M250 330c0-21 23-34 41-23l130 82c18 11 18 37 0 48l-130 82c-18 11-41-2-41-23V330Z" fill="#F4F7FF" fill-opacity="0.94"/>
    <rect x="64" y="672" width="300" height="18" rx="9" fill="#F4F7FF" fill-opacity="0.75"/>
    <rect x="64" y="712" width="210" height="12" rx="6" fill="#F4F7FF" fill-opacity="0.35"/>
    <rect x="64" y="740" width="250" height="12" rx="6" fill="#F4F7FF" fill-opacity="0.22"/>
    <text x="64" y="840" font-family="Arial, sans-serif" font-size="22" letter-spacing="6" fill="#F4F7FF" fill-opacity="0.55">DIRECTSTREAM</text>
  </svg>`;

  await sharp(Buffer.from(svg))
    .jpeg({ quality: 78, mozjpeg: true })
    .resize(600, 900)
    .toFile(path.join(posterDir, `poster-${i + 1}.jpg`));
}

console.log("Generated public/brand/logo.png, logo-1024.png, logo.svg and 6 posters.");
