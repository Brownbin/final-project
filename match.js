import { iconSvg } from './icons.js';

const names={tap:'Starport Tap',merge:'Nebula Merge',flap:'Starwing Flight',puzzle:'Stellar 2048',aim:'Orbit Aim'};
const choices={random:'Random Match',...names};
const page=document.createElement('main');page.id='match-page';page.hidden=true;
page.innerHTML='<nav class="club-breadcrumb" aria-label="Breadcrumb"><a href="#games">← Game Lobby</a><span>Quick Match</span></nav><div id="match-content"></div>';
document.querySelector('#game-screen').before(page);
const onlinePage=document.createElement('main');onlinePage.id='online-page';onlinePage.hidden=true;
onlinePage.innerHTML='<nav class="club-breadcrumb" aria-label="Breadcrumb"><a href="#games">← Game Lobby</a><span>Online Players</span></nav><div id="online-content"></div>';
page.after(onlinePage);
const content=page.querySelector('#match-content');
const onlineContent=onlinePage.querySelector('#online-content');
page.classList.add('compete-scope');onlinePage.classList.add('compete-scope');
content.classList.add('compete-panel');onlineContent.classList.add('compete-panel');
const make=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};
const token=()=>{try{return localStorage.getItem('sweetfrog-session')||localStorage.getItem('sweetfrog-guest-session')||'';}catch{return '';}};
let visitorId;try{visitorId=localStorage.getItem('sweetfrog-visitor-id');if(!/^[a-f0-9]{32}$/.test(visitorId||'')){visitorId=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('sweetfrog-visitor-id',visitorId);}}catch{visitorId=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');}
let selected='tap',user=null,queue=null,queueTimer=0,countsTimer=0,successTimer=0,routeId=0,queueVersion=0,requesting=false,latestCounts=null,shownRoom='';
let onlineTimer=0,onlineRouteId=0,onlineRefreshId=0;
let guestSessionPromise=null,presencePromise=null;
async function api(path,options={}){
  const response=await fetch('/api/'+path,{method:options.method||'GET',headers:{'Content-Type':'application/json',...(token()?{Authorization:`Bearer ${token()}`}:{})},body:options.body===undefined?undefined:JSON.stringify(options.body),signal:AbortSignal.timeout(8000)});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Connection failed. Please try again.');return data;
}
async function ensureGuestSession(){
  if(localStorage.getItem('sweetfrog-session')){
    if((await api('session')).user)return;
    localStorage.removeItem('sweetfrog-session');
  }
  if(guestSessionPromise)return guestSessionPromise;
  guestSessionPromise=(async()=>{
    const existing=localStorage.getItem('sweetfrog-guest-session');
    if(existing&&(await api('session')).user)return;
    localStorage.removeItem('sweetfrog-guest-session');
    const guest=await api('guest/session',{method:'POST'});
    localStorage.setItem('sweetfrog-guest-session',guest.token);
  })();
  try{await guestSessionPromise;}finally{guestSessionPromise=null;}
}
async function presence(){
  if(document.hidden)return;
  if(presencePromise)return presencePromise;
  presencePromise=(async()=>{
    try{
      await ensureGuestSession();
      const routeGame=location.hash.slice(1);
      const game=Object.hasOwn(names,routeGame)?routeGame:(!page.hidden&&selected!=='random'?selected:null);
      updateCounts(await api('presence',{method:'POST',body:{visitorId,game}}));
    }catch{
      const total=document.querySelector('#online-total');
      if(total&&!latestCounts){total.textContent='\u2014';total.title='Unable to reach online presence. Please refresh and try again.';}
    }
  })();
  try{await presencePromise;}finally{presencePromise=null;}
}
function updateCounts(data){
  latestCounts=data;const total=document.querySelector('#online-total');if(total){total.textContent=String(data.total);total.removeAttribute('title');}
  for(const [game] of Object.entries(names)){
    const card=content.querySelector(`[data-match-game="${game}"]`);if(!card)continue;
    card.querySelector('.match-mode-online strong').textContent=String(data.online[game]||0);
    card.querySelector('.match-mode-waiting strong').textContent=String(data.waiting[game]||0);
  }
  const pageTotal=content.querySelector('#match-total');if(pageTotal)pageTotal.textContent=String(data.total);
}
async function refreshCounts(){try{updateCounts(await api('presence'));}catch{}}
function setMessage(value){const node=content.querySelector('#match-message');if(node)node.textContent=value;}
function choose(game){
  if(queue||requesting)return;selected=game;
  for(const card of content.querySelectorAll('[data-match-game]')){const active=card.dataset.matchGame===game;card.classList.toggle('selected',active);card.setAttribute('aria-pressed',String(active));}
  const button=content.querySelector('#match-start');if(button)button.textContent=game==='random'?'Start Random Match →':`Find a ${names[game]} opponent →`;
  presence();
}
function showSearching(){
  const panel=content.querySelector('#match-searching');if(!panel)return;
  const wasHidden=panel.hidden;
  panel.hidden=false;content.querySelector('#match-modes').hidden=true;content.querySelector('#match-start').hidden=true;
  panel.querySelector('.match-search-title').textContent=queue.mode==='random'?`Random matching · Candidate: ${names[queue.game]}`:`Looking for a ${names[queue.game]} opponent`;
  panel.querySelector('.match-search-sub').textContent=queue.mode==='random'?'If another player joins from a different mode, the match may switch to their game.':'Once another player is found, you will enter the same match automatically.';
  const elapsed=Math.max(0,Math.floor((Date.now()-(queue.joinedAt||Date.now()))/1000));
  panel.querySelector('.match-wait-time').textContent=`Waiting ${elapsed}s`;
  panel.querySelector('.match-wait-estimate').textContent=(latestCounts?.online?.[queue.game]||0)>1?'A match may be quick if another online player joins the queue.':'No opponent is available yet. Wait time is currently uncertain.';
  panel.querySelector('.match-switch-random').hidden=queue.mode==='random'||elapsed<20;
  page.querySelector('#match-found').hidden=true;
  if(wasHidden)requestAnimationFrame(()=>panel.scrollIntoView({block:'center',behavior:'instant'}));
}
function showIdle(){
  content.querySelector('#match-searching').hidden=true;content.querySelector('#match-modes').hidden=false;content.querySelector('#match-start').hidden=false;content.querySelector('#match-start').disabled=!user;
  page.querySelector('#match-found').hidden=true;choose(selected);
}
async function handleQueue(next,id=routeId,version=queueVersion){
  if(id!==routeId||version!==queueVersion||page.hidden)return;
  if(next?.status==='matched'&&next.roomCode===shownRoom)return;
  queue=next;
  if(!next){clearInterval(queueTimer);queueTimer=0;showIdle();setMessage('Matching ended. You can start again.');return;}
  if(next.status==='matched'&&next.roomCode){
    shownRoom=next.roomCode;
    clearInterval(queueTimer);queueTimer=0;
    const found=page.querySelector('#match-found');found.hidden=false;content.querySelector('#match-searching').hidden=true;content.querySelector('#match-modes').hidden=true;content.querySelector('#match-start').hidden=true;
    found.querySelector('.match-found-game').textContent=names[next.game];
    found.querySelector('.match-found-copy').textContent='Opponent found. Preparing the match…';
    const self=found.querySelector('.match-duel-self'),opponent=found.querySelector('.match-duel-opponent');
    self.querySelector('strong').textContent=user?.username||'You';self.querySelector('img').src=user?`/api/avatars/${user.id}`:'./assets/player-avatar.svg';
    opponent.querySelector('strong').textContent='New Opponent';opponent.querySelector('img').src='./assets/player-avatar.svg';
    api('pk/rooms/'+next.roomCode).then(data=>{
      if(page.hidden||queue?.roomCode!==next.roomCode)return;
      const other=data.room.host.id===user?.id?data.room.guest:data.room.host;
      if(other){opponent.querySelector('strong').textContent=other.name;opponent.querySelector('img').src=`/api/avatars/${other.id}`;}
    }).catch(()=>{});
    window.dispatchEvent(new CustomEvent('sweetfrog:match-found'));
    requestAnimationFrame(()=>found.scrollIntoView({block:'center',behavior:'instant'}));
    clearTimeout(successTimer);successTimer=setTimeout(()=>{if(location.hash==='#match')location.hash='pk/'+next.roomCode;},1900);
    return;
  }
  showSearching();
  if(!queueTimer)queueTimer=setInterval(pollQueue,1400);
}
let polling=false;
async function pollQueue(){
  if(polling||page.hidden||!queue||queue.status==='matched')return;polling=true;const id=routeId,version=queueVersion;
  try{const data=await api('match/queue');if(id!==routeId||version!==queueVersion)return;await handleQueue(data.queue,id,version);if(data.queue)setMessage('');}
  catch(error){setMessage(error.message);}
  finally{polling=false;}
}
async function start(){
  if(!user){setMessage('Unable to create a guest session. Please refresh and try again.');return;}if(requesting||queue)return;requesting=true;const id=routeId,version=++queueVersion;const button=content.querySelector('#match-start');button.disabled=true;setMessage('Joining the queue…');
  try{await handleQueue((await api('match/queue',{method:'POST',body:{game:selected}})).queue,id,version);if(id===routeId&&version===queueVersion)setMessage('');}
  catch(error){setMessage(error.message);}finally{requesting=false;button.disabled=false;}
}
async function cancel(){
  if(!queue||requesting)return;requesting=true;const id=routeId,version=++queueVersion;
  try{await api('match/queue',{method:'DELETE'});if(id!==routeId||version!==queueVersion)return;clearInterval(queueTimer);queueTimer=0;queue=null;shownRoom='';showIdle();setMessage('Match cancelled.');}
  catch(error){if(id===routeId&&version===queueVersion){setMessage(error.message);try{await handleQueue((await api('match/queue')).queue,id,version);}catch{}}}
  finally{requesting=false;}
}
function render(){
  content.replaceChildren();
  const head=make('div','club-heading');head.innerHTML='<span class="eyebrow">QUICK MATCH</span><h1>Quick Match</h1><p>Choose a game and find an opponent in the same arena. Guests can play instantly; sign in to record scores.</p>';
  const stats=make('div','match-summary');stats.innerHTML=`<span class="match-summary-icon">${iconSvg('people')}</span><span>Online in Lobby <strong id="match-total">—</strong></span><small>Active within ~1 min</small><a class="match-online-link" href="#online">See who is online →</a>`;
  const modes=make('div','match-modes');modes.id='match-modes';
  for(const [game,name] of Object.entries(choices)){
    const button=make('button','match-mode');button.type='button';button.dataset.matchGame=game;
    button.innerHTML=game==='random'?`<span class="match-mode-icon">${iconSvg('stars')}</span><strong>${name}</strong><span class="match-mode-online">Join a game another player is waiting for</span><span class="match-mode-waiting">Start a random game if nobody is waiting</span>`:`<span class="match-mode-icon">${iconSvg(game==='aim'?'target':game==='tap'?'stars':game==='merge'?'add':game==='flap'?'stars':'match')}</span><strong>${name}</strong><span class="match-mode-online"><i></i><strong>0</strong> in this mode</span><span class="match-mode-waiting"><strong>0</strong> matching</span>`;
    if(game==='random')button.classList.add('match-mode-random');
    button.addEventListener('click',()=>choose(game));modes.append(button);
  }
  const searching=make('section','match-searching');searching.id='match-searching';searching.hidden=true;
  searching.innerHTML=`<div class="match-orbit"><span>${iconSvg('stars')}</span><i></i><i></i></div><h2 class="match-search-title"></h2><p class="match-search-sub"></p><div class="match-wait-status"><strong class="match-wait-time">Waiting 0s</strong><span class="match-wait-estimate">Checking queue availability…</span></div>`;
  const switchButton=make('button','match-switch-random','Waiting a while? Try Random Match →');switchButton.type='button';switchButton.hidden=true;switchButton.addEventListener('click',switchToRandom);searching.append(switchButton);
  const cancelButton=make('button','match-cancel','Cancel Match');cancelButton.type='button';cancelButton.addEventListener('click',cancel);searching.append(cancelButton);
  const found=make('section','match-found');found.id='match-found';found.hidden=true;
  found.innerHTML=`<div class="match-found-rays" aria-hidden="true"></div><div class="match-found-icon">${iconSvg('match')}</div><h2>Match Found!</h2><strong class="match-found-game"></strong><div class="match-duel"><span class="match-duel-self"><img alt="" src="./assets/player-avatar.svg"><strong>You</strong></span><b>VS</b><span class="match-duel-opponent"><img alt="" src="./assets/player-avatar.svg"><strong>New Opponent</strong></span></div><p class="match-found-copy"></p>`;
  const startButton=make('button','pk-main-button match-start');startButton.id='match-start';startButton.type='button';startButton.addEventListener('click',start);
  const message=make('p','match-message','');message.id='match-message';message.setAttribute('role','status');
  content.append(head,stats,modes,startButton,searching,found,message);
  if(!user){startButton.disabled=true;message.textContent='Unable to create a guest session. Please refresh and try again.';}
  choose(selected);if(latestCounts)updateCounts(latestCounts);
}
async function route(){
  const active=location.hash==='#match',id=++routeId;++queueVersion;
  if(!active){
    clearInterval(queueTimer);clearInterval(countsTimer);clearTimeout(successTimer);queueTimer=countsTimer=0;
    if(queue&&queue.status!=='matching')api('match/queue',{method:'DELETE',body:{ack:true}}).catch(()=>{});
    queue=null;shownRoom='';page.hidden=true;presence();return;
  }
  page.hidden=false;document.querySelector('#lobby').hidden=true;document.querySelector('#game-screen').hidden=true;document.querySelector('#club-page').hidden=true;
  content.replaceChildren(make('p','club-notice','Opening the matchmaking lobby…'));
  try{
    await ensureGuestSession();
    user=(await api('session')).user;
  }catch{user=null;}
  if(id!==routeId)return;
  render();await presence();
  if(user){try{const data=await api('match/queue');if(id===routeId&&data.queue)await handleQueue(data.queue);}catch(error){setMessage(error.message);}}
  countsTimer=setInterval(refreshCounts,5000);
}
window.addEventListener('hashchange',route);
function renderOnlineShell(){
  onlineContent.replaceChildren();
  const head=make('div','club-heading');head.innerHTML='<span class="eyebrow">WHO IS HERE</span><h1>Online Players</h1><p>See who is exploring Stellafolk right now.</p>';
  const summary=make('section','online-summary');summary.innerHTML=`<span class="online-summary-icon">${iconSvg('people')}</span><div><strong id="online-page-total">—</strong><span>online</span><p id="online-page-breakdown">Loading…</p></div><a href="#match">Go to Quick Match →</a>`;
  const title=make('div','online-list-heading');title.append(make('h2','','Players Here Now'));
  const refresh=make('button','online-refresh','Refresh List');refresh.type='button';refresh.addEventListener('click',()=>refreshOnline());title.append(refresh);
  const note=make('p','online-note','Shows players active within the last minute. Guests use temporary names and avatars.');
  const list=make('div','online-player-list');list.id='online-player-list';list.setAttribute('aria-live','polite');
  const status=make('p','online-status','Loading online players…');status.id='online-status';status.setAttribute('role','status');
  onlineContent.append(head,summary,title,note,list,status);
}
async function switchToRandom(){
  if(!queue||queue.mode==='random'||requesting)return;requesting=true;const id=routeId,version=++queueVersion;
  try{const data=await api('match/queue',{method:'POST',body:{game:'random'}});if(id!==routeId||version!==queueVersion)return;selected='random';await handleQueue(data.queue,id,version);setMessage('Switched to Random Match.');}
  catch(error){setMessage(error.message);try{await handleQueue((await api('match/queue')).queue,id,version);}catch{}}
  finally{requesting=false;}
}
function showOnlinePlayers(data){
  onlineContent.querySelector('#online-page-total').textContent=String(data.total);
  onlineContent.querySelector('#online-page-breakdown').textContent=`Signed in: ${data.registered} · Guests: ${data.guests}`;
  const list=onlineContent.querySelector('#online-player-list');list.replaceChildren();
  if(!data.players.length){list.append(make('p','online-empty','No players are online right now.'));return;}
  const ownId=user?.id;
  for(const player of data.players){
    const card=make('article','online-player-card');
    const avatar=make('img','online-player-avatar');avatar.src=`/api/avatars/${player.id}`;avatar.alt='';avatar.loading='lazy';avatar.onerror=()=>{avatar.onerror=null;avatar.src=player.role==='guest'?'./assets/visitor-avatar.svg':'./assets/player-avatar.svg';};
    const detail=make('div','online-player-detail');detail.append(make('strong','',player.username+(player.id===ownId?' · You':'')),make('span','',player.game&&names[player.game]?`Viewing ${names[player.game]} matchmaking`:'In the Game Lobby'));
    const badge=make('span','online-player-badge',player.role==='guest'?'Guest':'Online');card.append(avatar,detail,badge);list.append(card);
  }
  if(data.remaining)list.append(make('p','online-more',`${data.remaining} more players online`));
}
async function refreshOnline(id=onlineRouteId){
  if(document.hidden||onlinePage.hidden||id!==onlineRouteId)return;
  const refreshId=++onlineRefreshId;
  const refresh=onlineContent.querySelector('.online-refresh'),status=onlineContent.querySelector('#online-status');refresh.disabled=true;status.textContent='Updating player list…';
  try{
    await presence();const [data,session]=await Promise.all([api('presence/players'),api('session')]);
    if(onlinePage.hidden||id!==onlineRouteId||refreshId!==onlineRefreshId)return;
    user=session.user;
    showOnlinePlayers(data);status.textContent='Player list updated';
  }catch(error){if(!onlinePage.hidden&&id===onlineRouteId&&refreshId===onlineRefreshId)status.textContent=`Load failed: ${error.message}`;}
  finally{if(!onlinePage.hidden&&id===onlineRouteId&&refreshId===onlineRefreshId)refresh.disabled=false;}
}
function onlineRoute(){
  const active=location.hash==='#online',id=++onlineRouteId;clearInterval(onlineTimer);onlineTimer=0;onlinePage.hidden=!active;
  if(!active)return;
  document.querySelector('#lobby').hidden=true;document.querySelector('#game-screen').hidden=true;document.querySelector('#club-page').hidden=true;
  renderOnlineShell();
  refreshOnline(id);onlineTimer=setInterval(()=>refreshOnline(id),10000);
}
window.addEventListener('hashchange',onlineRoute);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){presence();if(!page.hidden)pollQueue();if(!onlinePage.hidden)refreshOnline();}});
window.addEventListener('storage',event=>{if(event.key==='sweetfrog-session'){presence();if(!onlinePage.hidden)refreshOnline();}});
setInterval(presence,20000);route();onlineRoute();
