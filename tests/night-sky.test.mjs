import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx=vm.createContext({Date});
vm.runInContext(fs.readFileSync(new URL('../assets/vendor/astronomy.browser.min.js',import.meta.url),'utf8'),ctx);
globalThis.Astronomy=ctx.Astronomy;
const {cities,skyAt,vec}=await import('../night-sky-model.js');
const instant=new Date('2026-12-17T08:28:00Z');
const city=id=>cities.find(x=>x[0]===id);
test('sky model uses observed location and maps Polaris near each observer latitude',()=>{
 const sam= ['xiamen','sanya','beijing'].map(id=>({site:city(id),sky:skyAt(instant,city(id))}));
 assert.equal(sam[0].sky.items.length,297);
 for(const {site,sky} of sam){
   const polaris=sky.items.find(x=>x.id==='hip11767');
   assert.ok(polaris && Math.abs(polaris.alt-site[2])<1);
   assert.ok(Math.min(polaris.az,360-polaris.az)<1.5);
   const sirius=sky.items.find(x=>x.id==='hip32349');
   assert.ok(sirius && sirius.mag<0);
 }
 assert.ok(Math.abs(sam[0].sky.solarAltitude-10.043)<.04);
 assert.ok(sam[1].sky.solarAltitude-sam[2].sky.solarAltitude>15);
});
test('sky uses current instant, including day-to-night transition and real lunar angle',()=>{
 const xm=city('xiamen'),a=skyAt(instant,xm),b=skyAt(new Date('2026-12-17T14:28:00Z'),xm);
 assert.ok(a.solarAltitude>0&&b.solarAltitude< -18);
 const moon=a.items.find(x=>x.id==='Moon');
 assert.ok(moon.phase>90&&moon.phase<95);
});
test('horizontal sky basis uses azimuth north/east and altitude zenith',()=>{
 const check=(value,expected)=>value.forEach((x,i)=>assert.ok(Math.abs(x-expected[i])<1e-10));
 check(vec(0,0),[0,0,1]);check(vec(90,0),[1,0,0]);check(vec(30,90),[0,1,0]);
});
