const name='sweetfrog-session';
const prefix='/api/ring-transit/';
const format=ms=>{
 const whole=Math.floor(ms/1000), places=Math.floor((ms%1000)/10);
 return [Math.floor(whole/60),whole%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(places).padStart(2,'0');
};
function readSession(){try{return localStorage.getItem(name)||'';}catch{return '';}}
async function request(op,token,payload){
 const options={cache:'no-store',signal:AbortSignal.timeout(5500)};
 if(payload!==undefined){
  options.method='POST';options.headers={'Content-Type':'application/json',Authorization:'Bearer '+token};
  options.body=JSON.stringify(payload);
 }
 const r=await fetch(prefix+op,options);
 let data;try{data=await r.json();}catch{throw Error('暂时无法连接排行服务。');}
 if(!r.ok)throw Error(data.error||'暂时无法连接排行服务。');
 return data;
}
export function createFlightRanking(){
 const $=id=>document.getElementById(id);
 const action=$('rank-actions'), button=$('rank-toggle'), status=$('rank-score-status');
 const panel=$('timeboard'), items=$('timeboard-entries'), message=$('timeboard-message');
 let current=null, version=0, loadId=0, launchQueue=Promise.resolve();
 const enabled=['/ring-transit/index.html','/ring-transit/solo','/ring-transit/solo.html'].includes(location.pathname);
 function msg(text){if(status)status.textContent=text;}
 async function load(){
  const id=++loadId;if(!panel||panel.hidden)return;
  message.textContent='正在加载…';items.replaceChildren();
  try{
   const data=await request('leaderboard');
   if(id!==loadId||panel.hidden)return;
   message.textContent=data.entries.length?'仅展示排名前 10 位，每位玩家保留最快成绩。':'暂时还没有玩家上榜。';
   for(const row of data.entries){
    if(!Number.isInteger(row.rank)||typeof row.username!=='string'||!Number.isSafeInteger(row.elapsedMs))continue;
    const tr=document.createElement('tr');
    const rank=document.createElement('th');rank.scope='row';rank.textContent=String(row.rank);
    const player=document.createElement('td');player.textContent=row.username;
    const time=document.createElement('td');time.textContent=format(row.elapsedMs);
    tr.append(rank,player,time);items.append(tr);
   }
  }catch{if(id===loadId&&!panel.hidden)message.textContent='排行榜加载失败，请收起后再试。';}
 }
 if(enabled&&button){
  button.addEventListener('click',()=>{
   panel.hidden=!panel.hidden;
   button.setAttribute('aria-expanded',String(!panel.hidden));
   button.textContent=panel.hidden?'查看排行':'收起排行';
   if(!panel.hidden){load();panel.scrollIntoView({block:'nearest'});}
  });
 }
 function start(){
  if(!enabled)return;
  if(action)action.hidden=true;
  if(panel)panel.hidden=true;
  if(button){button.textContent='查看排行';button.setAttribute('aria-expanded','false');}
  const token=readSession(), serial=++version;
  const run={serial,token,nonce:'',problem:'',queue:Promise.resolve(),submitted:false};current=run;
  const old=launchQueue;
  if(!token){run.problem='游客可以查看排行榜，但本次飞行不计入排名。';return;}
  run.queue=old.then(async()=>{
   if(version!==serial)return;
   try{run.nonce=(await request('start',token,{})).nonce;}
   catch(e){run.problem=e.name==='TimeoutError'?'排行服务响应超时，本次飞行未开启排行计时。':e.message;}
  });
  launchQueue=run.queue.catch(()=>{});
 }
 function change(op){
  if(!enabled||!current||current.submitted)return;
  const run=current;
  run.queue=run.queue.then(async()=>{
   if(run!==current||!run.nonce||run.problem)return;
   try{await request(op,run.token,{nonce:run.nonce});}
   catch(e){run.problem=e.message||'无法同步排行榜计时。';}
  });
 }
 function finish(sim){
  if(!enabled||!current||current.submitted)return;
  const run=current;run.submitted=true;
  if(!run.token){msg(run.problem);return;}
  msg('正在保存通关用时…');
  const result={result:sim.result,firstWave:sim.kills,escaped:sim.carrier.escapeDown,carrierDefeated:sim.carrier.hp===0,clientElapsedMs:Math.round(sim.elapsed*1000)};
  run.queue=run.queue.then(async()=>{
   if(run!==current)return;
   if(!run.nonce||run.problem){msg(run.problem||'这次飞行未开启排行计时。');return;}
   try{
    const data=await request('finish',run.token,{nonce:run.nonce,...result});
    if(run!==current)return;
    msg(data.updated?'已计入排行 · '+format(data.elapsedMs):'已完成 · 排行保留个人最快 '+format(data.bestMs));
    if(!panel.hidden)load();
   }catch(e){if(run===current)msg(e.message||'本次成绩未能计入排行榜。');}
  });
 }
 function show(won){if(enabled&&action)action.hidden=!won;}
 return {start,pause:()=>change('pause'),resume:()=>change('resume'),abandon:()=>change('abandon'),finish,show};
}
