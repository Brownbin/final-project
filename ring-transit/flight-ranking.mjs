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
 let data;try{data=await r.json();}catch{throw Error('Unable to reach rankings right now.');}
 if(!r.ok)throw Error(data.error||'Unable to reach rankings right now.');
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
  message.textContent='Loading…';items.replaceChildren();
  try{
   const data=await request('leaderboard');
   if(id!==loadId||panel.hidden)return;
   message.textContent=data.entries.length?'Showing the top 10. Each player keeps their fastest time.':'No pilots on the board yet.';
   for(const row of data.entries){
    if(!Number.isInteger(row.rank)||typeof row.username!=='string'||!Number.isSafeInteger(row.elapsedMs))continue;
    const tr=document.createElement('tr');
    const rank=document.createElement('th');rank.scope='row';rank.textContent=String(row.rank);
    const player=document.createElement('td');player.textContent=row.username;
    const time=document.createElement('td');time.textContent=format(row.elapsedMs);
    tr.append(rank,player,time);items.append(tr);
   }
  }catch{if(id===loadId&&!panel.hidden)message.textContent='Could not load rankings. Hide and open the panel to try again.';}
 }
 if(enabled&&button){
  button.addEventListener('click',()=>{
   panel.hidden=!panel.hidden;
   button.setAttribute('aria-expanded',String(!panel.hidden));
   button.textContent=panel.hidden?'View Rankings':'Hide Rankings';
   if(!panel.hidden){load();panel.scrollIntoView({block:'nearest'});}
  });
 }
 function start(){
  if(!enabled)return;
  if(action)action.hidden=true;
  if(panel)panel.hidden=true;
  if(button){button.textContent='View Rankings';button.setAttribute('aria-expanded','false');}
  const token=readSession(), serial=++version;
  const run={serial,token,nonce:'',problem:'',queue:Promise.resolve(),submitted:false};current=run;
  const old=launchQueue;
  if(!token){run.problem='Guests can view rankings, but this flight will not be ranked.';return;}
  run.queue=old.then(async()=>{
   if(version!==serial)return;
   try{run.nonce=(await request('start',token,{})).nonce;}
   catch(e){run.problem=e.name==='TimeoutError'?'Ranking service timed out. This flight is not ranked.':e.message;}
  });
  launchQueue=run.queue.catch(()=>{});
 }
 function change(op){
  if(!enabled||!current||current.submitted)return;
  const run=current;
  run.queue=run.queue.then(async()=>{
   if(run!==current||!run.nonce||run.problem)return;
   try{await request(op,run.token,{nonce:run.nonce});}
   catch(e){run.problem=e.message||'Unable to sync ranking timer.';}
  });
 }
 function finish(sim){
  if(!enabled||!current||current.submitted)return;
  const run=current;run.submitted=true;
  if(!run.token){msg(run.problem);return;}
  msg('Saving clear time…');
  const result={result:sim.result,firstWave:sim.kills,escaped:sim.carrier.escapeDown,carrierDefeated:sim.carrier.hp===0,clientElapsedMs:Math.round(sim.elapsed*1000)};
  run.queue=run.queue.then(async()=>{
   if(run!==current)return;
   if(!run.nonce||run.problem){msg(run.problem||'Ranking timer was not active for this flight.');return;}
   try{
    const data=await request('finish',run.token,{nonce:run.nonce,...result});
    if(run!==current)return;
    msg(data.updated?'Ranked · '+format(data.elapsedMs):'Complete · Personal best '+format(data.bestMs));
    if(!panel.hidden)load();
   }catch(e){if(run===current)msg(e.message||'This result could not be ranked.');}
  });
 }
 function show(won){if(enabled&&action)action.hidden=!won;}
 return {start,pause:()=>change('pause'),resume:()=>change('resume'),abandon:()=>change('abandon'),finish,show};
}
