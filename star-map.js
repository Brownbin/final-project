import { bodies, SOURCE } from './star-map-data.js';
import { createSolarScene } from './star-map-scene.js?v=4';

const card=document.querySelector('#star-map-page');
const view=card.querySelector('.sm-view');
const hotspotLayer=card.querySelector('.sm-labels');
const nav=card.querySelector('.sm-nav');
const info=card.querySelector('.sm-details');
const status=card.querySelector('.sm-status');
let selected=-1, solar=null, attempted=false;
const labels=[], buttons=[];
const fmt=(n,d=0)=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:d}).format(n);
const text=(tag,str,cls)=>{const n=document.createElement(tag);n.textContent=str;if(cls)n.className=cls;return n;};
const btn=(label,cls,handler)=>{const n=text('button',label,cls);n.type='button';n.addEventListener('click',handler);return n;};

for(const [i,p] of bodies.entries()){
  const b=btn(p.zh,'sm-planet-label',()=>choose(i,true));b.tabIndex=-1;b.setAttribute('aria-hidden','true');b.dataset.planet=p.id;
  labels.push(b);hotspotLayer.append(b);
  const n=btn(p.zh,'',()=>choose(i));n.title=p.en;n.dataset.planet=p.id;
  const dot=text('span','','sm-dot');dot.style.setProperty('--sm-color',p.tint);dot.setAttribute('aria-hidden','true');n.prepend(dot);
  buttons.push(n);nav.append(n);
}

function renderInfo(){
  const p=bodies[selected];
  card.classList.toggle('sm-inspecting',selected>=0);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
  status.textContent=p?'正在观察 · '+p.zh:'太阳系总览';
  info.replaceChildren();
  info.append(text('p',p?p.type:'观测站 / 01','sm-label'),text('h2',p?p.zh:'太阳系总览'),text('p',p?p.en:'SOLAR SYSTEM','sm-en'));
  if(!p){
    info.append(text('p','从太阳出发，沿轨道认识八大行星。点击画面上的行星，或从下方名单中选择任意一颗。','sm-intro'));
    info.append(text('p','往内看，是岩质世界；越过小行星带，则是巨行星和更遥远的冰巨行星。','sm-highlight'));
    return;
  }
  info.append(text('p',p.copy,'sm-intro'));
  const dl=text('dl','','sm-facts');
  const year=p.period===null?'不适用':(p.period<1000?fmt(p.period,1)+' 个地球日':fmt(p.period/365.25,1)+' 个地球年');
  const pairs=[['直径',fmt(p.diameter)+' km'],['公转周期',year]];
  if(p.au!==null)pairs.push(['距太阳约',fmt(p.au,2)+' AU']);
  for(const [k,v] of pairs){const d=text('div','');d.append(text('dt',k),text('dd',v));dl.append(d);}
  info.append(dl,text('p',p.feature,'sm-highlight'));
  const link=text('a','数据：NASA NSSDC ↗','sm-source');link.href=p.id==='sun'?SOURCE+'ves.html':SOURCE;link.target='_blank';link.rel='noopener noreferrer';info.append(link);
  const back=btn('← 返回太阳系','sm-return',()=>choose(-1,true));back.dataset.starAction='overview';info.append(back);
}

function choose(i,focusView=false){
  if(selected!==i){selected=i;solar?.focus(i);}
  renderInfo();
  if(focusView)view.focus({preventScroll:true});
}
card.querySelector('[data-star-action=overview]').addEventListener('click',()=>choose(-1,true));
card.querySelector('[data-star-action=zoom-in]').addEventListener('click',()=>solar?.zoom(.8));
card.querySelector('[data-star-action=zoom-out]').addEventListener('click',()=>solar?.zoom(1.25));
function route(){
  const hash=location.hash.toLowerCase();
  const active=hash==='#star-map'||hash==='#star-map/profiles';
  card.hidden=!active;
  document.body.classList.toggle('sf-starmap-route',active);
  if(!active){solar?.pause();return;}
  if(!attempted){
    attempted=true;
    try{
      solar=createSolarScene(view,bodies,labels,i=>choose(i,true));
      view.querySelector('.sm-fallback').hidden=true;
    }catch(error){
      console.warn('Star Map WebGL fallback:',error);
      view.querySelector('.sm-fallback').textContent='这个浏览器未能启动 3D 视图。你仍可以用下方名单查看每颗行星的资料。';
      card.querySelectorAll('[data-star-action=zoom-in],[data-star-action=zoom-out]').forEach(b=>b.disabled=true);
    }
  }
  solar?.resume();
  choose(hash.endsWith('/profiles')?3:-1);
}
window.addEventListener('hashchange',route);
route();
