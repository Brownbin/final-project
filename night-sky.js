import { skyAt,cities,SKY_SOURCES } from './night-sky-model.js';
import { makeNightView,bearing } from './night-sky-view.js';

const root=document.querySelector('#night-sky-page');
const view=root.querySelector('.ns-view');
const panel=root.querySelector('.ns-panel');
const panelToggle=root.querySelector('.ns-panel-toggle');
const simButton=root.querySelector('.ns-overlay-toggle');
const status=root.querySelector('.ns-status');
const clock=root.querySelector('time');
const cityMenu=root.querySelector('select');
const compass=root.querySelector('.ns-compass');
const hint=root.querySelector('.ns-heading');
const clockFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const get=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
let sky=null,modelView=null,clockTimer=0,updatedAt=-Infinity,city=cities[0],sim=false,focusID=null,signature='';
for(const x of cities){const opt=get('option',x[1]);opt.value=x[0];cityMenu.append(opt);}
try{const last=localStorage.getItem('stellafolk-night-city');city=cities.find(x=>x[0]===last)||city;}catch{}
cityMenu.value=city[0];

function showPanel(open){
 panel.classList.toggle('is-open',open);
 panelToggle.setAttribute('aria-expanded',String(open));
 panelToggle.textContent=open?'收起天体':'地平线上';
}

function shortlist(){
 if(!sky)return [];
 return sky.items.filter(x=>x.alt>=0&&(x.body||x.named||x.mag<1.15))
   .sort((a,b)=>Number(b.body)-Number(a.body)||(a.mag+Math.max(0,12-a.alt)*.05)-(b.mag+Math.max(0,12-b.alt)*.05))
   .slice(0,10);
}

function posLabel(item){return bearing(item.az)+' · '+Math.round(item.alt)+'°';}

function updateFacts(item){
 const read=(key,v)=>{const dd=panel.querySelector('[data-field='+key+']');if(dd)dd.textContent=v;};
 read('az',bearing(item.az)+' '+item.az.toFixed(1)+'°');
 read('alt',item.alt.toFixed(1)+'°'+(item.alt<0?'（地平线下）':''));
 if(item.phase!==null&&item.phase!==undefined)read('phase',Math.round(50*(1-Math.cos(item.phase*Math.PI/180)))+'%');
}

function renderPanel(force=false){
 if(!sky)return;
 const item=sky.items.find(x=>x.id===focusID);
 if(item&&signature==='focus:'+item.id&&!force){updateFacts(item);return;}
 const list=shortlist();
 const mark=item?'focus:'+item.id:'list:'+list.map(x=>x.id).join(',');
 if(!force&&signature===mark){
   if(!item)for(const x of list){const node=panel.querySelector('[data-target="'+x.id+'"] small');if(node)node.textContent=posLabel(x);}
   return;
 }
 signature=mark;
 panel.replaceChildren();
 if(!item){
   panel.append(get('p','LIVE · 地平线以上','ns-tag'),get('h2','此刻可定位'),get('p','这里列的是方位。是否真能看见，要看天光、云量与光污染。','ns-small'));
   if(!list.length){panel.append(get('p','没有已收录的明亮天体在地平线以上。','ns-small'));return;}
   const buttons=get('div','','ns-shortlist');
   for(const x of list){
      const b=get('button');b.type='button';b.dataset.target=x.id;b.append(get('span',x.name),get('small',posLabel(x)));
      b.addEventListener('click',()=>pick(x.id));buttons.append(b);
   }
   panel.append(buttons);
   return;
 }
 panel.append(get('p',item.type,'ns-tag'),get('h2',item.name));
 if(item.proper&&item.proper!==item.name)panel.append(get('p',item.proper,'ns-small'));
 panel.append(get('p',item.about,'ns-small'));
 const dl=get('dl');
 const types=[['az','方位角（从北顺时针）'],['alt','仰角']];
 if(item.id==='Moon')types.push(['phase','照亮比例（约）']);
 if(!item.body)types.push(['mag','视星等']);
 for(const [key,label] of types){
   const d=get('div');const dd=get('dd',key==='mag'?item.mag.toFixed(2):'');dd.dataset.field=key;d.append(get('dt',label),dd);dl.append(d);
 }
 panel.append(dl);updateFacts(item);
 const back=get('button','← 返回天体清单','ns-back');back.type='button';back.addEventListener('click',()=>{focusID=null;renderPanel(true);draw();panel.querySelector('[data-target]')?.focus({preventScroll:true});});panel.append(back);
}

function draw(){
 if(!sky)return;
 modelView?.render(sky.items,sky.solarAltitude,sim,focusID);
}

function pick(id){
 if(!sky)return;
 const item=sky.items.find(x=>x.id===id);
 if(!item)return;
 if(item.alt>=0){
   if(sky.solarAltitude>=-6&&id!=='Sun'&&id!=='Moon'){sim=true;simButton.setAttribute('aria-pressed','true');simButton.textContent='关闭模拟星位';}
   modelView?.focus(item);
 }
 focusID=id;showPanel(true);renderPanel(true);draw();
}

function refresh(force=false){
 const now=new Date();clock.dateTime=now.toISOString();clock.textContent=clockFormat.format(now)+' · 北京时间';
 if(!force&&now.getTime()-updatedAt<10000)return;
 updatedAt=now.getTime();
 try{sky=skyAt(now,city);}catch(error){console.warn('Night Sky:',error);status.textContent='当前位置计算不可用，请刷新页面重试。';return;}
 const h=sky.solarAltitude;
 root.dataset.solarAltitude=h.toFixed(3);
 root.dataset.catalogued=String(sky.items.length-9);
 const light=h>=0?'太阳在地平线以上，恒星通常看不见。':h>=-6?'暮光仍很亮，多数恒星还看不见。':h>=-18?'处于晨昏暮光，亮星通常先出现。':'太阳已落到观测地平线以下。';
 status.textContent=city[1]+' · '+light+(sim?' 已叠加天体示意位置。':'');
 draw();renderPanel(force);
}

function onPose(a,h){
 view.dataset.azimuth=a.toFixed(1);view.dataset.altitude=h.toFixed(1);
 hint.textContent=bearing(a)+' '+Math.round(a)%360+'° / 仰角 '+Math.round(h)+'°';
 compass.querySelectorAll('[data-az]').forEach(c=>c.setAttribute('aria-pressed',String(Math.abs((((a-Number(c.dataset.az))+180)%360+360)%360-180)<23)));
}

const sources=root.querySelector('.ns-sources-links');
for(const [label,href] of SKY_SOURCES){
 const link=get('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';sources.append(link);
}
cityMenu.addEventListener('change',()=>{
 city=cities.find(x=>x[0]===cityMenu.value)||cities[0];
 try{localStorage.setItem('stellafolk-night-city',city[0]);}catch{}
 focusID=null;refresh(true);
});
simButton.addEventListener('click',()=>{
 sim=!sim;simButton.setAttribute('aria-pressed',String(sim));simButton.textContent=sim?'关闭模拟星位':'叠加模拟星位';
 if(!sim&&sky?.solarAltitude>=-6&&focusID!=='Sun'&&focusID!=='Moon')focusID=null;
 refresh(true);
});
panelToggle.addEventListener('click',()=>showPanel(!panel.classList.contains('is-open')));
compass.querySelectorAll('[data-az]').forEach(b=>b.addEventListener('click',()=>modelView?.aim(Number(b.dataset.az),25)));
root.querySelector('[data-view=plus]').addEventListener('click',()=>modelView?.zoom(.8));
root.querySelector('[data-view=minus]').addEventListener('click',()=>modelView?.zoom(1.25));
root.querySelector('[data-view=home]').addEventListener('click',()=>{focusID=null;modelView?.reset();renderPanel(true);draw();});
function route(){
 const active=location.hash.toLowerCase()==='#night-sky';
 root.hidden=!active;document.body.classList.toggle('sf-night-sky-route',active);
 if(active){
  if(!modelView){
   try{modelView=makeNightView(view,pick,onPose);}catch(error){console.warn('Night Sky canvas unavailable:',error);}
  }
  refresh(true);modelView?.resume();
  if(!clockTimer)clockTimer=setInterval(refresh,1000);
 }else{
  if(clockTimer){clearInterval(clockTimer);clockTimer=0;}
  modelView?.pause();
 }
}
window.addEventListener('hashchange',route);
route();
