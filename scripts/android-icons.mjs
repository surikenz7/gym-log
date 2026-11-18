// Android launcher icons (adaptive + legacy) and splash images for the store app, drawn like
// scripts/icons.mjs (flat white barbell on the Blood red). Usage: node scripts/android-icons.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const RES = 'android/app/src/main/res';
const ACCENT = ['#ed4a50', '#c22026']; // top / bottom of the Blood gradient (same as public/icon-512.png)
const BG = '#090909';

const plate = (x, w, h) => `<rect x="${x}" y="${256 - h / 2}" width="${w}" height="${h}" rx="${Math.min(14, w / 2)}"/>`;
const barbell = (fill) => `<g fill="${fill}">
    <rect x="52" y="242" width="408" height="28" rx="14"/>
    ${plate(84, 40, 164)}${plate(128, 54, 244)}${plate(186, 18, 84)}${plate(308, 18, 84)}${plate(330, 54, 244)}${plate(388, 40, 164)}
  </g>`;
const gradient = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ACCENT[0]}"/><stop offset="1" stop-color="${ACCENT[1]}"/></linearGradient></defs>`;
/** barbell scaled to `scale` of the canvas width, centred */
const scaled = (scale, fill) => `<g transform="translate(256 256) scale(${(scale * 512) / 408}) translate(-256 -256)">${barbell(fill)}</g>`;

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}</svg>`);
const png = (body, size, file) => sharp(svg(body)).resize(size, size).png().toFile(file);

const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, f] of Object.entries(DENS)) {
  const dir = path.join(RES, `mipmap-${d}`);
  fs.mkdirSync(dir, { recursive: true });
  // adaptive layers are 108 dp; the barbell stays inside the 66 dp safe circle
  await png(scaled(0.56, '#ffffff'), 108 * f, path.join(dir, 'ic_launcher_foreground.png'));
  await png(`${gradient}<rect width="512" height="512" fill="url(#bg)"/>`, 108 * f, path.join(dir, 'ic_launcher_background.png'));
  // legacy icons (Android 7 and older launchers)
  await png(`${gradient}<rect width="512" height="512" rx="96" fill="url(#bg)"/>${scaled(0.72, '#ffffff')}`, 48 * f, path.join(dir, 'ic_launcher.png'));
  await png(`${gradient}<circle cx="256" cy="256" r="256" fill="url(#bg)"/>${scaled(0.66, '#ffffff')}`, 48 * f, path.join(dir, 'ic_launcher_round.png'));
}

const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
for (const n of ['ic_launcher', 'ic_launcher_round']) fs.writeFileSync(path.join(RES, 'mipmap-anydpi-v26', `${n}.xml`), adaptive);

// splash images (Android 11 and older; Android 12+ shows the launcher icon on the dark background)
for (const dir of fs.readdirSync(RES).filter((d) => d === 'drawable' || /^drawable-(port|land)-/.test(d))) {
  const file = path.join(RES, dir, 'splash.png');
  if (!fs.existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  const s = Math.round(Math.min(width, height) * 0.28);
  const icon = await sharp(svg(`${gradient}<rect width="512" height="512" rx="112" fill="url(#bg)"/>${scaled(0.72, '#ffffff')}`)).resize(s, s).png().toBuffer();
  await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite([{ input: icon, gravity: 'center' }])
    .png()
    .toFile(file + '.tmp');
  fs.renameSync(file + '.tmp', file);
}
console.log('android icons + splash done');
