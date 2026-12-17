import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';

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

  const front = (p)=>call('Emulation.setFocusEmulationEnabled',{enabled:true},p);
  async function keyboard(p,key){
    const code=key===' '?'Space':key.startsWith('Arrow')?key:'Key'+key.toUpperCase();
    const windowsVirtualKeyCode=key===' '?32:({ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40}[key]||key.toUpperCase().charCodeAt(0));
    for(const type of ['rawKeyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode},p);
  }
  async function click(p,selector){
    const pos=await evalIn(p,"(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
    assert.ok(pos,selector);
    await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...pos},p);
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...pos},p);
  }
  const flightHook = "window._qaShip={y:230,v:0,pipes:[]};(()=>{const c=CanvasRenderingContext2D.prototype;const oldFill=c.fillRect,oldTranslate=c.translate,oldRotate=c.rotate;c.fillRect=function(x,y,w,h){if(this.canvas.parentElement?.id==='game-stage'){if(x===0&&y===0&&w===420&&h===510)_qaShip.pipes=[];if(y===0&&w===58)_qaShip.pipes.push({x,top:h});}return oldFill.call(this,x,y,w,h)};c.translate=function(x,y){if(this.canvas.parentElement?.id==='game-stage'&&x===108)_qaShip.y=y;return oldTranslate.call(this,x,y)};c.rotate=function(a){if(this.canvas.parentElement?.id==='game-stage')_qaShip.v=a*550;return oldRotate.call(this,a)};})();";
  const hostPage=await page(await context(),host.token),friendPage=await page(await context(),friend.token);
  await Promise.all([hostPage,friendPage].map(p=>front(p)));
  for(const p of [hostPage,friendPage]) await call('Page.addScriptToEvaluateOnNewDocument',{source:flightHook},p);
  const pkStatus=await fetch(base+'/api/presence/players');assert.equal(pkStatus.status,200);
  const hitTap="document.querySelector('#pk-board .pk-row:last-child .pk-cell.face')";
  const runScore=p=>evalIn(p,"Number(document.querySelector('#score')?.textContent||0)");
  async function play(p,game,target){
    if(game==='tap'){for(let i=0;i<target;i++){const col=await evalIn(p,hitTap+".dataset.col");await keyboard(p,'dfjk'[Number(col)]);await delay(120);}return;}
    if(game==='aim'){for(let i=0;i<target;i++){await inside(p,"document.querySelector('.aim-target')?.hidden===false",'aim target showing');await click(p,'.aim-target');await delay(160);}return;}
    if(game==='puzzle'){
      for(let i=0;i<24&&await runScore(p)<target;i++){await keyboard(p,['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'][i%4]);await delay(115);}
      assert.ok(await runScore(p)>=target,'2048 scoring failed');return;
    }
    if(game==='merge'){
      let x=210;
      for(let i=0;i<18&&await runScore(p)<target;i++){
        const next=Number((await evalIn(p,"document.querySelector('#extra').textContent")).slice(3));
        assert.ok([1,2,3].includes(next),'merge next planet label');
        const goal=({1:120,2:210,3:300})[next];
        for(let j=0;j<10&&x!==goal;j++){await keyboard(p,x<goal?'ArrowRight':'ArrowLeft');x+=x<goal?18:-18;}
        await keyboard(p,' ');await delay(600);
      }
      assert.ok(await runScore(p)>=target,'merge bubbles did not combine');return;
    }
    if(game==='flap'){
      let last=Date.now();await keyboard(p,' ');
      for(let i=0;i<250&&await runScore(p)<target;i++){
        const current=await evalIn(p,"({y:_qaShip.y,v:_qaShip.v,pipe:_qaShip.pipes.find(a=>a.x+63>=87),flying:document.querySelector('#game-overlay').hidden})");
        if(!current.flying)throw Error('Flight ended before scoring: '+JSON.stringify(current));
        const desired=current.pipe?current.pipe.top+78.5:228;
        if(current.y>desired+19&&current.v>0&&Date.now()-last>310){await keyboard(p,' ');last=Date.now();}
        await delay(32);
      }
      assert.ok(await runScore(p)>=target,'flap did not clear a ring');return;
    }
  }
  for(const game of ['tap','merge','flap','puzzle','aim']){
    await Promise.all([goto(hostPage,'#pk'),goto(friendPage,'#pk')]);
    await inside(hostPage,"!!document.querySelector('.pk-game-choice')",'room select '+game);
    await inside(friendPage,"!!document.querySelector('.pk-join-form')",'join form '+game);
    await evalIn(hostPage,"document.querySelector('.pk-game-choice input[value="+game+"]').checked=true;document.querySelector('.pk-entry-card button').click()");
    const code=await inside(hostPage,"location.hash.startsWith('#pk/')&&location.hash.slice(4)",'code '+game);
    await evalIn(friendPage,"document.querySelector('.pk-join-form input').value="+JSON.stringify(code)+";document.querySelector('.pk-join-form').requestSubmit()");
    for(const p of [hostPage,friendPage])await inside(p,"document.querySelector('#pk-ready')?.hidden===false",'join '+game);
    for(const p of [hostPage,friendPage])await evalIn(p,"document.querySelector('#pk-ready').click()");
    const q=game==='tap'?"document.querySelector('#pk-game')?.hidden===false && !!"+hitTap:"document.querySelector('#game-screen')?.hidden===false && document.querySelector('#game-overlay')?.hidden===true";
    await Promise.all([hostPage,friendPage].map(p=>inside(p,q,'start '+game)));
    const levels=({tap:[2,1],merge:[4,2],flap:[2,1],puzzle:[8,4],aim:[3,1]})[game];
    await Promise.all([play(hostPage,game,levels[0]),play(friendPage,game,levels[1])]);
    const scoresel=game==='tap'?"Number(document.querySelector('.pk-player:not(.is-self) .pk-player-score').textContent)>0":"Number(document.querySelector('#best').textContent)>0";
    await Promise.all([hostPage,friendPage].map(p=>inside(p,scoresel,'both players see opponent score '+game)));
    const live=(await req('pk/rooms/'+code,undefined,host.token)).room;
    assert.ok(live.host.score>0&&live.guest.score>0,'both real inputs scored in '+game);
    console.log('LIVE '+game+' '+live.host.score+' / '+live.guest.score);
    for(const p of [hostPage,friendPage])await inside(p,"document.querySelector('#pk-result')?.hidden===false",'full 30-second result '+game);
    const closed=(await req('pk/rooms/'+code,undefined,host.token)).room;
    assert.equal(closed.phase,'finished');
    assert.ok(closed.host.score>0&&closed.guest.score>0);
    for(const [p,me,other] of [[hostPage,closed.host,closed.guest],[friendPage,closed.guest,closed.host]]){
      const outcome=me.score===other.score?'draw':me.id===closed.winnerId?'win':'lose';
      const packet=await evalIn(p,"({cls:document.querySelector('#pk-result').className,text:document.querySelector('.pk-result-copy').textContent})");
      assert.ok(packet.cls.split(' ').includes('is-'+outcome),game+': '+JSON.stringify(packet));
      assert.ok(packet.text.includes(' '+me.score+' ')&&packet.text.includes(' '+other.score+' '),game+': '+packet.text);
    }
    console.log('PASS '+game+' completed '+closed.host.score+' / '+closed.guest.score);
  }
  assert.deepEqual(browserErrors,[]);
  console.log('PASS all five: both real browser players scored, both saw the other score and the actual complete result.');
}finally{
  ws?.close();
  await stop(browser);
  await stop(app);
  const resolved=await realpath(tmp);
  if(dirname(resolved)===(await realpath(tmpdir()))&&basename(resolved).startsWith('stellafolk-browser-'))await rm(resolved,{recursive:true,force:true,maxRetries:8,retryDelay:100});
}