// Planet diameters and orbital periods: NASA NSSDC metric planetary fact sheet.
// Scene radii, positions and render colors are intentionally illustrative.
export const SOURCE='https://nssdc.gsfc.nasa.gov/planetary/factsheet/';
export const bodies=[
 { id:'sun', zh:'太阳', en:'Sun', type:'中心恒星', diameter:1392000, period:null, au:null, radius:4.3, orbit:0, angle:0, tint:'#ffc05d', tilt:7, copy:'太阳系中心的恒星，太阳光为八大行星照亮了不同的一面。', feature:'找一找日面上粒状的明暗纹理和球体外沿的光晕。' },
 { id:'mercury', zh:'水星', en:'Mercury', type:'01 / 岩质行星', diameter:4879, period:88, au:.39, radius:.72, orbit:7.5, angle:2.3, tint:'#b2a391', tilt:0, copy:'最靠近太阳，也是八大行星中最小的一颗。它的表面遍布撞击坑。', feature:'仔细看表面大小不一的圆形坑，和阴影中的崎岖边缘。' },
 { id:'venus', zh:'金星', en:'Venus', type:'02 / 岩质行星', diameter:12104, period:224.7, au:.72, radius:1.12, orbit:11.5, angle:-.55, tint:'#dfb875', tilt:177, copy:'厚厚的云层遮住了岩石表面。金星虽不是离太阳最近的，却是平均表面温度最高的行星。', feature:'靠近后看到的浅金色流纹是云层，并不是岩石地表。' },
 { id:'earth', zh:'地球', en:'Earth', type:'03 / 岩质行星', diameter:12756, period:365.2, au:1, radius:1.25, orbit:16.5, angle:1.03, tint:'#5c9ff3', tilt:23, copy:'我们的家园，也是目前所知唯一孕育生命的行星。海洋覆盖了地表的大部分。', feature:'留意蓝色海洋、云层和迎光边缘薄薄的一道蓝色大气。' },
 { id:'mars', zh:'火星', en:'Mars', type:'04 / 岩质行星', diameter:6792, period:687, au:1.52, radius:.95, orbit:21.7, angle:-2.4, tint:'#dd744a', tilt:25, copy:'铁氧化物让火星表面呈现红棕色。它还有巨大的火山、峡谷和极冠。', feature:'看红棕色地表和两极的浅色区域。' },
 { id:'jupiter', zh:'木星', en:'Jupiter', type:'05 / 气态巨行星', diameter:142984, period:4331, au:5.2, radius:3.25, orbit:29, angle:.4, tint:'#d6a47d', tilt:3, copy:'太阳系最大的行星。我们看到的一条条横向纹理，是不同纬度云带。', feature:'转一转，寻找嵌在云带里的椭圆形大红斑，那是一场持续很久的风暴。' },
 { id:'saturn', zh:'土星', en:'Saturn', type:'06 / 气态巨行星', diameter:120536, period:10747, au:9.57, radius:2.72, orbit:38, angle:2.05, tint:'#dec594', tilt:27, copy:'土星是一颗气态巨行星。环带由大量冰块和夹杂的岩石颗粒组成，不是一整片固体。', feature:'绕到星环侧面，再抬高视角，观察环带怎么由细线变成有明暗分层的宽带。' },
 { id:'uranus', zh:'天王星', en:'Uranus', type:'07 / 冰巨行星', diameter:51118, period:30589, au:19.16, radius:1.82, orbit:47, angle:-1.17, tint:'#7dd7df', tilt:98, copy:'天王星的自转轴接近躺在轨道平面上。大气里的甲烷参与形成它浅淡的蓝绿色。', feature:'从不同角度看倾斜的转轴和淡淡的云带。' },
 { id:'neptune', zh:'海王星', en:'Neptune', type:'08 / 冰巨行星', diameter:49528, period:59800, au:30.18, radius:1.71, orbit:57, angle:2.85, tint:'#5e91db', tilt:28, copy:'八大行星中离太阳最远的一颗，深处寒冷的外太阳系。它的大气中有非常强的风。', feature:'细看蓝色大气中的浅色云纹；画面的蓝色为增强辨认度的示意。' },
];
