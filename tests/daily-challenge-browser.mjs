import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = await mkdtemp(join(tmpdir(),'stellafolk-browser-'));
const dbPath = join(tmp,'qa.sqlite');
const dir = join(tmp,'edge-profile');
const edge = process.env.STELLA_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let app, browser, ws;
const delay = ms => new Promise(r=>setTimeout(r,ms));
async function wait(job,label) {
  for(let i=0;i<410;i++){const value=await job();if(value)return value;await delay(100);}
  throw Error('Timed out: '+label);
}
async function stop(proc){
  if(proc && proc.exitCode===null && proc.signalCode===null)await new Promise(resolve=>{proc.once('exit',resolve);proc.kill();});
}

try {
  app=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent('Date.now=()=>Date.UTC(2026,11,17,1);'),'server/server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',SWEETFROG_DB:dbPath,SWEETFROG_ADMIN_USER:'',SWEETFROG_ADMIN_PASSWORD:''},windowsHide:true});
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
  browser=spawn(edge,['--headless=new','--disable-gpu','--no-first-run','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{windowsHide:true,stdio:'ignore'});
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

  const p=await page(await context(),host.token),q=await page(await context(),friend.token),guest=await page(await context());
  for(const sessionId of [p,q,guest]){
    await call('Emulation.setDeviceMetricsOverride',{width:1160,height:900,deviceScaleFactor:1,mobile:false},sessionId);
    await call('Page.addScriptToEvaluateOnNewDocument',{source:"window.qaRegularResultCount=0;addEventListener('sweetfrog:finished',()=>qaRegularResultCount++);"},sessionId);
  }
  const plan=(await req('daily-challenge')).plan;
  assert.equal(plan.game,'aim','fixture: normal clock still powers live browser round');
  await Promise.all([p,q,guest].map(s=>goto(s,'?enter=1#daily-challenge')));
  for(const s of [p,q,guest])await inside(s,"document.querySelector('#daily-challenge-page')?.hidden===false&&!!document.querySelector('.dc-empty')&&!!document.querySelector('.dc-launch')",'accessible daily empty board');
  assert.equal(await evalIn(guest,"document.querySelector('.dc-launch').textContent.includes('游客')"),true);
  assert.equal(await evalIn(p,"document.querySelector('.dc-info strong').textContent"),'600 分');
  for(const s of [p,q,guest])await evalIn(s,"document.querySelector('.dc-launch').click()");
  for(const s of [p,q,guest])await inside(s,"location.hash==='#daily-challenge/play'&&document.querySelector('#game-screen')?.hidden===false&&document.querySelector('.aim-target')?.hidden===false",'daily attempt starts');
  const stateSel="document.querySelector('.aim-target').style.transform+'/'+document.querySelector('.aim-target').style.width";
  const patterns=await Promise.all([p,q,guest].map(s=>evalIn(s,stateSel)));
  assert.ok(patterns.every(x=>x===patterns[0]),'all three browsers started with the same seeded star target');
  const hit="(()=>{const n=document.querySelector('.aim-target'),r=n.getBoundingClientRect();n.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,isPrimary:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));return +document.querySelector('#score').textContent;})()";
  for(let i=0;i<4;i++)assert.ok(await evalIn(p,hit)>0);
  assert.ok(await evalIn(q,hit)>0);
  assert.ok(await evalIn(guest,hit)>0);
  assert.equal(await evalIn(p,"document.querySelector('#restart-button').hidden"),true);
  for(const s of [p,q,guest])await inside(s,"!document.querySelector('#game-overlay').hidden&&document.querySelector('#start-button').textContent.includes('榜单')",'real 30-second end with return to board');
  for(const s of [p,q,guest])await evalIn(s,"document.querySelector('#start-button').click()");
  for(const s of [p,q,guest])await inside(s,"document.querySelectorAll('.dc-list li').length===2 && location.hash==='#daily-challenge'",'ranked result board');
  const a=await req('daily-challenge',undefined,host.token),b=await req('daily-challenge',undefined,friend.token);
  assert.equal(a.self.rank,1);assert.equal(b.self.rank,2);assert.ok(a.self.score>=plan.goal);assert.ok(b.self.score>0);
  assert.equal((await req('leaderboards/aim',undefined,host.token)).entries.length,0);
  for(const s of [p,q,guest]) {
    assert.equal(await evalIn(s,"qaRegularResultCount"),0,'daily mode must not produce ordinary result');
    assert.equal(await evalIn(s,"localStorage.getItem('sweetfrog-best-aim')"),null);
  }
  await goto(p,'?enter=1#pk');
  await inside(p,"document.querySelector('#pk-page')?.hidden===false&&document.querySelector('#daily-challenge-page')?.hidden===true&&!!document.querySelector('.pk-game-choice')",'PK route after Daily');
  await goto(p,'?enter=1#aim');
  await inside(p,"document.querySelector('#game-screen')?.hidden===false&&!document.querySelector('#game-screen').classList.contains('daily-mode')&&!document.querySelector('#restart-button').hidden && !document.querySelector('#aim-options').hidden",'regular aim after Daily');
  await goto(p,'?enter=1#events');
  await inside(p,"document.querySelector('.events-empty')?.hidden===false && document.querySelector('#daily-challenge-page')?.hidden===true",'unchanged Events empty state');
  assert.deepEqual(browserErrors,[]);
  console.log('PASS: Beijing date fixture, empty state, actual 30-second deterministic challenge in 3 Edge sessions, best ranks/two logged-in accounts, guest excluded, normal score untouched, PK and Events still accessible.');
}finally{
  ws?.close();
  await stop(browser);
  await stop(app);
  const d=await realpath(tmp);const root=await realpath(tmpdir());if(d.startsWith(join(root,'stellafolk-browser-')))await rm(d,{recursive:true,force:true,maxRetries:8,retryDelay:100});
}