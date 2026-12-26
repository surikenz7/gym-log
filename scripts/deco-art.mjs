// Downloads the 3D pictures used by avatar decorations and holiday events, and converts them to
// small WebP files in public/decos/ (they ship with the app, so they work offline).
//
//   node scripts/deco-art.mjs
//
// Source: Microsoft Fluent Emoji (https://github.com/microsoft/fluentui-emoji), MIT licence.
// Pinned to one commit so re-running gives the same files. Add a line to ART and re-run for new art.
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import sharp from 'sharp';

const COMMIT = '1ffb34c752ecf5d402f04cfb4b392c77f57c54bc';
const OUT = new URL('../public/decos/', import.meta.url);
const SIZE = 160;

/** file name in public/decos → folder in the Fluent Emoji repo (skin-tone emoji use their Default folder) */
const ART = {
  nut: 'Nut and bolt',
  label: 'Label',
  sparkles: 'Sparkles',
  heart: 'Red heart',
  hearts2: 'Two hearts',
  bubbles: 'Bubbles',
  ruler_tri: 'Triangular ruler',
  memo: 'Memo',
  sun: 'Sun',
  ruler: 'Straight ruler',
  rainbow: 'Rainbow',
  cloud: 'Cloud',
  busts: 'Busts in silhouette',
  handshake: 'Handshake',
  airplane: 'Airplane',
  sweat: 'Sweat droplets',
  star: 'Star',
  star_glow: 'Glowing star',
  cap: 'Billed cap',
  headphone: 'Headphone',
  herb: 'Herb',
  lifter: 'Person lifting weights/Default',
  biceps: 'Flexed biceps/Default',
  crown: 'Crown',
  bolt: 'High voltage',
  helmet: 'Military helmet',
  swords: 'Crossed swords',
  fire: 'Fire',
  hundred: 'Hundred points',
  gem: 'Gem stone',
  ring: 'Ring',
  coin: 'Coin',
  medal1: '1st place medal',
  calendar: 'Spiral calendar',
  temple: 'Classical building',
  comet: 'Comet',
  wing: 'Wing',
  scroll: 'Scroll',
  medal: 'Sports medal',
  trophy: 'Trophy',
  snowflake: 'Snowflake',
  mecharm: 'Mechanical arm',
  devil: 'Smiling face with horns',
  santa: 'Santa claus/Default',
  xmas_tree: 'Christmas tree',
  popper: 'Party popper',
  confetti: 'Confetti ball',
  pumpkin: 'Jack-o-lantern',
  bat: 'Bat',
  moon: 'Crescent moon',
  alien: 'Alien monster',
  chains: 'Chains',
  clover: 'Four leaf clover',
  rose: 'Rose',
  money: 'Money bag',
  crystal: 'Crystal ball',
  dizzy: 'Dizzy',
  shooting_star: 'Shooting star',
  mirror_ball: 'Mirror ball',
  // holiday events
  snowman: 'Snowman',
  gift: 'Wrapped gift',
  bell: 'Bell',
  heart_arrow: 'Heart with arrow',
  heart_sparkle: 'Sparkling heart',
  love_letter: 'Love letter',
  rabbit: 'Rabbit face',
  egg: 'Egg',
  chick: 'Hatching chick',
  tulip: 'Tulip',
  sun_face: 'Sun with face',
  palm: 'Palm tree',
  watermelon: 'Watermelon',
  wave: 'Water wave',
  ghost: 'Ghost',
  web: 'Spider web',
  candy: 'Candy',
  fireworks: 'Fireworks',
  champagne: 'Bottle with popping cork',
  cheers: 'Clinking glasses',
  // tip jar
  coffee: 'Hot beverage',
  shake: 'Cup with straw',
  heart_grow: 'Growing heart',
  heart_ribbon: 'Heart with ribbon',
};

const fileOf = (folder) => {
  const [name, tone] = folder.split('/');
  const slug = name.toLowerCase().replace(/ /g, '_');
  return tone ? `${folder}/3D/${slug}_3d_${tone.toLowerCase()}.png` : `${folder}/3D/${slug}_3d.png`;
};

await mkdir(OUT, { recursive: true });
let made = 0;
for (const [id, folder] of Object.entries(ART)) {
  const out = new URL(`${id}.webp`, OUT);
  if (existsSync(out) && !process.argv.includes('--force')) continue;
  const url = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/${COMMIT}/assets/${fileOf(folder).split('/').map(encodeURIComponent).join('/')}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${id}: ${res.status} ${url}`);
  const png = Buffer.from(await res.arrayBuffer());
  // the files must really be PNGs before they go into the app
  if (png.subarray(1, 4).toString() !== 'PNG') throw new Error(`${id}: not a PNG`);
  const webp = await sharp(png).resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer();
  await writeFile(out, webp);
  made++;
  console.log(`${id}.webp  ${(webp.length / 1024).toFixed(1)} KB`);
}
console.log(`${made} new, ${Object.keys(ART).length} total in public/decos/`);
