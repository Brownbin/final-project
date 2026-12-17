import { brightStars } from './night-sky-stars.js';
const A=globalThis.Astronomy;
const d2r=Math.PI/180;
export const cities=[
 ['xiamen','厦门',24.4798,118.0894],['sanya','三亚',18.2528,109.5119],['beijing','北京',39.9042,116.4074],
 ['shanghai','上海',31.2304,121.4737],['guangzhou','广州',23.1291,113.2644],['shenzhen','深圳',22.5431,114.0579],
 ['fuzhou','福州',26.0745,119.2965],['haikou','海口',20.0440,110.1999],['hangzhou','杭州',30.2741,120.1551],
 ['nanjing','南京',32.0603,118.7969],['qingdao','青岛',36.0671,120.3826],['wuhan','武汉',30.5928,114.3055],
 ['changsha','长沙',28.2282,112.9388],['chengdu','成都',30.5728,104.0668],['chongqing','重庆',29.5630,106.5516],
 ['xian','西安',34.3416,108.9398],['kunming','昆明',24.8801,102.8329],['lhasa','拉萨',29.6500,91.1000],
 ['urumqi','乌鲁木齐',43.8256,87.6168],['harbin','哈尔滨',45.8038,126.5349],['shenyang','沈阳',41.8057,123.4315],
 ['lanzhou','兰州',36.0611,103.8343],['zhengzhou','郑州',34.7466,113.6254],['hongkong','香港',22.3193,114.1694],['taipei','台北',25.0330,121.5654]
];
const planets=[
 ['Sun','太阳','#ffd18c',-26.7,'恒星','太阳的位置由所选城市与当前时刻计算。观测时不要直视太阳。'],
 ['Moon','月球','#ebe9e2',-12.7,'天然卫星','月球白天也可能可见；月相依据当前日月相对位置估算。'],
 ['Mercury','水星','#d3baa1',0.7,'岩质行星','常靠近太阳，通常要在低空和暮光中寻找。'],
 ['Venus','金星','#ffecc0',-4.1,'岩质行星','有时是傍晚的长庚星，有时是清晨的启明星。'],
 ['Mars','火星','#ed9074',0.0,'岩质行星','在晴朗夜空中常显暖橙色，实际亮度随日期变化。'],
 ['Jupiter','木星','#ffe6c4',-2.0,'气态巨行星','通常是夜空很亮的天体之一。'],
 ['Saturn','土星','#edce91',0.7,'气态巨行星','裸眼看起来像一点浅金色星光；看清星环通常需要望远镜。'],
 ['Uranus','天王星','#9cdeea',5.7,'冰巨行星','在城市通常需要双筒望远镜或更好的观测条件。'],
 ['Neptune','海王星','#91b2ec',7.8,'冰巨行星','实际观测通常需要望远镜或双筒镜配合星图。']
];
const starNames=new Map([
 [32349,'天狼星'],[30438,'老人星'],[69673,'大角星'],[71683,'南门二'],[91262,'织女星'],[24608,'五车二'],
 [24436,'参宿七'],[37279,'南河三'],[7588,'水委一'],[27989,'参宿四'],[68702,'马腹一'],[97649,'河鼓二（牛郎星）'],
 [60718,'十字架二'],[21421,'毕宿五'],[65474,'角宿一'],[80763,'心宿二'],[37826,'北河三'],[113368,'北落师门'],
 [102098,'天津四'],[49669,'轩辕十四'],[33579,'弧矢七'],[62434,'十字架三'],[36850,'北河二'],
 [25336,'参宿五'],[25428,'五车五'],[26311,'参宿二'],[26727,'参宿一'],[25930,'参宿三'],
 [11767,'北极星'],[54061,'天枢'],[53910,'天璇'],[58001,'天玑'],[59774,'天权'],[62956,'玉衡'],[65378,'开阳'],[67301,'摇光']
]);
const starDescriptions=new Map([
  [11767,'靠近北天极，在北半球常用来辨认正北。不同纬度看它的仰角不同。'],
  [32349,'夜空中视星等最亮的恒星，位于大犬座。'],
  [91262,'夏季大三角的一角；另外两个顶点是牛郎星和天津四。'],
  [97649,'又叫牛郎星，是夏季大三角的一角。'],
  [102098,'天鹅座的一颗亮星，也是夏季大三角的一角。'],
  [24436,'猎户座的蓝白色亮星，和偏橙红的参宿四形成对比。'],
  [27989,'猎户座的橙红色亮星。色调容易和蓝白色的参宿七区分。'],
  [21421,'金牛座中的橙色亮星，近处有肉眼可辨的一片星群。']
]);
const spectrum={O:'#c3d9ff',B:'#cfddff',A:'#edf4ff',F:'#fcfcf4',G:'#fff4d7',K:'#ffdcac',M:'#ffbe98'};
export const SKY_SOURCES=[
 ['恒星：HYG v4.1 子集 · CC BY-SA 4.0','https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/hygdata_v41.csv'],
 ['太阳、月球、行星与地平坐标：Astronomy Engine','https://github.com/cosinekitty/astronomy'],
 ['星表子集许可','https://creativecommons.org/licenses/by-sa/4.0/']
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
   items.push({id:'hip'+hip,hip,name:starNames.get(hip)||proper,proper,named:starNames.has(hip),mag,color:spectrum[spectral]||'#eef3ff',type:'恒星',about:starDescriptions.get(hip)||'亮度由星表视星等表示，数字越小通常越亮。地图坐标已换算到所选城市的当前方向。',az:h.azimuth,alt:h.altitude,direction:vec(h.azimuth,h.altitude)});
 }
 return {items,sun,solarAltitude};
}
