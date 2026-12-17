import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const tmp = await mkdtemp(join(tmpdir(),'stellafolk-browser-'));
const dbPath = join(tmp,'qa.sqlite');
const dir = join(tmp,'edge-profile');
const edge = process.env.STELLA_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let app, browser, ws;
const delay = ms => new Promise(r=>setTimeout(r,ms));
async function wait(job,label) {
  for(let i=0;i<180;i++){const value=await job();if(value)return value;await delay(100);}
  throw Error('Timed out: '+label);
}
async function stop(proc){
  if(proc && proc.exitCode===null && proc.signalCode===null)await new Promise(resolve=>{proc.once('exit',resolve);proc.kill();});
}

try {
  app=spawn(process.execPath,['server/server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',SWEETFROG_DB:dbPath,SWEETFROG_ADMIN_USER:'',SWEETFROG_ADMIN_PASSWORD:''},windowsHide:true});
  app.stderr.pipe(process.stderr);
  const port=await new Promise((res,rej)=>{
    app.stdout.on('data', d=>{const m=/127[.]0[.]0[.]1:(\d+)/.exec(String(d));if(m)res(m[1]);});
    app.on('error',rej);app.on('exit',code=>rej(Error('App exited: '+code)));
  });
  const base='http://127.0.0.1:'+port;
  const req = async (route,data,token) => {
    const response=await fetch(base+'/api/'+route,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
    const output=await response.json();
    assert.ok(response.ok,JSON.stringify(output));return output;
  };
  const [host,friend]=await Promise.all(['browserHost','browserFriend'].map(username=>req('register',{username,password:'browser123'})));
  browser=spawn(edge,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{windowsHide:true,stdio:'ignore'});
  let browserError;
  browser.on('error',error=>browserError=error);
  const raw=await wait(async()=>{if(browserError)throw browserError;return readFile(join(dir,'DevToolsActivePort'),'utf8').catch(()=>null);},'Edge debug port');
  const [edgePort,edgePath]=raw.trim().split(/\r?\n/);
  ws=new WebSocket('ws://127.0.0.1:'+edgePort+edgePath);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let next=0;const calls=new Map();const browserErrors=[];
  ws.onmessage=event=>{
    const message=JSON.parse(event.data);
    if(message.method==='Runtime.exceptionThrown')browserErrors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
    if(calls.has(message.id)){calls.get(message.id)(message);calls.delete(message.id);}
  };
  async function call(method,params={},sessionId){
    const id=++next;
    const result=await new Promise(resolve=>{calls.set(id,resolve);ws.send(JSON.stringify({id,method,params,sessionId}));});
    if(result.error)throw Error(method+': '+result.error.message);
    return result.result;
  }
  async function context(){return (await call('Target.createBrowserContext')).browserContextId;}
  async function page(browserContextId,token){
    const {targetId}=await call('Target.createTarget',{url:'about:blank',browserContextId});
    const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
    await call('Page.enable',{},sessionId);await call('Runtime.enable',{},sessionId);
    if(token)await call('Page.addScriptToEvaluateOnNewDocument',{source:"if(location.origin==="+JSON.stringify(base)+"){localStorage.setItem('sweetfrog-session',"+JSON.stringify(token)+");}"},sessionId);
    return sessionId;
  }
  async function evalIn(sessionId,expression){
    const output=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},sessionId);
    if(output.exceptionDetails)throw Error(output.exceptionDetails.exception?.description||output.exceptionDetails.text);
    return output.result.value;
  }
  const goto=(sessionId,hash)=>call('Page.navigate',{url:base+'/'+hash},sessionId);
  const inside=(sessionId,expr,label)=>wait(()=>evalIn(sessionId,expr),label);
  const lobby=await context(),away=await context();
  const hostPage=await page(lobby),friendPage=await page(away,friend.token);
  await goto(hostPage,'#online');
  await inside(hostPage,"document.querySelector('.online-player-card strong')?.textContent.includes(' · ')",'visitor roster');
  assert.equal((await req('presence/players')).guests,1);

  await evalIn(hostPage,"localStorage.setItem('sweetfrog-session',"+JSON.stringify(host.token)+")");
  await goto(hostPage,'#pk');
  await inside(hostPage,"!!document.querySelector('.pk-entry-card button')",'room-code form');
  await evalIn(hostPage,"document.querySelector('.pk-entry-card button').click()");
  const code=await inside(hostPage,"location.hash.startsWith('#pk/')&&location.hash.slice(4)",'room code generated');
  assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
  await goto(friendPage,'#pk');
  await inside(friendPage,"!!document.querySelector('.pk-join-form')",'friend room-code form');
  await evalIn(friendPage,"document.querySelector('.pk-join-form input').value="+JSON.stringify(code.toLowerCase())+";document.querySelector('.pk-join-form').requestSubmit()");
  await inside(friendPage,"document.querySelector('#pk-ready')?.hidden===false",'friend joined by typing code');
  await inside(hostPage,"document.querySelector('#pk-ready')?.hidden===false",'host sees friend');
  const hostOtherTab=await page(lobby,host.token);
  await goto(hostOtherTab,'#online');
  await inside(hostOtherTab,"document.querySelectorAll('.online-player-card').length===2",'two distinct identities even with extra host tab');
  assert.equal((await req('presence/players')).guests,0);
  await evalIn(hostPage,"document.querySelector('#pk-ready').click()");
  await evalIn(friendPage,"document.querySelector('#pk-ready').click()");
  await Promise.all([hostPage,friendPage].map(p=>inside(p,"document.querySelector('#pk-game')?.hidden===false && !!document.querySelector('.pk-row:last-child .pk-cell.face')",'both game boards start')));
  await evalIn(hostPage,"document.querySelector('.pk-row:last-child .pk-cell.face').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");
  await inside(friendPage,"document.querySelector('.pk-player:not(.is-self) .pk-player-score')?.textContent==='1'",'friend sees host score');
  const db=new DatabaseSync(dbPath);
  try {db.prepare('UPDATE pk_rooms SET starts_at=? WHERE code=?').run(Date.now()-33500,code);}finally{db.close();}
  await inside(hostPage,"document.querySelector('#pk-result')?.classList.contains('is-win') && !document.querySelector('#pk-result').hidden",'host sees win');
  await inside(friendPage,"document.querySelector('#pk-result')?.classList.contains('is-lose') && !document.querySelector('#pk-result').hidden",'friend sees loss');
  assert.deepEqual(browserErrors,[]);
  console.log('PASS: guest roster, sign-in replacement, same-account tab deduplication, typed pairing code, both ready, live score, both see matching outcome');
}finally{
  ws?.close();
  await stop(browser);
  await stop(app);
  await rm(tmp,{recursive:true,force:true,maxRetries:8,retryDelay:100});
}