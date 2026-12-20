import { iconSvg } from './icons.js';
import { beijingTime } from './beijing-time.js';

const page=document.createElement('main');page.id='friends-page';page.hidden=true;page.classList.add('compete-scope');
page.innerHTML='<nav class="club-breadcrumb" aria-label="Breadcrumb"><a href="#profile">← Profile</a><span>Friends & Messages</span></nav><div id="friends-content"></div>';
document.querySelector('#game-screen').before(page);
const content=page.querySelector('#friends-content');content.classList.add('compete-panel');
const badge=document.createElement('span');badge.className='nav-badge';badge.id='friends-badge';badge.hidden=true;page.querySelector('nav').append(badge);
const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const token=()=>{try{return localStorage.getItem('sweetfrog-session')||'';}catch{return '';}};
let currentRoute=0,chatTimer=0,lastMessageId=0,shownMessages=new Set(),summaryTimer=0,summaryBusy=false;
let refreshDashboard=()=>{};
async function api(path,options={}){
  const response=await fetch('/api/'+path,{method:options.method||'GET',headers:{'Content-Type':'application/json',...(token()?{Authorization:`Bearer ${token()}`}:{})},body:options.body===undefined?undefined:JSON.stringify(options.body)});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Connection failed. Please try again.');return data;
}
function avatar(id){const img=make('img','friend-avatar');img.alt='';img.src=`/api/avatars/${id}`;img.loading='lazy';img.onerror=()=>{img.onerror=null;img.src='./assets/player-avatar.svg';};return img;}
function setBadge(count){badge.hidden=!count;badge.textContent=count>99?'99+':String(count);const headerBadge=document.querySelector('#messages-badge');if(headerBadge){headerBadge.hidden=!count;headerBadge.textContent=count>99?'99+':String(count);}const messagesLink=document.querySelector('#messages-link');if(messagesLink)messagesLink.setAttribute('aria-label',count?`Messages, ${count} unread`:'Messages');const profileBadge=document.querySelector('#profile-friends-badge');if(profileBadge){profileBadge.hidden=!count;profileBadge.textContent=`${count} messages / requests`;}}
async function refreshSummary(){
  if(summaryBusy)return;if(!token()){setBadge(0);return;}summaryBusy=true;
  try{const [friends,invites]=await Promise.all([api('friends'),api('pk/invites')]);setBadge(friends.unread+friends.incoming.length+invites.incoming.length);}
  catch{setBadge(0);}finally{summaryBusy=false;}
}
function heading(title,copy){const wrap=make('div','club-heading');wrap.innerHTML='<span class="eyebrow">STAR FRIENDS</span><h1></h1><p></p>';wrap.querySelector('h1').textContent=title;wrap.querySelector('p').textContent=copy;return wrap;}
function notice(text){return make('p','friends-notice',text);}
function action(label,fn,className='friend-action'){const button=make('button',className,label);button.type='button';button.addEventListener('click',()=>fn(button));return button;}
function removeFriend(card,person,trigger){
  card.querySelector('.friend-inline-editor')?.remove();card.classList.add('is-editing');
  const prompt=make('div','friend-remove-confirm friend-inline-editor');prompt.append(make('span','','Removing a friend disables direct messages and PK invites. Your chat history stays intact.'));
  const confirm=action('Remove Friend',async button=>{
    button.disabled=true;
    try{await api(`friends/${person.id}`,{method:'DELETE'});await refreshDashboard();await refreshSummary();const status=content.querySelector('#friends-status');if(status)status.textContent=`Removed ${person.username} from friends.`;}
    catch(error){button.disabled=false;const status=content.querySelector('#friends-status');if(status)status.textContent=error.message;}
  },'friend-remove-final');
  prompt.append(confirm,action('Cancel',()=>{prompt.remove();card.classList.remove('is-editing');trigger.disabled=false;trigger.focus();},'friend-quiet'));card.append(prompt);confirm.focus();
}
function editNote(card,person){
  if(card.querySelector('.friend-inline-editor'))return;card.classList.add('is-editing');const form=make('form','friend-note-editor friend-inline-editor');
  const label=make('label','','Friend note · Private');const input=make('input');input.maxLength=30;input.value=person.note||'';input.placeholder='e.g. Teammate from the arcade';label.append(input);const save=make('button','friend-action','Save Note');save.type='submit';
  form.append(label,save,action('Cancel',()=>{form.remove();card.classList.remove('is-editing');},'friend-quiet'));card.append(form);input.focus();
  form.addEventListener('submit',async event=>{event.preventDefault();save.disabled=true;try{await api(`friends/${person.id}/note`,{method:'POST',body:{note:input.value}});await refreshDashboard();}catch(error){save.disabled=false;const status=content.querySelector('#friends-status');if(status)status.textContent=error.message;}});
}
async function mutate(button,path,body,after){
  button.disabled=true;try{const data=await api(path,{method:'POST',body});await after?.(data);await refreshSummary();}
  catch(error){const status=content.querySelector('#friends-status');if(status)status.textContent=error.message;button.disabled=false;}
}
function renderPeople(target,people,mode){
  target.replaceChildren();
  if(!people.length){target.append(notice(mode==='friend'?'No friends yet. Search by nickname or ID to send your first request.':'No pending requests right now.'));return;}
  for(const person of people){
    const card=make('div','friend-row');card.append(avatar(person.id));
    const copy=make('div','friend-row-copy');copy.append(make('strong','',person.note||person.username),make('small','',`${person.note?person.username+' · ':''}ID ${person.publicId}${mode==='friend'?(person.online?' · Online':' · Offline'):''}`));card.append(copy);
    if(mode==='friend'){const link=make('a','friend-action','Message');link.href=`#friends/${person.publicId}`;card.append(link);card.append(action('Note',()=>editNote(card,person),'friend-quiet'));card.append(action('Remove Friend',button=>{button.disabled=true;removeFriend(card,person,button);},'friend-remove'));if(person.unread)card.append(make('span','friend-unread',String(person.unread)));}
    else if(mode==='incoming'){card.append(action('Accept',button=>mutate(button,`friends/requests/${person.id}`,{decision:'accept'},refreshDashboard)));card.append(action('Decline',button=>mutate(button,`friends/requests/${person.id}`,{decision:'decline'},refreshDashboard),'friend-quiet'));}
    else card.append(action('Cancel Request',button=>mutate(button,`friends/requests/${person.id}`,{decision:'cancel'},refreshDashboard),'friend-quiet'));
    target.append(card);
  }
}
function renderInvites(target,invites){
  target.replaceChildren();if(!invites.length){target.parentElement.hidden=true;return;}target.parentElement.hidden=false;
  for(const invite of invites){
    const card=make('div','friend-row');card.append(avatar(invite.fromUser));
    const copy=make('div','friend-row-copy');copy.append(make('strong','',invite.username),make('small','',`Invited you to ${({tap:'Starport Tap',merge:'Nebula Merge',flap:'Starwing Flight',puzzle:'Stellar 2048',aim:'Orbit Aim'})[invite.game]||'Friend PK'} · Room ${invite.roomCode}`));card.append(copy);
    card.append(action('Accept & Join',button=>mutate(button,`pk/invites/${invite.id}`,{decision:'accept'},data=>{location.hash='pk/'+data.roomCode;})));
    card.append(action('Decline',button=>mutate(button,`pk/invites/${invite.id}`,{decision:'decline'},refreshDashboard),'friend-quiet'));
    target.append(card);
  }
}
async function search(form){
  const results=content.querySelector('#friend-search-results'),status=content.querySelector('#friends-status'),q=form.elements.query.value.trim();
  if(!q){status.textContent='Enter a nickname or player ID.';return;}status.textContent='Searching…';
  try{
    const data=await api('friends/search?q='+encodeURIComponent(q));results.replaceChildren();
    if(!data.players.length)results.append(notice('No player found. Try the full nickname or player ID.'));
    for(const person of data.players){
      const card=make('div','friend-row');card.append(avatar(person.id));
      const copy=make('div','friend-row-copy');copy.append(make('strong','',person.username),make('small','',`ID ${person.publicId}`));card.append(copy);
      if(person.status==='accepted'){const link=make('a','friend-action','Message');link.href=`#friends/${person.publicId}`;card.append(link);}
      else if(person.status==='pending')card.append(make('span','friend-pending',person.requesterId===data.self?.id?'Request Sent':'Incoming Request'));
      else card.append(action('Add Friend',button=>mutate(button,'friends/requests',{userId:person.id},()=>{status.textContent='Friend request sent.';button.textContent='Sent';button.disabled=true;})));
      results.append(card);
    }
    status.textContent='';
  }catch(error){status.textContent=error.message;}
}
async function renderDashboard(id){
  content.replaceChildren(heading('Friends & Messages','Search by nickname or player ID to stay close to friends.'));
  const refresh=action('Refresh Friends & Invites',()=>refreshDashboard(true),'friend-quiet friends-refresh');content.append(refresh);
  const searchPanel=make('section','friends-panel');searchPanel.append(make('h2','','Find Friends'));
  const form=make('form','friend-search');form.innerHTML='<label for="friend-query">Player Nickname or ID</label><div><input id="friend-query" name="query" maxlength="20" autocomplete="off" placeholder="e.g. Nova or 58321"><button type="submit">Search Players</button></div>';
  form.querySelector('input').placeholder='e.g. Nova or 58321';form.addEventListener('submit',event=>{event.preventDefault();search(form);});searchPanel.append(form);
  const results=make('div','friend-search-results');results.id='friend-search-results';searchPanel.append(results);content.append(searchPanel);
  const invitePanel=make('section','friends-panel');invitePanel.append(make('h2','','PK Invites'));const inviteList=make('div','friend-list');invitePanel.append(inviteList);content.append(invitePanel);
  const pendingPanel=make('section','friends-panel');pendingPanel.append(make('h2','','Incoming Requests'));const incoming=make('div','friend-list');pendingPanel.append(incoming);content.append(pendingPanel);
  const outgoingPanel=make('section','friends-panel');outgoingPanel.append(make('h2','','Sent Requests'));const outgoing=make('div','friend-list');outgoingPanel.append(outgoing);content.append(outgoingPanel);
  const friendsPanel=make('section','friends-panel');friendsPanel.append(make('h2','','My Friends'));const friendsList=make('div','friend-list');friendsPanel.append(friendsList);content.append(friendsPanel);
  const status=make('p','friends-status','');status.id='friends-status';status.setAttribute('role','status');content.append(status);
  const signatures=new Map();
  function updateList(key,target,items,draw){const signature=JSON.stringify(items);if(signatures.get(key)===signature)return;signatures.set(key,signature);draw(target,items);}
  refreshDashboard=async(manual=false)=>{
    refresh.disabled=true;if(manual)status.textContent='Refreshing…';
    try{
      const [friends,invites]=await Promise.all([api('friends'),api('pk/invites')]);if(id!==currentRoute)return;
      updateList('invites',inviteList,invites.incoming,renderInvites);
      updateList('incoming',incoming,friends.incoming,(target,items)=>renderPeople(target,items,'incoming'));
      updateList('outgoing',outgoing,friends.outgoing,(target,items)=>renderPeople(target,items,'outgoing'));
      updateList('friends',friendsList,friends.friends,(target,items)=>renderPeople(target,items,'friend'));
      pendingPanel.hidden=!friends.incoming.length;outgoingPanel.hidden=!friends.outgoing.length;
      setBadge(friends.unread+friends.incoming.length+invites.incoming.length);
      status.textContent=manual?'Friends and invites updated.':'';
    }catch(error){if(id===currentRoute)status.textContent=error.message;}
    finally{if(id===currentRoute)refresh.disabled=false;}
  };
  await refreshDashboard();
}
function messageNode(message,selfId){
  const own=message.senderId===selfId,bubble=make('div','friend-message'+(own?' is-own':''));bubble.dataset.messageId=String(message.id);
  bubble.append(make('p','',message.body),make('time','',beijingTime(message.createdAt,'clock')));return bubble;
}
function appendMessages(messages,selfId){
  const list=content.querySelector('#friend-messages');if(!list)return;const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<100;
  for(const message of messages){if(shownMessages.has(message.id))continue;shownMessages.add(message.id);lastMessageId=Math.max(lastMessageId,message.id);list.append(messageNode(message,selfId));}
  if(nearBottom||messages.length&&shownMessages.size===messages.length)list.scrollTop=list.scrollHeight;
}
async function pollChat(peerId,selfId,id){
  if(id!==currentRoute||page.hidden||!content.querySelector('#friend-messages'))return;
  try{const data=await api(`friends/${peerId}/messages?after=${lastMessageId}`);if(id!==currentRoute)return;appendMessages(data.messages,selfId);if(data.messages.length)refreshSummary();}catch{}
}
async function renderChat(peerId,id){
  content.replaceChildren(notice('Opening conversation…'));let friends;
  try{friends=await api('friends');}catch(error){if(id===currentRoute)content.replaceChildren(notice(error.message));return;}
  if(id!==currentRoute)return;
  const peer=friends.friends.find(item=>item.publicId===peerId||item.id===peerId);
  if(!peer){content.replaceChildren(notice('This player is not on your friends list.'));return;}
  peerId=peer.id;
  content.replaceChildren();
  const back=make('a','forum-back','← Back to Friends');back.href='#friends';content.append(back);
  const panel=make('section','friend-chat');const head=make('div','friend-chat-head');head.append(avatar(peer.id));
  const label=make('div','');label.append(make('h1','',peer.note||peer.username),make('span','',`${peer.note?peer.username+' · ':''}ID ${peer.publicId} · ${peer.online?'Online':'Offline'}`));head.append(label);panel.append(head);
  const messages=make('div','friend-messages');messages.id='friend-messages';messages.setAttribute('aria-label',`Direct messages with ${peer.username}`);panel.append(messages);
  const form=make('form','friend-compose');form.innerHTML='<label for="friend-message-body">Send a Message</label><div><textarea id="friend-message-body" name="body" maxlength="1000" rows="2" placeholder="Write something…"></textarea><button type="submit">Send</button></div><p role="status"></p>';
  form.querySelector('label').textContent='Send a message · Enter to send, Shift + Enter for a new line';
  form.querySelector('textarea').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&event.keyCode!==229){event.preventDefault();form.requestSubmit();}});
  form.addEventListener('submit',async event=>{event.preventDefault();const body=form.elements.body.value.trim(),button=form.querySelector('button'),status=form.querySelector('[role=status]');if(!body)return;button.disabled=true;try{const data=await api(`friends/${peerId}/messages`,{method:'POST',body:{body}});appendMessages([data.message],friends.self.id);form.reset();status.textContent='';form.elements.body.focus();}catch(error){status.textContent=error.message;}finally{button.disabled=false;}});
  panel.append(form);content.append(panel);shownMessages=new Set();lastMessageId=0;
  try{const data=await api(`friends/${peerId}/messages`);if(id!==currentRoute)return;appendMessages(data.messages,friends.self.id);messages.scrollTop=messages.scrollHeight;refreshSummary();}
  catch(error){if(id===currentRoute)messages.append(notice(error.message));return;}
  chatTimer=setInterval(()=>pollChat(peerId,friends.self.id,id),3000);
}
function renderRoute(){
  clearInterval(chatTimer);chatTimer=0;const route=/^friends(?:\/(\d+))?$/.exec(location.hash.slice(1)),id=++currentRoute;page.hidden=!route;
  if(!route)return;
  document.querySelector('#lobby').hidden=true;document.querySelector('#game-screen').hidden=true;document.querySelector('#club-page').hidden=true;
  content.replaceChildren();
  if(!token()){content.append(heading('Friends & Messages','Sign in to add friends, chat and send PK invites.'));const link=make('a','friend-action','Sign In / Sign Up →');link.href='#account';content.append(link);setBadge(0);return;}
  if(route[1])renderChat(Number(route[1]),id);else renderDashboard(id);
  refreshSummary();
}
window.addEventListener('hashchange',renderRoute);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSummary();});
summaryTimer=setInterval(refreshSummary,8000);
renderRoute();
