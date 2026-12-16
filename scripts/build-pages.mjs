import { mkdir, copyFile, rm, readFile, readdir, access } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const out = join(root, 'dist');
await rm(out, { recursive:true, force:true });
await mkdir(out, { recursive:true });
for (const file of ['index.html','welcome.html','auth.html','admin.html','styles.css','theme.css','home-layout.css','lobby-cosmos.css','cosmos-header.css','daily-briefing.css','sky-calendar.css','community-pages.css','compete-pages.css','community.css','pk.css','match.css','friends.css','navigation.css','icons.css','admin.css','admin.js','app.js','pk.js','match.js','friends.js','daily-briefing.js','sky-calendar.js','navigation.js','icons.js','beijing-time.js','pk-core.js','aim.js','aim-core.js','core.js','community.js','community-transport.js','community-config.js','firebase-config.js','firebase-adapter.js']) {
  await copyFile(join(root,file),join(out,file));
}
const assets = [
  'portrait-1.jpg', 'portrait-2.jpg', 'portrait-3.jpg', 'portrait-4.jpg', 'portrait-5.jpg',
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
console.log(`Built static Pages site in ${out}`);

await copyFile(join(root,'cloudflare','_routes.json'),join(out,'_routes.json'));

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
