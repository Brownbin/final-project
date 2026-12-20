import { communityRequest } from './community-transport.js';
import { iconSvg } from './icons.js';
import { beijingTime } from './beijing-time.js';

const games = { tap:'Starport Tap', merge:'Nebula Merge', flap:'Starwing Flight', puzzle:'Stellar 2048', aim:'Orbit Aim' };
const routes = new Set(['suggestions','discussion','qa','rules','leaderboard','notifications','account','profile','history','achievements']);
const titleNames={apprentice:'Star Rookie',first_win:'First Victory',three_wins:'Hat Trick',sharp_eye:'Dead Eye',ten_wins:'Seasoned Winner',fifty_wins:'Star Champion',five_matches:'Momentum',all_games:'All-Rounder',first_post:'First Signal',ideas_five:'Idea Maker',friend_three:'Constellation Builder'};
const titleDescriptions={apprentice:'Join Stellafolk to unlock this title.',first_win:'Win your first Quick Match.',three_wins:'Win 3 Quick Match games in a row.',sharp_eye:'Land at least 10 hits with 90% accuracy in solo aim training.',ten_wins:'Win 10 Quick Match games in total.',fifty_wins:'Win 50 Quick Match games in total.',five_matches:'Complete 5 Quick Match games.',all_games:'Submit a score in all five games.',first_post:'Publish your first post in the community.',ideas_five:'Receive 5 likes from others on your feedback ideas.',friend_three:'Make 3 friends.'};
const $ = selector => document.querySelector(selector);
const el = (tag,className,text) => { const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node; };
const makeButton = (label,onClick,className='') => { const node=el('button',className,label);node.type='button';node.addEventListener('click',onClick);return node; };
const page = el('main','club-page'); page.id='club-page';page.hidden=true;
page.innerHTML=`<nav class="club-breadcrumb" aria-label="Breadcrumb"><a href="#games">← Game Lobby</a><span id="club-location"></span></nav><div id="club-content"></div>`;
$('#game-screen').before(page);
const notificationLink=$('#notification-link');const notificationBadge=$('#notification-badge');
const rankLink=el('a','game-rank-link','View Game Leaderboard ↗');rankLink.href='#leaderboard';$('#game-screen .play-footer').before(rankLink);
let token='';try{token=localStorage.getItem('sweetfrog-session')||'';}catch{}
let user=null,rankGame='match',returnTo='games',avatarVersion=0;
window.addEventListener('sweetfrog:login-return',event=>{if(typeof event.detail==='string'&&/^pk(?:\/[A-HJ-NP-Z2-9]{6})?$/.test(event.detail))returnTo=event.detail;});
const friendlyError=error=>error.message||'Unable to reach the server. Please try again.';
async function request(path,options={}){
  return communityRequest(path,options,token);
}
async function refreshSession(){if(!token){user=null;return;}try{user=(await request('/api/session')).user;if(!user)clearSession();}catch{user=null;}}
function clearSession(){token='';user=null;try{localStorage.removeItem('sweetfrog-session');}catch{}}
function avatarUrl(id){return id?`/api/avatars/${id}${user?.id===id?`?v=${avatarVersion}`:''}`:'./assets/player-avatar.svg';}
function memberAvatar(id,name,className='club-avatar'){const img=el('img',className);img.src=avatarUrl(id);img.alt=name?`${name} avatar`:'Player avatar';img.loading='lazy';img.onerror=()=>{img.onerror=null;img.src='./assets/player-avatar.svg';};return img;}
function syncAdminLink(){const chip=$('#account-chip');if(!chip)return;chip.href='#profile';const name=$('#account-menu-name');if(user){chip.replaceChildren(memberAvatar(user.id,'','account-chip-avatar'),el('span','sf-sr-only',user.username));chip.classList.add('signed-in');chip.setAttribute('aria-label',`Account menu: ${user.username}`);if(name)name.textContent=user.username;}else{const symbol=el('span','account-chip-symbol');symbol.innerHTML=iconSvg('user');chip.replaceChildren(symbol);chip.classList.remove('signed-in');chip.setAttribute('aria-label','Log in');if(name)name.textContent='Guest';}const admin=$('.account-admin-link');if(admin)admin.hidden=user?.role!=='admin';if(!user)setNotificationBadge(0);}
function setNotificationBadge(count){if(notificationBadge){notificationBadge.hidden=!count;notificationBadge.textContent=count>99?'99+':String(count);}if(notificationLink)notificationLink.setAttribute('aria-label',count?`Notifications, ${count} unread`:'Notifications');}
async function refreshNotifications(){if(!user){setNotificationBadge(0);return;}try{const data=await request('/api/notifications');setNotificationBadge(data.unread);}catch{}}
setInterval(()=>{if(!document.hidden)refreshNotifications();},15000);
async function logoutAccount(){try{await request('/api/logout',{method:'POST'});}catch{}clearSession();syncAdminLink();window.location.href='./index.html';}
window.addEventListener('sweetfrog:logout',logoutAccount);
function saveSession(data){token=data.token;user=data.user;try{localStorage.setItem('sweetfrog-session',token);}catch{}syncAdminLink();refreshNotifications();}
function heading(eyebrow,title,description){const wrap=el('div','club-heading');wrap.innerHTML=`<span class="eyebrow"></span><h1></h1><p></p>`;wrap.querySelector('.eyebrow').textContent=eyebrow;wrap.querySelector('h1').textContent=title;wrap.querySelector('p').textContent=description;return wrap;}
function notice(message){return el('p','club-notice',message);}
function time(value){return beijingTime(value);}
function gate(message){const wrap=el('div','club-gate');wrap.append(el('p','',message));const link=el('a','club-action','Go to Stellafolk Sign In ↗');link.href='./index.html';wrap.append(link);return wrap;}
function form(label,max,submit,after){const node=el('form','club-form');node.innerHTML=`<label>Title<input name="title" required></label><label>Content<textarea name="body" required rows="4"></textarea></label><button type="submit"></button><p class="club-form-status" role="status"></p>`;node.querySelector('[name=title]').maxLength=80;node.querySelector('[name=body]').maxLength=max;node.querySelector('button').textContent=label;node.addEventListener('submit',async event=>{event.preventDefault();const button=node.querySelector('button'),status=node.querySelector('[role=status]');button.disabled=true;status.textContent='Publishing…';try{const result=await submit({title:node.elements.title.value.trim(),body:node.elements.body.value.trim()});node.reset();status.textContent='Published!';if(after)after(result);else await renderCurrent();}catch(error){status.textContent=friendlyError(error);}finally{button.disabled=false;}});return node;}
function cardHead(item){const head=el('div','club-card-head');head.append(memberAvatar(item.userId,item.username),el('strong','',item.username),el('time','',time(item.createdAt)));return head;}
function postMeta(item){const meta=el('div','forum-meta');meta.append(memberAvatar(item.userId,item.username),el('strong','',item.username),el('time','',time(item.createdAt)));return meta;}
function sectionTop(content,type){
  let eyebrow='STAR FORUM',title='Discussions',copy='Trade tips, share discoveries, and start a conversation with the Stellafolk community.';
  if(type==='suggestions'){eyebrow='SITE FEEDBACK';title='Site Feedback';copy='Share ideas for improving Stellafolk and vote for the changes you want to see.';}
  if(type==='qa'){eyebrow='COMMUNITY HELP DESK';title='Q&A';copy='Ask the community, browse quick answers, and help other stargazers.';}
  if(type==='rules'){eyebrow='COMMUNITY GUIDELINES';title='Rules & Safety';copy='A clear, kind, and safe place for everyone exploring the universe.';}
  content.append(heading(eyebrow,title,copy));
}
function compose(content,type){
  const isIdea=type==='suggestions',isQa=type==='qa';
  const action=isIdea?'Post Feedback ↗':isQa?'Post Question ↗':'Post Discussion ↗';
  const back=el('a','forum-back',isIdea?'← Back to Site Feedback':isQa?'← Back to Q&A':'← Back to Discussions');
  back.href=isIdea?'#suggestions':isQa?'#community/q-a':'#discussion';content.append(back);
  const panel=el('section','forum-compose');
  const top=el('div','forum-compose-head');const symbol=el('div','forum-compose-symbol');symbol.innerHTML=iconSvg(isIdea?'sparkle':isQa?'target':'topic');top.append(symbol,el('div','forum-compose-copy'));
  top.lastChild.append(el('strong','',isIdea?'Submit Feedback':isQa?'Ask a Question':'Start a Discussion'),el('p','',isIdea?'Tell us what could make Stellafolk better.':isQa?'Give enough detail so other stargazers can help.':'Share an idea and invite the community to respond.'));
  panel.append(top);
  if(user){
    const maxLength=isIdea?500:isQa?1950:2000;
    const editor=form(action+' ↗',maxLength,data=>{if(isQa)data={...data,body:'[[QA]]\n'+data.body};return request(isIdea?'/api/suggestions':'/api/topics',{method:'POST',body:JSON.stringify(data)});},result=>{location.hash=isIdea?'suggestions/'+result.id:isQa?'community/q-a/'+result.id:'discussion/'+result.id;});
    editor.querySelector('[name=title]').placeholder=isIdea?'Summarize your idea':isQa?'What do you need help with?':'Give your discussion a title';
    editor.querySelector('[name=body]').placeholder=isIdea?'What should we improve?':isQa?'Describe the question, what you tried, and what you want to know…':'Share your thoughts and invite replies…';
    panel.append(editor);
  }else panel.append(gate(isIdea?'Sign in to submit feedback and vote.':isQa?'Sign in to ask a question and reply.':'Sign in to start a discussion and reply.'));
  content.append(panel);
}
function composePage(content,type){
  const isIdea=type==='suggestions',isQa=type==='qa';
  if(isIdea)content.append(heading('SHARE AN IDEA','Submit Feedback','Help us make Stellafolk better, one clear idea at a time.'));
  else if(isQa)content.append(heading('ASK THE COMMUNITY','Ask a Question','Write a clear question and invite other stargazers to help.'));
  else content.append(heading('START A DISCUSSION','Start a Discussion','Share a discovery, ask for opinions, or open a new conversation.'));
  compose(content,type);
}
function listAction(type){
  const isIdea=type==='suggestions',isQa=type==='qa';
  const action=el('a','forum-create-action',isIdea?'Share Feedback ↗':isQa?'Ask a Question ↗':'Start a Discussion ↗');
  action.href=isIdea?'#suggestions/new':isQa?'#community/q-a/new':'#discussion/new';
  return action;
}
function voteButton(item){
  const vote=makeButton(`▲ ${item.votes}`,async()=>{
    if(!user){window.location.href='./index.html';return;}
    vote.disabled=true;
    try{const data=await request(`/api/suggestions/${item.id}/vote`,{method:'POST'});if(data.added){item.votes++;item.voted=1;vote.textContent=`▲ ${item.votes}`;vote.title='You already liked this.';}else vote.title='You already liked this.';}
    catch(error){vote.disabled=false;vote.title=friendlyError(error);return;}
  },'vote-button');
  vote.disabled=Boolean(item.voted);vote.setAttribute('aria-label',`Like “${item.title}”, currently ${item.votes} likes`);
  if(item.voted)vote.title='You already liked this.';return vote;
}
function withoutQaMarker(value){return String(value||'').replace(/^\[\[QA\]\]\s*/,'');}
async function suggestions(content){
  sectionTop(content,'suggestions');
  const bar=el('div','forum-list-bar');const label=el('div','forum-list-label');label.append(el('h2','','Feedback Board'),el('span','','Sorted by votes'));bar.append(label,listAction('suggestions'));content.append(bar);
  const list=el('div','club-list idea-list');content.append(list);list.append(notice('Loading feedback…'));
  try{const {items}=await request('/api/suggestions');list.replaceChildren();if(!items.length)list.append(notice('No feedback yet. Share the first idea.'));
    for(const item of items){const card=el('article','club-card idea-card');const body=el('div','club-card-content');const link=el('a','forum-title',item.title);link.href='#suggestions/'+item.id;body.append(postMeta(item),link,el('p','forum-excerpt',item.body));const footer=el('div','forum-row-footer');footer.append(el('span','','Feedback · '+time(item.createdAt)),el('a','forum-open','Open feedback →'));footer.lastChild.href=link.href;body.append(footer);card.append(voteButton(item),body);list.append(card);}
  }catch(error){list.replaceChildren(notice(friendlyError(error)));}
}
async function discussion(content){
  sectionTop(content,'discussion');
  const bar=el('div','forum-list-bar');const label=el('div','forum-list-label');label.append(el('h2','','Latest Discussions'),el('span','','Newest first'));bar.append(label,listAction('discussion'));content.append(bar);
  const list=el('div','club-list forum-list');content.append(list);list.append(notice('Loading discussions…'));
  try{const {items}=await request('/api/topics');const posts=items.filter(item=>!String(item.body||'').startsWith('[[QA]]'));list.replaceChildren();if(!posts.length)list.append(notice('No discussions yet. Start the first one.'));
    for(const item of posts){const card=el('article','club-card topic-card');const body=el('div','club-card-content');const link=el('a','forum-title',item.title);link.href='#discussion/'+item.id;body.append(postMeta(item),link,el('p','forum-excerpt',withoutQaMarker(item.body)));const footer=el('div','forum-row-footer');footer.append(el('span','forum-reply-count',item.replyCount+' replies'),el('a','forum-open','Open discussion →'));footer.lastChild.href=link.href;body.append(footer);card.append(body);list.append(card);}
  }catch(error){list.replaceChildren(notice(friendlyError(error)));}
}
async function suggestionDetail(content,id){
  sectionTop(content,'suggestions');const back=el('a','forum-back','← Back to Site Feedback');back.href='#suggestions';content.append(back);
  const container=el('div','forum-detail-wrap');content.append(container);container.append(notice('Loading feedback…'));
  try{const {item}=await request('/api/suggestions/'+id);container.replaceChildren();const card=el('article','club-card forum-detail');const body=el('div','club-card-content');body.append(postMeta(item),el('h2','forum-detail-title',item.title),el('p','forum-detail-body',item.body));card.append(voteButton(item),body);container.append(card);}
  catch(error){container.replaceChildren(notice(friendlyError(error)));}
}
function replyRow(reply){const row=el('article','club-reply');row.append(postMeta(reply),el('p','',reply.body));return row;}
async function renderTopicDetail(content,id,type='discussion'){
  const isQa=type==='qa';
  sectionTop(content,type);const back=el('a','forum-back',isQa?'← Back to Q&A':'← Back to Discussions');back.href=isQa?'#community/q-a':'#discussion';content.append(back);
  const container=el('div','forum-detail-wrap');content.append(container);container.append(notice('Loading conversation…'));
  try{const {item}=await request('/api/topics/'+id);container.replaceChildren();const card=el('article','club-card forum-detail');const body=el('div','club-card-content');body.append(postMeta(item),el('h2','forum-detail-title',item.title),el('p','forum-detail-body',withoutQaMarker(item.body)));card.append(body);container.append(card);
    const section=el('section','forum-replies-section');const header=el('div','forum-list-bar');const title=el('h2','',`Replies · ${item.replyCount}`);header.append(title);section.append(header);const replies=el('div','club-replies');section.append(replies);container.append(section);
    async function reloadReplies(){replies.replaceChildren(notice('Loading replies…'));try{const data=await request(`/api/topics/${id}/replies`);replies.replaceChildren();title.textContent=`Replies · ${data.items.length}`;if(!data.items.length)replies.append(notice('No replies yet. Start the conversation.'));for(const reply of data.items)replies.append(replyRow(reply));}catch(error){replies.replaceChildren(notice(friendlyError(error)));}}
    await reloadReplies();
    if(user){const replyForm=el('form','club-reply-form');const label=el('label','','Your reply');const field=el('textarea');field.required=true;field.maxLength=1000;field.rows=3;field.placeholder='Write your reply…';label.append(field);const send=el('button','','Post Reply');send.type='submit';const status=el('p','club-form-status');status.setAttribute('role','status');replyForm.append(label,send,status);replyForm.addEventListener('submit',async event=>{event.preventDefault();send.disabled=true;status.textContent='Posting…';try{await request(`/api/topics/${id}/replies`,{method:'POST',body:JSON.stringify({body:field.value.trim()})});field.value='';status.textContent='Reply posted';await reloadReplies();}catch(error){status.textContent=friendlyError(error);}finally{send.disabled=false;}});section.append(replyForm);}else section.append(gate('Sign in to join the conversation.'));
  }catch(error){container.replaceChildren(notice(friendlyError(error)));}
}
async function topicDetail(content,id){await renderTopicDetail(content,id,'discussion');}
async function qaDetail(content,id){await renderTopicDetail(content,id,'qa');}
function makeFaqItem(question,answer,linkText,linkHref){
  const details=el('details','community-faq');const summary=el('summary','',question);const body=el('div','community-faq__body');body.append(el('p','',answer));if(linkText){const link=el('a','community-faq__link',linkText);link.href=linkHref;body.append(link);}details.append(summary,body);return details;
}
async function qaPage(content){
  sectionTop(content,'qa');
  const quickHead=el('div','community-block-head');quickHead.append(el('h2','','Quick Answers'),el('span','','Common questions'));content.append(quickHead);
  const faqList=el('div','community-faq-list');
  faqList.append(
    makeFaqItem('How do I start playing?','Open Lobby and choose any of the five games. The Level Directory keeps every current game in one place.','Open Level Directory →','#games'),
    makeFaqItem('How do titles and achievements work?','Play games, finish quick matches, join discussions and share ideas to unlock titles. Your recent journey and unlocked titles live under your account.','Open My Journey →','#achievements'),
    makeFaqItem('Where do Daily Briefing and Sky Calendar get their data?','Daily Briefing fetches NASA’s public RSS feed and converts times to your local timezone. Sky Calendar combines NASA meteor and eclipse dates with local astronomical calculations.','Open Sky Calendar →','#sky-calendar'),
    makeFaqItem('Can I use the site without a VPN?','Sky Calendar and its event details run fully inside Stellafolk. Daily Briefing links to NASA unless content is cached; if NASA is unreachable, the most recent snapshot remains available.')
  );content.append(faqList);
  const bar=el('div','forum-list-bar');const label=el('div','forum-list-label');label.append(el('h2','','Community Questions'),el('span','','Recent questions'));bar.append(label,listAction('qa'));content.append(bar);
  const list=el('div','club-list forum-list qa-list');content.append(list);list.append(notice('Loading questions…'));
  try{const {items}=await request('/api/topics');const questions=items.filter(item=>String(item.body||'').startsWith('[[QA]]'));list.replaceChildren();if(!questions.length)list.append(notice('No community questions yet. Ask the first one.'));
    for(const item of questions){const card=el('article','club-card topic-card');const body=el('div','club-card-content');const link=el('a','forum-title',item.title);link.href='#community/q-a/'+item.id;body.append(postMeta(item),link,el('p','forum-excerpt',withoutQaMarker(item.body)));const footer=el('div','forum-row-footer');footer.append(el('span','forum-reply-count',item.replyCount+' replies'),el('a','forum-open','Open question →'));footer.lastChild.href=link.href;body.append(footer);card.append(body);list.append(card);}
  }catch(error){list.replaceChildren(notice(friendlyError(error)));}
}
function rulesPage(content){
  sectionTop(content,'rules');
  const principles=el('div','community-principles');
  const entries=[
    ['01','Be kind and curious','Treat every stargazer with respect. Disagree with ideas, never attack people.'],
    ['02','Share safely','Protect personal information and never pressure anyone to share contact details or location.'],
    ['03','Keep it useful','Keep questions, discussions and feedback on topic, specific and free of spam.'],
    ['04','Report concerns','Use reports and blocking when something feels unsafe. Moderators review every report.']
  ];
  for(const [number,title,copy] of entries){const item=el('article','community-principle');item.append(el('span','community-principle__number',number),el('h3','',title),el('p','',copy));principles.append(item);}content.append(principles);
  const grid=el('div','community-rules-grid');
  const sections=[
    ['Community Rules',[
      'No harassment, hate speech, threats, bullying or targeted abuse.',
      'No spam, scams, malware, deceptive links or repeated promotional posts.',
      'No impersonation, fake accounts or attempts to bypass moderation.',
      'Keep discussion constructive. Do not derail threads or flood replies.',
      'Respect copyright and always credit the source of images and text.'
    ]],
    ['Privacy & Minors',[
      'Never post your own or another person’s private information, home address, school or personal contact details.',
      'If you are a minor, get permission from a parent or guardian before creating an account or joining community features.',
      'Never ask minors for private information, photos or private conversations.',
      'Report any contact, grooming attempt or suspicious request immediately.'
    ]],
    ['Reporting, Blocking & Appeals',[
      'Use the report and block tools when available, and contact the site team through Site Feedback for urgent concerns.',
      'Reports are reviewed for context. Misuse of reporting tools is also against the rules.',
      'Enforcement can include content removal, a warning, feature restrictions or account suspension.',
      'If you believe a moderation decision was made in error, use Site Feedback to request a review.'
    ]],
    ['Content, Sources & Attribution',[
      'Cite NASA, observatory or news sources when sharing space facts and images.',
      'Do not upload illegal content, private material or copyrighted work you do not have permission to share.',
      'Sky Calendar and Daily Briefing are educational tools. Always follow local safety guidance when observing.',
      'For immediate danger, contact local emergency services rather than relying on site moderators.'
    ]]
  ];
  for(const [title,points] of sections){const card=el('section','community-rule-section');card.append(el('h2','',title));const list=el('ul');for(const point of points)list.append(el('li','',point));card.append(list);grid.append(card);}content.append(grid);
  const note=el('div','community-rules-note');note.append(el('strong','','How enforcement works'),el('p','','Reports are reviewed by moderators. We may remove content, warn accounts, restrict features or suspend accounts to protect the community.'));content.append(note);
  const actions=el('div','community-rule-actions');for(const [label,href] of [['Ask a Question','#community/q-a'],['Browse Discussions','#discussion'],['Share Feedback','#suggestions/new']]){const link=el('a','community-rule-button',label+' →');link.href=href;actions.append(link);}content.append(actions);
}
async function leaderboard(content){
  content.append(heading('HIGH SCORE CLUB','Leaderboard','Quick Match wins come first, followed by high scores across all five games. Guests can browse; signed-in players can record scores.'));
  const tabs=el('div','club-tabs');for(const [game,label] of Object.entries({match:'Quick Match Wins',...games})){const tab=makeButton(label,()=>{rankGame=game;renderCurrent();},'club-tab');tab.classList.toggle('selected',game===rankGame);tab.setAttribute('aria-pressed',String(game===rankGame));tabs.append(tab);}content.append(tabs);
  const list=el('ol','club-ranks');content.append(list);list.append(notice('Loading scores…'));
  try{const data=await request(`/api/leaderboards/${rankGame}`);list.replaceChildren();if(!data.entries.length)list.append(notice('No players are on the board yet. Be the first to claim the top spot.'));
    for(const entry of data.entries){const item=el('li','club-rank');item.append(el('span','club-rank-num',String(entry.rank).padStart(2,'0')),memberAvatar(entry.userId,entry.username,'club-rank-avatar'),el('span','club-rank-name',entry.username),el('strong','club-rank-score',rankGame==='match'?`${entry.score} wins`:`${entry.score} pts`));list.append(item);}
    content.append(el('div','club-my-rank',user?(data.self?`Your rank: #${data.self.rank} · ${data.self.score} ${rankGame==='match'?'wins':'pts'}`:rankGame==='match'?'No Quick Match wins yet. Win a match to enter the leaderboard.':'You are not on this game board yet. Finish a game to submit automatically.'):'Guests can browse the board. Sign in to appear on it.'));
  }catch(error){list.replaceChildren(notice(friendlyError(error)));}
}
async function prepareAvatar(file){
  if(file.size>8*1024*1024)throw Error('Choose an image smaller than 8 MB.');
  const url=URL.createObjectURL(file);
  try{
    const source=new Image();source.src=url;await source.decode();
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=160;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('This browser cannot process the image.');
    const side=Math.min(source.naturalWidth,source.naturalHeight);
    ctx.drawImage(source,(source.naturalWidth-side)/2,(source.naturalHeight-side)/2,side,side,0,0,160,160);
    let data=canvas.toDataURL('image/webp',.8);
    if(!data.startsWith('data:image/webp'))data=canvas.toDataURL('image/jpeg',.8);
    if(data.length>70000)data=canvas.toDataURL(data.startsWith('data:image/webp')?'image/webp':'image/jpeg',.58);
    if(data.length>70000)throw Error('The processed avatar is still too large. Try another image.');
    return data;
  }finally{URL.revokeObjectURL(url);}
}
async function notifications(content){
  content.append(heading('STAR MAIL','Notifications','Replies, feedback likes and friend requests all live here.'));
  if(!user){content.append(gate('Sign in to view notifications.'));return;}
  const list=el('div','notification-list');content.append(list);
  try{
    const data=await request('/api/notifications');setNotificationBadge(data.unread);
    if(!data.items.length)list.append(notice('No new notifications. Head over to the community.'));
    for(const item of data.items){
      const card=el('a','notification-item'+(item.readAt?'':' is-unread'));
      const detail=item.kind==='reply'?['replied to your post',`#discussion/${item.targetId}`]:item.kind==='vote'?['liked your feedback',`#suggestions/${item.targetId}`]:['sent you a friend request','#friends'];
      card.href=detail[1];card.append(el('strong','',item.actorName+' '+detail[0]),el('time','',beijingTime(item.createdAt,'full')),el('span','','View →'));list.append(card);
    }
    if(data.unread){await request('/api/notifications',{method:'POST'});setNotificationBadge(0);}
  }catch(error){list.append(notice(friendlyError(error)));}
}
function profileBack(content){const back=el('a','forum-back','← Back to Profile');back.href='#profile';content.append(back);}
function historyRow(item){const row=el('div','profile-history-row');row.append(memberAvatar(item.opponentId,item.opponentName,'profile-history-avatar'));const detail=el('div','profile-history-detail');detail.append(el('strong','',`${games[item.game]||'Unknown Game'} · ${item.opponentName}`),el('time','',beijingTime(item.finishedAt,'full')));row.append(detail,el('span','profile-history-score',`${item.ownScore??'—'} : ${item.opponentScore??'—'}`),el('b','profile-history-result '+item.result,{win:'Win',loss:'Loss',draw:'Draw'}[item.result]));return row;}
async function historySection(content,preview=false){
  const panel=el('section','profile-panel profile-history');panel.append(el('span','profile-section-kicker','MATCH HISTORY'),el('h2','',preview?'Recent Matches':'Match History'),el('p','profile-section-copy',preview?'Your latest three online matches at a glance.':'Review completed online matches in chronological order.'));
  const list=el('div','profile-history-list');panel.append(list);content.append(panel);let offset=0;
  const more=makeButton('Load More Matches',()=>load(),'profile-more-button');
  async function load(){more.disabled=true;try{const data=await request(`/api/match/history?limit=${preview?3:20}&offset=${offset}`);if(!offset&&!data.items.length)list.append(notice('No online matches yet. Play a game to start your history.'));for(const item of data.items)list.append(historyRow(item));offset+=data.items.length;more.hidden=!data.hasMore;}catch(error){panel.append(notice(friendlyError(error)));}finally{more.disabled=false;}}
  await load();if(preview){const link=el('a','profile-more-link','View All Matches →');link.href='#history';panel.append(link);}else panel.append(more);
}
async function titlesSection(content,preview=false){
  const panel=el('section','profile-panel profile-achievements');panel.append(el('span','profile-section-kicker','STAR TITLES'),el('h2','',preview?'Achievements & Titles':'All Achievements & Titles'),el('p','profile-section-copy','Complete challenges to unlock titles. Your selected title appears beside your avatar.'));
  const list=el('div','profile-title-list');panel.append(list);content.append(panel);
  try{const data=await request('/api/profile/titles');let entries=Object.entries(titleNames);if(preview)entries=entries.sort(([a],[b])=>Number(b===data.selected)-Number(a===data.selected)||Number(data.unlocked[b])-Number(data.unlocked[a])).slice(0,2);
    for(const [key,label] of entries){const unlocked=data.unlocked[key],card=el('div','profile-title-card'+(unlocked?'':' is-locked'));const copy=el('div','');copy.append(el('strong','',label),el('span','',titleDescriptions[key]));const button=makeButton(key===data.selected?'Equipped':unlocked?'Equip Title':'Locked',async()=>{button.disabled=true;button.classList.add('is-loading');try{const result=await request('/api/profile/titles',{method:'POST',body:JSON.stringify({key})});user.titleKey=result.titleKey;syncAdminLink();const current=$('.profile-current-title');if(current)current.textContent=label;list.querySelectorAll('button').forEach(item=>{item.textContent=item.dataset.unlocked==='true'?'Equip Title':'Locked';item.disabled=item.dataset.unlocked!=='true';});button.textContent='Equipped';button.disabled=true;}catch(error){panel.append(notice(friendlyError(error)));button.disabled=false;}finally{button.classList.remove('is-loading');}},'profile-title-button');button.dataset.unlocked=String(unlocked);button.disabled=!unlocked||key===data.selected;card.append(copy,button);list.append(card);}
  }catch(error){list.append(notice(friendlyError(error)));}
  if(preview){const link=el('a','profile-more-link','View All Achievements →');link.href='#achievements';panel.append(link);}
}
async function collectionPage(content,type){profileBack(content);if(!user){content.append(gate('Sign in to view your match history and achievements.'));return;}if(type==='history')await historySection(content);else await titlesSection(content);}
async function profile(content){
  content.append(heading('PLAYER PROFILE','Profile','Manage your account details, avatar, nickname and password.'));
  if(!user){content.append(gate('Sign in to view and manage your profile.'));return;}
  const overview=el('section','profile-overview account-card');
  overview.append(el('span','profile-eyebrow','PLAYER CARD'),el('h2','',user.username),el('span','profile-current-title',titleNames[user.titleKey]||titleNames.apprentice));
  const facts=el('dl','profile-facts');facts.append(el('dt','','Player ID'),el('dd','',String(user.publicId)),el('dt','','Account Role'),el('dd','',user.role==='admin'?'Admin':'Player'));
  overview.append(facts);content.append(overview);
  const friendsLink=el('a','profile-friends-link');friendsLink.href='#friends';friendsLink.innerHTML=iconSvg('people')+'<strong>Friends</strong><span class="profile-friends-count">Loading…</span><span id="profile-friends-badge" hidden></span><b>View Friends →</b>';overview.append(friendsLink);
  try{const data=await request('/api/friends');friendsLink.querySelector('.profile-friends-count').textContent=String(data.friends.length);const badge=friendsLink.querySelector('#profile-friends-badge'),count=data.unread+data.incoming.length;badge.hidden=!count;badge.textContent=`${count} messages / requests`;}catch{friendsLink.querySelector('.profile-friends-count').textContent='Open List';}
  const avatarPanel=el('section','profile-avatar-panel');
  const currentAvatar=memberAvatar(user.id,'','profile-avatar');
  const avatarControls=el('div','profile-avatar-controls');
  avatarControls.append(el('span','profile-section-kicker','AVATAR SETTINGS'),el('h2','','Update Your Avatar'),el('p','','PNG, JPG and WebP are supported. Preview first, then save.'));
  const avatarForm=el('form','profile-avatar-form');
  const picker=el('div','profile-file-picker');const fileInput=el('input','profile-file-input');fileInput.type='file';fileInput.id='profile-avatar-file';fileInput.accept='image/png,image/jpeg,image/webp';
  const avatarLabel=el('label','profile-file-trigger');avatarLabel.htmlFor=fileInput.id;avatarLabel.innerHTML=iconSvg('add')+'<span>Choose Image</span>';
  const fileName=el('span','profile-file-name','No image selected');picker.append(fileInput,avatarLabel,fileName);
  const actions=el('div','profile-avatar-actions');
  const saveAvatar=el('button','','Save Avatar');saveAvatar.type='submit';saveAvatar.disabled=true;
  let previewUrl='';const clearPreview=()=>{if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}};window.addEventListener('hashchange',clearPreview,{once:true});
  fileInput.addEventListener('change',()=>{clearPreview();const file=fileInput.files?.[0];fileName.textContent=file?file.name:'No image selected';saveAvatar.disabled=!file;avatarStatus.textContent='';if(file&&['image/png','image/jpeg','image/webp'].includes(file.type)){previewUrl=URL.createObjectURL(file);currentAvatar.src=previewUrl;}else currentAvatar.src=avatarUrl(user.id);});
  const resetAvatar=makeButton('Reset Avatar',async()=>{resetAvatar.disabled=true;avatarStatus.textContent='Resetting…';try{await request('/api/profile/avatar',{method:'POST',body:JSON.stringify({avatarData:null})});avatarVersion++;clearPreview();fileInput.value='';fileName.textContent='No image selected';saveAvatar.disabled=true;currentAvatar.src=avatarUrl(user.id);syncAdminLink();avatarStatus.textContent='Default avatar restored.';}catch(error){avatarStatus.textContent=friendlyError(error);}finally{resetAvatar.disabled=false;}},'profile-avatar-reset');
  const avatarStatus=el('p','profile-avatar-status');avatarStatus.setAttribute('role','status');
  actions.append(saveAvatar,resetAvatar);avatarForm.append(picker,actions,avatarStatus);
  avatarForm.addEventListener('submit',async event=>{event.preventDefault();const file=fileInput.files?.[0];if(!file){avatarStatus.textContent='Choose an image first.';return;}if(!['image/png','image/jpeg','image/webp'].includes(file.type)){avatarStatus.textContent='Choose a PNG, JPG or WebP image.';return;}saveAvatar.disabled=true;avatarStatus.textContent='Processing avatar…';try{const avatarData=await prepareAvatar(file);await request('/api/profile/avatar',{method:'POST',body:JSON.stringify({avatarData})});avatarVersion++;clearPreview();currentAvatar.src=avatarUrl(user.id);syncAdminLink();fileInput.value='';fileName.textContent='No image selected';avatarStatus.textContent='Avatar updated.';}catch(error){avatarStatus.textContent=friendlyError(error);saveAvatar.disabled=false;}});
  avatarControls.append(avatarForm);avatarPanel.append(currentAvatar,avatarControls);content.append(avatarPanel);
  try{const {profile}=await request('/api/profile');facts.append(el('dt','','Member Since'),el('dd','',beijingTime(profile.createdAt,'full')));}
  catch(error){overview.append(notice(friendlyError(error)));}
  const matchRecord=el('div','profile-match-record');matchRecord.append(el('h3','','Online Match Record'));
  const recordValues=el('div','profile-match-values');matchRecord.append(recordValues);overview.append(matchRecord);
  try{const {stats}=await request('/api/match/stats');for(const [label,value] of [['Wins',stats.wins],['Losses',stats.losses],['Draws',stats.draws],['Win Rate',`${stats.winRate}%`]]){const item=el('div','profile-match-value');item.append(el('strong','',String(value)),el('span','',label));recordValues.append(item);}}
  catch(error){matchRecord.append(notice(friendlyError(error)));}
  await historySection(content,true);
  await titlesSection(content,true);
  const settings=el('section','profile-settings');settings.append(el('span','profile-section-kicker','ACCOUNT SETTINGS'),el('h2','','Account & Security'),el('p','profile-settings-intro','Choose one item to update. Saving requires your current password.'));
  const tabs=el('div','profile-settings-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Account settings');
  const grid=el('div','profile-grid');settings.append(tabs,grid);content.append(settings);
  const nameForm=el('form','profile-panel');nameForm.innerHTML=`<h2>Change Username</h2><label>New Username<input name="username" autocomplete="username" minlength="3" maxlength="20" required></label><label>Current Password<input name="currentPassword" type="password" autocomplete="current-password" required></label><button type="submit">Save Username</button><p role="status"></p>`;
  nameForm.elements.username.value=user.username;
  nameForm.addEventListener('submit',async event=>{event.preventDefault();const button=nameForm.querySelector('button'),status=nameForm.querySelector('[role=status]');button.disabled=true;status.textContent='Saving…';try{const result=await request('/api/profile/username',{method:'POST',body:JSON.stringify({username:nameForm.elements.username.value.trim(),currentPassword:nameForm.elements.currentPassword.value})});user=result.user;nameForm.elements.currentPassword.value='';overview.querySelector('h2').textContent=user.username;syncAdminLink();status.textContent='Username updated.';}catch(error){status.textContent=friendlyError(error);}finally{button.disabled=false;}});nameForm.id='profile-name-panel';nameForm.setAttribute('role','tabpanel');grid.append(nameForm);
  const passForm=el('form','profile-panel profile-password-panel');passForm.innerHTML=`<h2>Change Password</h2><label>Current Password<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>New Password<input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><label>Confirm New Password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><button type="submit">Update Password</button><p role="status"></p>`;
  passForm.addEventListener('submit',async event=>{event.preventDefault();const button=passForm.querySelector('button'),status=passForm.querySelector('[role=status]');if(passForm.elements.newPassword.value!==passForm.elements.confirmPassword.value){status.textContent='The new passwords do not match.';return;}button.disabled=true;status.textContent='Updating…';try{await request('/api/profile/password',{method:'POST',body:JSON.stringify({currentPassword:passForm.elements.currentPassword.value,newPassword:passForm.elements.newPassword.value})});clearSession();syncAdminLink();window.location.href='./index.html';}catch(error){status.textContent=friendlyError(error);button.disabled=false;}});passForm.id='profile-password-panel';passForm.setAttribute('role','tabpanel');grid.append(passForm);
  const tabButtons=[['Username',nameForm],['Password',passForm]].map(([label,panel],index)=>{const button=makeButton(label,()=>selectTab(index),'profile-settings-tab');button.id=`profile-settings-tab-${index}`;button.setAttribute('role','tab');button.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',button.id);tabs.append(button);return button;});
  function selectTab(index){tabButtons.forEach((button,i)=>{const selected=i===index;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;[nameForm,passForm][i].hidden=!selected;});}
  tabs.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const current=tabButtons.indexOf(document.activeElement);const next=event.key==='Home'?0:event.key==='End'?tabButtons.length-1:(current+(event.key==='ArrowRight'?1:-1)+tabButtons.length)%tabButtons.length;selectTab(next);tabButtons[next].focus();});
  selectTab(0);
  content.append(makeButton('Log Out',async()=>{try{await request('/api/logout',{method:'POST'});}catch{}clearSession();syncAdminLink();window.location.href='./index.html';},'profile-logout'));
}
async function renderCurrent(){
  const route=location.hash.slice(1);
  const qaMatch=/^community\/q-a(?:\/(new|\d+))?$/.exec(route);
  const normalDetail=/^(suggestions|discussion)\/(new|\d+)$/.exec(route);
  const detail=qaMatch&&qaMatch[1]?['','qa',qaMatch[1]]:normalDetail;
  const base=qaMatch?'qa':route==='community/rules'?'rules':normalDetail?.[1]||route;
  const visible=routes.has(base);
  const communityMode=visible&&['suggestions','discussion','qa','rules'].includes(base);
  const competeMode=visible&&base==='leaderboard';
  const inboxMode=visible&&base==='notifications';
  const profileMode=visible&&['profile','history','achievements'].includes(base);
  page.hidden=!visible;
  page.classList.toggle('community-scope',communityMode);
  page.classList.toggle('compete-scope',competeMode);
  page.classList.toggle('inbox-scope',inboxMode);
  page.classList.toggle('profile-scope',profileMode);
  page.classList.toggle('collection-scope',visible&&['history','achievements'].includes(base));
  if(!visible)return;
  if(base==='account'){location.hash='profile';return;}
  $('#lobby').hidden=true;$('#game-screen').hidden=true;
  const content=el('div',communityMode?'community-panel':competeMode||profileMode||inboxMode?'compete-panel':'');content.id='club-content';$('#club-content').replaceWith(content);
  const labels={suggestions:'Site Feedback',discussion:'Discussions',qa:'Q&A',rules:'Rules & Safety',leaderboard:'Leaderboard',notifications:'Notifications',account:'Profile',profile:'Profile',history:'Match History',achievements:'Achievements'};
  $('#club-location').textContent=labels[base];
  document.querySelectorAll('[data-club-nav]').forEach(link=>link.classList.toggle('active',link.dataset.clubNav===base));
  if(detail){
    if(detail[2]==='new')composePage(content,base);
    else if(base==='suggestions')await suggestionDetail(content,detail[2]);
    else if(base==='qa')await qaDetail(content,detail[2]);
    else await topicDetail(content,detail[2]);
  }
  else if(base==='suggestions')await suggestions(content);
  else if(base==='discussion')await discussion(content);
  else if(base==='qa')await qaPage(content);
  else if(base==='rules')rulesPage(content);
  else if(base==='leaderboard')await leaderboard(content);
  else if(base==='notifications')await notifications(content);
  else if(base==='profile')await profile(content);
  else if(base==='history'||base==='achievements')await collectionPage(content,base);
}
window.addEventListener('hashchange',renderCurrent);
window.addEventListener('sweetfrog:finished',async event=>{if(!user)return;const {game,score,hits,shots}=event.detail;if(!games[game])return;try{await request(`/api/leaderboards/${game}`,{method:'POST',body:JSON.stringify({score,...(game==='aim'?{hits,shots}:{})})});}catch(error){console.warn('Score submission failed:',friendlyError(error));}});
await refreshSession();syncAdminLink();refreshNotifications();renderCurrent();
