import { brightStars } from './night-sky-stars.js';
const A=globalThis.Astronomy;
const d2r=Math.PI/180;
export const cities=[
 ['xiamen','Xiamen',24.4798,118.0894],['sanya','Sanya',18.2528,109.5119],['beijing','Beijing',39.9042,116.4074],
 ['shanghai','Shanghai',31.2304,121.4737],['guangzhou','Guangzhou',23.1291,113.2644],['shenzhen','Shenzhen',22.5431,114.0579],
 ['fuzhou','Fuzhou',26.0745,119.2965],['haikou','Haikou',20.0440,110.1999],['hangzhou','Hangzhou',30.2741,120.1551],
 ['nanjing','Nanjing',32.0603,118.7969],['qingdao','Qingdao',36.0671,120.3826],['wuhan','Wuhan',30.5928,114.3055],
 ['changsha','Changsha',28.2282,112.9388],['chengdu','Chengdu',30.5728,104.0668],['chongqing','Chongqing',29.5630,106.5516],
 ['xian',"Xi'an",34.3416,108.9398],['kunming','Kunming',24.8801,102.8329],['lhasa','Lhasa',29.6500,91.1000],
 ['urumqi','Urumqi',43.8256,87.6168],['harbin','Harbin',45.8038,126.5349],['shenyang','Shenyang',41.8057,123.4315],
 ['lanzhou','Lanzhou',36.0611,103.8343],['zhengzhou','Zhengzhou',34.7466,113.6254],['hongkong','Hong Kong',22.3193,114.1694],['taipei','Taipei',25.0330,121.5654]
];
const planets=[
 ['Sun','Sun','#ffd18c',-26.7,'Star','The Sun\'s position is calculated for the selected city and current time. Never look directly at the Sun.'],
 ['Moon','Moon','#ebe9e2',-12.7,'Natural satellite','The Moon can also be visible in daylight; its phase is estimated from the current Sun–Moon geometry.'],
 ['Mercury','Mercury','#d3baa1',0.7,'Rocky planet','It stays close to the Sun and is usually best seen low in twilight.'],
 ['Venus','Venus','#ffecc0',-4.1,'Rocky planet','At times it is the Evening Star at dusk or the Morning Star before dawn.'],
 ['Mars','Mars','#ed9074',0.0,'Rocky planet','It often looks warm orange in a clear night sky; actual brightness changes with date.'],
 ['Jupiter','Jupiter','#ffe6c4',-2.0,'Gas giant','Usually one of the brightest objects in the night sky.'],
 ['Saturn','Saturn','#edce91',0.7,'Gas giant','To the naked eye it looks like a pale golden point; its rings usually require a telescope.'],
 ['Uranus','Uranus','#9cdeea',5.7,'Ice giant','From a city, binoculars or better viewing conditions are usually required.'],
 ['Neptune','Neptune','#91b2ec',7.8,'Ice giant','Usually requires a telescope or binoculars and a star chart.']
];
const starNames=new Map([
 [32349,'Sirius'],[30438,'Canopus'],[69673,'Arcturus'],[71683,'Rigil Kentaurus'],[91262,'Vega'],[24608,'Capella'],
 [24436,'Rigel'],[37279,'Procyon'],[7588,'Achernar'],[27989,'Betelgeuse'],[68702,'Hadar'],[97649,'Altair'],
 [60718,'Acrux'],[21421,'Aldebaran'],[65474,'Spica'],[80763,'Antares'],[37826,'Pollux'],[113368,'Fomalhaut'],
 [102098,'Deneb'],[49669,'Regulus'],[33579,'Adhara'],[62434,'Mimosa'],[36850,'Castor'],
 [25336,'Bellatrix'],[25428,'Elnath'],[26311,'Alnilam'],[26727,'Alnitak'],[25930,'Mintaka'],
 [11767,'Polaris'],[54061,'Dubhe'],[53910,'Merak'],[58001,'Phecda'],[59774,'Megrez'],[62956,'Alioth'],[65378,'Mizar'],[67301,'Alkaid']
]);
const starDescriptions=new Map([
  [11767,'Close to the north celestial pole, Polaris is commonly used to find true north in the Northern Hemisphere. Its altitude changes with latitude.'],
  [32349,'The brightest star in the night sky by apparent magnitude, located in Canis Major.'],
  [91262,'One corner of the Summer Triangle, together with Altair and Deneb.'],
  [97649,'Also known as the Eagle Star, one corner of the Summer Triangle.'],
  [102098,'A bright star in Cygnus and one corner of the Summer Triangle.'],
  [24436,'A blue-white supergiant in Orion, contrasting with the warmer orange Betelgeuse.'],
  [27989,'An orange-red supergiant in Orion, easy to distinguish from blue-white Rigel.'],
  [21421,'An orange bright star in Taurus, near a compact cluster visible to the naked eye.']
]);
const spectrum={O:'#c3d9ff',B:'#cfddff',A:'#edf4ff',F:'#fcfcf4',G:'#fff4d7',K:'#ffdcac',M:'#ffbe98'};
export const SKY_SOURCES=[
 ['Stars: HYG v4.1 bright-star subset · CC BY-SA 4.0','https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/hygdata_v41.csv'],
 ['Sun, Moon, planets and horizontal coordinates: Astronomy Engine','https://github.com/cosinekitty/astronomy'],
 ['Star catalogue licence','https://creativecommons.org/licenses/by-sa/4.0/']
];
export function vec(az,alt){
 const a=d2r*az,h=d2r*alt,c=Math.cos(h);
 return [Math.sin(a)*c,Math.sin(h),Math.cos(a)*c];
}
export function skyAt(date,city){
 if(!A)throw new Error('Astronomy Engine unavailable');
 const observer=new A.Observer(city[2],city[3],0), time=A.MakeTime(date);
 const rot=A.Rotation_EQJ_EQD(time);
 const items=planets.map(([id,name,color,mag,type,about])=>{
   const e=A.Equator(id,time,observer,true,true);
   const h=A.Horizon(time,observer,e.ra,e.dec,'normal');
   const photoAngle=id==='Moon'?A.MoonPhase(time):null;
   return {id,name,color,mag,type,about,body:true,az:h.azimuth,alt:h.altitude,phase:photoAngle,direction:vec(h.azimuth,h.altitude)};
 });
 const sun=items[0];
 const sunEqu=A.Equator('Sun',time,observer,true,true);
 const solarAltitude=A.Horizon(time,observer,sunEqu.ra,sunEqu.dec).altitude;
 for(const [hip,proper,ra,dec,mag,spectral] of brightStars){
   const xyz=vec(ra*15,dec), v=new A.Vector(xyz[2],xyz[0],xyz[1],time);
   const ep=A.EquatorFromVector(A.RotateVector(rot,v));
   const h=A.Horizon(time,observer,ep.ra,ep.dec,'normal');
   items.push({id:'hip'+hip,hip,name:starNames.get(hip)||proper,proper,named:starNames.has(hip),mag,color:spectrum[spectral]||'#eef3ff',type:'Star',about:starDescriptions.get(hip)||'Brightness is represented by apparent magnitude; lower numbers are generally brighter. Coordinates are converted to the selected city\'s current direction.',az:h.azimuth,alt:h.altitude,direction:vec(h.azimuth,h.altitude)});
 }
 return {items,sun,solarAltitude};
}
