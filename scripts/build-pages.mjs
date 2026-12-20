import { mkdir, copyFile, rm, readFile, readdir, access, lstat, realpath } from 'node:fs/promises';
import { stageFlightAssets } from './stage-flight-assets.mjs';
import { dirname, resolve, join } from 'node:path';
const root = await realpath(resolve(import.meta.dirname, '..'));
const args = process.argv.slice(2);
if (args.length > 1 || args.some(arg => arg !== '--worker')) throw Error('Usage: node scripts/build-pages.mjs [--worker]');
const worker = args.includes('--worker');
const out = join(root, worker ? 'dist-worker' : 'dist');
try {
  const target = await lstat(out);
  if (!target.isDirectory() || target.isSymbolicLink() || await realpath(out) !== out) throw Error('Refusing to replace a non-canonical output directory');
  await rm(out, {recursive:true});
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await mkdir(out, { recursive:true });
for (const file of ['index.html','welcome.html','auth.html','admin.html','styles.css','theme.css','home-layout.css','lobby-cosmos.css','cosmos-header.css','daily-briefing.css','sky-calendar.css','community-pages.css','compete-pages.css','lobby-pages.css','friends-pages.css','companion-avatars.css','community.css','pk.css','match.css','friends.css','navigation.css','icons.css','admin.css','admin.js','app.js','pk.js','match.js','friends.js','daily-briefing.js','daily-challenge-core.js','sky-calendar.js','star-map.js','star-map-data.js','star-map-scene.js','star-map.css','night-sky.css','night-sky.js','night-sky-model.js','night-sky-stars.js','night-sky-view.js','lobby-companion.js','flight-hero-fx.js','navigation.js','icons.js','beijing-time.js','pk-core.js','aim.js','aim-core.js','core.js','community.js','community-transport.js','community-config.js','firebase-config.js','firebase-adapter.js']) {
  await copyFile(join(root,file),join(out,file));
}
const assets = [
  ...Array.from({length:6}, (_, i) => `game-planets/avatar-${i + 1}.png`),
  'arcade-icon.svg', 'player-avatar.svg', 'visitor-avatar.svg',
  'daily/micah-jones.jpg', 'daily/hubble-sn2023ono.jpg', 'daily/apod-lbn-777.jpg',
  'daily/aqua-punjab-fires.jpg', 'daily/jsc-interns-2026.jpg',
  'vendor/astronomy.browser.min.js',
  'fonts/Nunito-Variable.ttf', 'fonts/OFL-Nunito.txt',
  'fonts/ZCOOLKuaiLe-Regular.ttf', 'fonts/OFL-ZCOOL-KuaiLe.txt',
  'landing/nasa-main.css', 'landing/nasa-block.css', 'landing/nasa-mag.css',
  'landing/PublicSans-Regular.woff2', 'landing/PublicSans-Bold.woff2',
  'landing/icons/spark.svg', 'landing/icons/twinkle.svg', 'landing/icons/note-star.svg',
  'landing/jazz.mp3',
  'landing/saturn-cinematic.js', 'landing/saturn-cinematic.css', 'landing/saturn-still.jpg',
  'landing/planet-companion.js',
  ...['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'].map(key => `companion-avatars/${key}.png`),
];
for (const asset of assets) {
  const target = join(out, 'assets', asset);
  await mkdir(dirname(target), { recursive:true });
  await copyFile(join(root, 'assets', asset), target);
}
const vendorDir = join(out, 'planet-gallery', 'vendor');
await mkdir(vendorDir, { recursive:true });
for (const module of ['three.module.min.js', 'three.core.min.js', 'BufferGeometryUtils.js', 'GLTFLoader.js', 'LICENSE']) {
  await copyFile(join(root,'planet-gallery','vendor',module),join(vendorDir,module));
}
const modelDir = join(out, 'planet-gallery', 'models');
await mkdir(modelDir, { recursive:true });
for (const planet of ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) {
  for (const ext of ['glb', 'png']) {
    await copyFile(join(root, 'planet-gallery', 'models', `${planet}.${ext}`), join(modelDir, `${planet}.${ext}`));
  }
}
const voiceDir = join(out, 'assets', 'landing', 'voices');
await mkdir(voiceDir, { recursive:true });
for (const planet of ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) {
  for (let line = 1; line <= 3; line += 1) {
    await copyFile(join(root, 'assets', 'landing', 'voices', `${planet}-${line}.mp3`), join(voiceDir, `${planet}-${line}.mp3`));
  }
}
const count=await stageFlightAssets(root,out);
if(!worker)await copyFile(join(root,'cloudflare','_routes.json'),join(out,'_routes.json'));
console.log('Built '+(worker?'Workers':'Pages')+' site in '+out+'; '+count+' allowlisted flight assets.');

// A missing module is otherwise served as HTML by Pages and prevents all games from loading.
for (const file of (await readdir(out)).filter(name => name.endsWith('.js'))) {
  const source = await readFile(join(out,file),'utf8');
  const imports = source.matchAll(/(?:from\s*|import\(\s*)[\"'](\.\/[^\"']+)[\"']/g);
  for (const [,specifier] of imports) {
    const target = specifier.split('?')[0];
    try { await access(join(out,target)); }
    catch { throw Error(`Missing module ${target} imported by ${file}`); }
  }
}
