import { access,mkdir,copyFile,readFile,writeFile,lstat,realpath } from 'node:fs/promises';
import { join,dirname,resolve } from 'node:path';
const files=['duel.css','duel-client.mjs','duel-core.mjs','duel-net.mjs','duel-reconcile.mjs','flight.css','flight-core.mjs','flight-math.mjs','flight-ranking.css','flight-ranking.mjs','flight-scene.mjs','flight-visual.mjs','mission.mjs','mission-audio.mjs','mission-victory.css','mission-victory.mjs','rock-shape.mjs','visual-assets.mjs','vendor/three.module.min.js','vendor/three.core.min.js','vendor/LICENSE'];
const flightManifest=[['duel-lobby.html','index.html'],['index.html','solo.html'],['not-found.html','404.html'],...files.map(file=>[file,file])];
export async function stageFlightAssets(root,out){
 const flightRoot=join(root,'ring-transit'),flightOut=join(out,'ring-transit');
 for(const [src,name] of flightManifest){
  const from=join(flightRoot,src),target=join(flightOut,name);
  if(await realpath(from)!==from||!(await lstat(from)).isFile())throw Error('Invalid public flight asset '+src);
  await mkdir(dirname(target),{recursive:true});
  if(src==='duel-lobby.html'){
   const page=await readFile(from,'utf8');
   const solo='href="./index.html"', back='href="./duel-lobby.html"';
   if(page.split(solo).length!==2||page.split(back).length!==2)throw Error('Unexpected flight launcher routes');
   await writeFile(target,page.replace(solo,'href="./solo"').replace(back,'href="./"'));
  } else await copyFile(from,target);
 }
 for(const [,name] of flightManifest){
  if(!name.endsWith('.mjs')&&!name.endsWith('.html'))continue;
  const file=join(flightOut,name), source=await readFile(file,'utf8');
  for(const [,ref] of source.matchAll(/(?:from\s*|import\(\s*|src=)["'](\.\/[^"']+\.mjs(?:\?[^"']*)?)["']/g)){
   await access(resolve(dirname(file),ref.split('?')[0]));
  }
 }
 return flightManifest.length;
}
