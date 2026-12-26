// Makes the Android launcher icons and splash screens from public/icon.svg, so the
// app shows its own book-and-question-mark icon instead of Capacitor's.
// Run after `npx cap add android` or when the icon changes: node scripts/android-icons.mjs
import sharp from 'sharp';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const RES = 'android/app/src/main/res';
const BG = '#1f3a5f';
const svg = readFileSync('public/icon.svg', 'utf8');
// The artwork without its rounded square, for the adaptive icon's foreground layer.
const art = svg.replace(/<rect[^>]*\/>/, '');

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const png = (s, size) => sharp(Buffer.from(s), { density: 384 }).resize(size, size).png().toBuffer();

for (const [d, k] of Object.entries(DENSITIES)) {
  const dir = join(RES, `mipmap-${d}`);
  const legacy = Math.round(48 * k);
  writeFileSync(join(dir, 'ic_launcher.png'), await png(svg, legacy));
  // Round icon: the full icon cut to a circle.
  const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}" fill="#fff"/></svg>`);
  const round = await sharp(Buffer.from(svg.replace('rx="96"', 'rx="0"')), { density: 384 }).resize(legacy, legacy)
    .composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer();
  writeFileSync(join(dir, 'ic_launcher_round.png'), round);
  // Adaptive foreground: 108 dp canvas, artwork inside the central 66 dp safe zone.
  const fg = Math.round(108 * k);
  const inner = Math.round(fg * 0.62);
  const artPng = await png(art, inner);
  const fgPng = await sharp({ create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: artPng, gravity: 'center' }]).png().toBuffer();
  writeFileSync(join(dir, 'ic_launcher_foreground.png'), fgPng);
}

writeFileSync(join(RES, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);

// Splash screens: the icon in the middle of the app's blue, same sizes as Capacitor's.
const dirs = readdirSync(RES).filter((d) => d.startsWith('drawable'));
for (const d of dirs) {
  const file = join(RES, d, 'splash.png');
  if (!existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  const size = Math.round(Math.min(width, height) * 0.35);
  const icon = await png(svg, size);
  const out = await sharp({ create: { width, height, channels: 4, background: BG } }).composite([{ input: icon, gravity: 'center' }]).png().toBuffer();
  writeFileSync(file, out);
}
console.log('Android icons and splash screens made.');
