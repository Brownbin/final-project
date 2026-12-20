import { bodies, SOURCE } from './star-map-data.js?v=5';
import { createSolarScene } from './star-map-scene.js?v=4';

const card=document.querySelector('#star-map-page');
const view=card.querySelector('.sm-view');
const hotspotLayer=card.querySelector('.sm-labels');
const nav=card.querySelector('.sm-nav');
const info=card.querySelector('.sm-details');
const status=card.querySelector('.sm-status');
let selected=-1, solar=null, attempted=false;
const labels=[], buttons=[];
const fmt=(n,d=0)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(n);
const text=(tag,str,cls)=>{const n=document.createElement(tag);n.textContent=str;if(cls)n.className=cls;return n;};
const btn=(label,cls,handler)=>{const n=text('button',label,cls);n.type='button';n.addEventListener('click',handler);return n;};

for(const [i,p] of bodies.entries()){
  const b=btn(p.name,'sm-planet-label',()=>choose(i,true));b.tabIndex=-1;b.setAttribute('aria-hidden','true');b.dataset.planet=p.id;
  labels.push(b);hotspotLayer.append(b);
  const n=btn(p.name,'',()=>choose(i));n.title=p.catalog;n.dataset.planet=p.id;
  buttons.push(n);nav.append(n);
}

function renderInfo(){
  const p=bodies[selected];
  card.classList.toggle('sm-inspecting',selected>=0);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
  status.textContent=p?'Observing · '+p.name:'Solar System Overview';
  info.replaceChildren();
  if(!p){
    info.append(text('p','OBSERVATORY / 01','sm-label'),text('h2','Solar System Overview','sm-title'),text('p','SOL SYSTEM','sm-en'));
    info.append(text('p','Start at the Sun and follow the orbits outward. Select a planet in the view or from the atlas index below.','sm-intro'));
    info.append(text('p','Inner rocky worlds, the asteroid belt, gas giants, and the distant ice giants form the Solar System.','sm-highlight'));
    const dl=text('dl','','sm-facts');
    for(const [k,v] of [['Bodies','Sun + 8 planets'],['Scale','Illustrative'],['Data source','NASA NSSDC']]){const d=text('div','');d.append(text('dt',k),text('dd',v));dl.append(d);}
    info.append(dl);
    const link=text('a','Data: NASA NSSDC ↗','sm-source');link.href=SOURCE;link.target='_blank';link.rel='noopener noreferrer';info.append(link);
    return;
  }
  info.append(text('p',p.type,'sm-label'),text('h2',p.name,'sm-title'),text('p',p.catalog,'sm-en'));
  info.append(text('p',p.copy,'sm-intro'));
  const dl=text('dl','','sm-facts');
  const year=p.period===null?'Not applicable':(p.period<1000?fmt(p.period,1)+' Earth days':fmt(p.period/365.25,1)+' Earth years');
  const pairs=[['Diameter',fmt(p.diameter)+' km'],['Orbital period',year]];
  if(p.au!==null)pairs.push(['Distance from Sun',fmt(p.au,2)+' AU']);
  for(const [k,v] of pairs){const d=text('div','');d.append(text('dt',k),text('dd',v));dl.append(d);}
  info.append(dl,text('p',p.feature,'sm-highlight'));
  const link=text('a','Data: NASA NSSDC ↗','sm-source');link.href=p.id==='sun'?SOURCE+'sunfact.html':SOURCE;link.target='_blank';link.rel='noopener noreferrer';info.append(link);
  const back=btn('← Back to Solar System','sm-return',()=>choose(-1,true));back.dataset.starAction='overview';info.append(back);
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
      view.querySelector('.sm-fallback').textContent='This browser could not start the 3D view. You can still browse every celestial body from the atlas index below.';
      card.querySelectorAll('[data-star-action=zoom-in],[data-star-action=zoom-out]').forEach(b=>b.disabled=true);
    }
  }
  solar?.resume();
  choose(hash.endsWith('/profiles')?3:-1);
}
window.addEventListener('hashchange',route);
route();
