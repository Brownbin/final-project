import { launchDailyGame } from './app.js?v=20261217-daily';

const root=document.querySelector('#daily-challenge-page');
const PAGE='#daily-challenge',PLAY=PAGE+'/play';
let state=null,prepared=null,round=null,last=null,visit=0,resetTimer=0;
const make=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
function token(){try{return localStorage.getItem('sweetfrog-session')||'';}catch{return '';}}
async function api(action='',payload){
  const credential=token();
  const options={signal:AbortSignal.timeout(7000),cache:'no-store',headers:{}};
  if(credential)options.headers.Authorization='Bearer '+credential;
  if(payload!==undefined){options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify(payload);}
  const response=await fetch('/api/daily-challenge'+(action?'/'+action:''),options);
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||'暂时无法读取每日挑战，请刷新重试。');
  return data;
}
function countdown(plan){
  const ms=Math.max(0,plan.resetAt-(Date.now()+((state?.clock||0))));
  return ('0'+Math.floor(ms/3600000)).slice(-2)+':'+('0'+Math.floor(ms/60000%60)).slice(-2)+':'+('0'+Math.floor(ms/1000%60)).slice(-2);
}
function shell(){
  const crumbs=make('nav','dc-crumb');
  crumbs.setAttribute('aria-label','当前位置');
  const back=make('a','','← 游戏大厅');back.href='#games';
  crumbs.append(back,make('span','','每日挑战'));
  root.append(crumbs);
  const head=make('header','dc-intro');
  const title=make('h1','','每日挑战');title.id='daily-challenge-title';
  head.append(make('p','dc-kicker','STELLAFOLK · DAILY CHALLENGE'),title,make('p','','每天同一道题，30 秒看看你能拿多少分。'));
  root.append(head);
}
function showLoading(text){
  root.replaceChildren();shell();
  const status=make('p','dc-message',text);status.setAttribute('role','status');root.append(status);
}
function errorPage(error){
  showLoading(error.message);
  const retry=make('button','dc-launch','重新读取');retry.type='button';retry.addEventListener('click',route);
  root.append(retry);
}
function render(){
  if(location.hash!==PAGE||!state)return;
  const {plan,entries,ranked,self}=state;
  root.replaceChildren();shell();
  const card=make('section','dc-today');
  const copy=make('div','dc-copy');
  const game=make('h2','',plan.title);
  copy.append(make('p','dc-kicker',plan.date+'  ·  北京时间'),game,make('p','dc-hint',plan.hint));
  const buttons=make('div','dc-buttons');
  const go=make('button','dc-launch',ranked?'开始今日挑战 →':'游客练习 →');go.type='button';go.addEventListener('click',()=>start(go,message));
  const leaderboard=make('button','dc-secondary','查看今日榜单 ↓');leaderboard.type='button';leaderboard.addEventListener('click',()=>{board.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});board.focus({preventScroll:true});});
  buttons.append(go,leaderboard);
  if(!ranked){
    const login=make('a','dc-secondary','登录参加排行');login.href='#account';
    login.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('sweetfrog:login-return',{detail:'daily-challenge'})));
    buttons.append(login);
  }
  copy.append(buttons);
  const message=make('p','dc-message',ranked?'同一账号只保留今天的最高分。':'游客可以完整练习，但不上榜。');
  message.setAttribute('role','status');copy.append(message);
  if(last){
    const row=make('p','dc-last','上局 '+last.score+' 分 · '+last.text);row.setAttribute('role','status');copy.append(row);
    if(last.retry){const b=make('button','dc-secondary','重试保存上局');b.type='button';b.addEventListener('click',()=>save(last));copy.append(b);}
  }
  const info=make('div','dc-info');
  info.append(make('span','','今日目标'),make('strong','',plan.goal+' 分'),make('span','','换题倒计时'),make('b','dc-countdown',countdown(plan)));
  card.append(copy,info);root.append(card);
  const note=make('p','dc-policy','所有人使用相同随机种子和计时规则。北京时间 00:00 换题；跨零点未结算的成绩不计榜。');
  root.append(note);
  const board=make('section','dc-board');board.id='daily-challenge-board';board.tabIndex=-1;board.setAttribute('aria-labelledby','daily-board-title');
  const title=make('h2','','今日前十');title.id='daily-board-title';
  const refresh=make('button','dc-secondary','刷新');refresh.type='button';refresh.addEventListener('click',()=>load(visit,false));
  const head=make('div','dc-board-head');head.append(title,refresh);board.append(head);
  if(self)board.append(make('p','dc-self','你的今日最好成绩：'+self.score+' 分 · 第 '+self.rank+' 名'));
  else board.append(make('p','dc-self',ranked?'还没有你的今日成绩，完成一局后就能上榜。':'榜单只展示已登录玩家的成绩。'));
  if(!entries.length)board.append(make('p','dc-empty','今天还没有玩家上榜。'));
  else{
    const list=make('ol','dc-list');
    for(const entry of entries){
      const row=make('li',self?.userId===entry.userId?'dc-is-self':'');
      row.append(make('span','dc-position',String(entry.rank)),make('span','dc-player',entry.username),make('strong','',entry.score+' 分'));list.append(row);
    }
    board.append(list);
  }
  root.append(board);
}
async function load(id=visit,loading=true){
  if(loading)showLoading('正在读取今日挑战…');
  try{
    const result=await api();
    if(location.hash!==PAGE||visit!==id)return;
    state={...result,clock:result.plan.serverNow-Date.now()};render();
  }catch(error){if(location.hash===PAGE&&visit===id)errorPage(error);}
}
async function start(button,message){
  if(button.disabled||!state)return;
  button.disabled=true;message.textContent='正在准备…';
  const id=visit;
  try{
    const snapshot=state;
    if(Date.now()+snapshot.clock>=snapshot.plan.resetAt)throw Error('北京时间已换题，请查看今天的新挑战。');
    const info=snapshot.ranked?await api('start',{date:snapshot.plan.date}):{plan:snapshot.plan,attempt:null};
    if(location.hash!==PAGE||visit!==id)return;
    prepared=info;location.hash=PLAY;
  }catch(error){
    if(location.hash!==PAGE||visit!==id)return;
    button.disabled=false;
    message.textContent=error.message;
    if(error.message.includes('换题'))await load(id,false);
  }
}
async function save(result){
  if(last!==result||!result.attempt||result.saving)return;
  result.saving=true;result.retry=false;result.text='正在保存榜单…';render();
  try{
    const saved=await api('score',{date:result.date,game:result.game,score:result.score,attempt:result.attempt});
    result.text=saved.self?'今日最高 '+saved.self.score+' 分，排名第 '+saved.self.rank+'。':'成绩已保存。';
    if(location.hash===PAGE&&last===result)state={...saved,clock:saved.plan.serverNow-Date.now()};
  }catch(error){
    result.text=error.message;result.retry=!/换题|找不到|登录/.test(error.message);
  }finally{result.saving=false;if(last===result)render();}
}
function route(){
  const id=++visit;clearInterval(resetTimer);resetTimer=0;
  if(location.hash===PLAY){
    root.hidden=true;
    const info=prepared;prepared=null;
    if(!info){location.replace(PAGE);return;}
    const playing=round=info;
    launchDailyGame(info.plan,info.attempt,result=>{
      if(round!==playing)return;
      last={...result,text:result.attempt?'正在保存榜单…':'游客练习不计入榜单。'};
      if(result.attempt)save(last);
    }).then(ok=>{if(!ok&&location.hash===PLAY&&visit===id)location.replace(PAGE);}).catch(()=>{if(location.hash===PLAY&&visit===id)location.replace(PAGE);});
    return;
  }
  round=null;prepared=null;
  root.hidden=location.hash!==PAGE;
  if(root.hidden)return;
  document.querySelector('#lobby').hidden=true;
  document.querySelector('#game-screen').hidden=true;
  load(id);
  resetTimer=setInterval(()=>{
    if(!state||location.hash!==PAGE)return;
    const clock=root.querySelector('.dc-countdown');
    if(clock)clock.textContent=countdown(state.plan);
    if(clock&&Date.now()+state.clock>=state.plan.resetAt){clock.remove();load(id,false);}
  },1000);
}
window.addEventListener('hashchange',route);
route();
