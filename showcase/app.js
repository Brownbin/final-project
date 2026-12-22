(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer:fine)').matches;

  const planets = [
    { key:'mercury', name:'MERCURY', role:'THE SPEEDY ERRAND RUNNER', action:'RUSH', image:'../assets/companion-avatars/mercury.png', greetings:["Zoom! Mercury here—bet I can beat you to the fun!","Ready, set, go? I was born ready!","Whoa, a new friend! Got a race for me?"] },
    { key:'venus', name:'VENUS', role:'THE GLAMOUR STAR', action:'WINK', image:'../assets/companion-avatars/venus.png', greetings:["Oh, hello gorgeous! Venus here—ready to shine together?","A little sparkle makes everything better.","Tell me—what makes you feel beautiful today?"] },
    { key:'earth', name:'EARTH', role:'THE FOODIE', action:'FEAST', image:'../assets/companion-avatars/earth.png', greetings:["Snack time! Earth here—what's your favorite treat? Let's share!","Come sit with me—I brought stories and treats!","Have you eaten yet? Everything's better with a bite!"] },
    { key:'mars', name:'MARS', role:'THE LITTLE ENGINEER', action:'REPAIR', image:'../assets/companion-avatars/mars.png', greetings:["Got a problem? Mars here—I can fix that!","All aboard! Let's build something awesome.","Pass me a wrench—and maybe a snack?"] },
    { key:'jupiter', name:'JUPITER', role:'THE POPCORN KING', action:'POP', image:'../assets/companion-avatars/jupiter.png', greetings:["Pop-pop! Jupiter's here—grab some popcorn!","Make some noise! This party just started!","Now this is my kind of celebration!"] },
    { key:'saturn', name:'SATURN', role:'THE INTERSTELLAR GUITARIST', action:'STRUM', image:'../assets/companion-avatars/saturn.png', greetings:["What song should I play for you? Saturn's ready to strum!","Pull up a seat—the stars are our audience tonight.","Nice to meet you! Let's find a rhythm together."] },
    { key:'uranus', name:'URANUS', role:'THE AURORA MAGICIAN', action:'MAGIC', image:'../assets/companion-avatars/uranus.png', greetings:["Ta-da! Uranus here—care to see a little magic?","Wish upon a star—I might just grant it!","Ooh, want to see something impossible?"] },
    { key:'neptune', name:'NEPTUNE', role:'THE STARGAZER', action:'DISCOVER', image:'../assets/companion-avatars/neptune.png', greetings:["Look up, stargazer—Neptune's here to wander the stars with you.","There's a whole universe waiting—shall we explore?","What's your favorite star? Let's find it together."] }
  ];

  const bodies = [
    { key:'sun', name:'SUN', type:'CENTER STAR', diameter:'1,392,000 km', period:'—', distance:'SOLAR CENTER', tilt:'7°', description:'The star at the center of the Solar System. Its light illuminates a different side of each planet as they orbit.', feature:'The Sun contains most of the Solar System’s mass and drives the day/night cycle used by the live Night Sky view.' },
    { key:'mercury', name:'MERCURY', type:'01 / ROCKY PLANET', diameter:'4,879 km', period:'88 days', distance:'0.39 AU', tilt:'0°', description:'The closest planet to the Sun and the smallest of the eight planets. Its surface is covered with impact craters.', feature:'Its craters and iron-rich core make Mercury a world of extremes: scorching days and freezing nights.' },
    { key:'venus', name:'VENUS', type:'02 / ROCKY PLANET', diameter:'12,104 km', period:'224.7 days', distance:'0.72 AU', tilt:'177°', description:'Thick clouds hide the rocky surface. Venus has the hottest average surface temperature of any planet in the Solar System.', feature:'A runaway greenhouse atmosphere makes Venus brighter than almost any star in our sky.' },
    { key:'earth', name:'EARTH', type:'03 / ROCKY PLANET', diameter:'12,756 km', period:'365.2 days', distance:'1.00 AU', tilt:'23°', description:'Our home world: the only planet known to host life, with liquid oceans and a protective atmosphere.', feature:'The visible blue oceans, cloud bands and thin atmosphere distinguish Earth from every other planet in the atlas.' },
    { key:'mars', name:'MARS', type:'04 / ROCKY PLANET', diameter:'6,792 km', period:'687 days', distance:'1.52 AU', tilt:'25°', description:'The Red Planet, colored by iron minerals in its dusty surface and marked by giant volcanoes and canyon systems.', feature:'Its thin atmosphere and polar caps make Mars one of the most explored worlds in the Solar System.' },
    { key:'jupiter', name:'JUPITER', type:'05 / GAS GIANT', diameter:'142,984 km', period:'4,331 days', distance:'5.20 AU', tilt:'3°', description:'The largest planet: a gas giant with banded clouds, powerful storms, and a vast family of moons.', feature:'The Great Red Spot is a storm larger than Earth that has persisted for centuries.' },
    { key:'saturn', name:'SATURN', type:'06 / GAS GIANT', diameter:'120,536 km', period:'10,747 days', distance:'9.57 AU', tilt:'27°', description:'A gas giant famous for its bright, complex ring system made of ice and rock particles.', feature:'Saturn’s rings span hundreds of thousands of kilometers while remaining remarkably thin.' },
    { key:'uranus', name:'URANUS', type:'07 / ICE GIANT', diameter:'51,118 km', period:'30,589 days', distance:'19.16 AU', tilt:'98°', description:'An ice giant that rotates on its side, giving it extreme seasonal cycles and a pale cyan color.', feature:'Methane in its atmosphere absorbs red light, helping create its cool blue-green appearance.' },
    { key:'neptune', name:'NEPTUNE', type:'08 / ICE GIANT', diameter:'49,528 km', period:'59,800 days', distance:'30.18 AU', tilt:'28°', description:'The farthest major planet, deep in the cold outer Solar System, with extremely strong winds.', feature:'Neptune’s supersonic winds are among the fastest measured anywhere in the Solar System.' }
  ];

  function chime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = new AC(); const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(420, ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + .35);
      gain.gain.setValueAtTime(.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.08, ctx.currentTime + .03); gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .55);
      osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + .6); setTimeout(() => ctx.close().catch(() => {}), 800);
    } catch {}
  }

  // Ambient starfield
  const starCanvas = $('#starCanvas'); const ctx = starCanvas ? starCanvas.getContext('2d') : null;
  let sw = 0, sh = 0, stars = [], shooting = [], nextShot = 4000;
  function resizeStars() {
    if (!starCanvas || !ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 2); sw = innerWidth; sh = innerHeight; starCanvas.width = Math.round(sw * dpr); starCanvas.height = Math.round(sh * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.min(180, Math.round(sw * sh / 11000)) }, () => ({ x:Math.random()*sw, y:Math.random()*sh, r:Math.random()*1.15+.2, a:Math.random()*.42+.18, p:Math.random()*Math.PI*2, v:Math.random()*.025+.008, warm:Math.random()>.88 }));
  }
  function drawStars(now = 0) {
    if (!ctx) return; ctx.clearRect(0, 0, sw, sh); const t = now / 1000;
    for (const s of stars) {
      const x = ((s.x + t * s.v * 10) % (sw + 4)) - 2; const y = s.y + Math.sin(t * .35 + s.p) * 1.2; const a = s.a * (.72 + Math.sin(t * 1.25 + s.p) * .28);
      ctx.fillStyle = s.warm ? `rgba(224,197,150,${a})` : `rgba(198,222,248,${a})`; ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    if (!reducedMotion && now > nextShot) { nextShot = now + 7000 + Math.random() * 6000; shooting.push({ x:sw*(.15+Math.random()*.68), y:Math.random()*sh*.35, life:0, len:70+Math.random()*70 }); }
    shooting = shooting.filter(s => s.life < 1);
    for (const s of shooting) { s.life += .012; const x=s.x+s.life*230, y=s.y+s.life*92; const g=ctx.createLinearGradient(x,y,x-s.len,y-s.len*.4); g.addColorStop(0,`rgba(220,236,255,${.6*(1-s.life)})`); g.addColorStop(1,'rgba(107,185,255,0)'); ctx.strokeStyle=g; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-s.len,y-s.len*.4); ctx.stroke(); }
  }
  function starLoop(now) { drawStars(now); requestAnimationFrame(starLoop); }
  resizeStars(); if (starCanvas) { if (reducedMotion) drawStars(0); else requestAnimationFrame(starLoop); addEventListener('resize', resizeStars, { passive:true }); }

  // Scroll and reveals
  const progress = $('#scrollProgress'), topbar = $('#topbar');
  function onScroll() { const max = document.documentElement.scrollHeight - innerHeight; if (progress) progress.style.width = `${max > 0 ? Math.min(100, scrollY / max * 100) : 0}%`; topbar?.classList.toggle('is-scrolled', scrollY > 20); }
  addEventListener('scroll', onScroll, { passive:true }); onScroll();
  const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); } }), { threshold:.08, rootMargin:'0px 0px -8% 0px' });
  $$('[data-reveal]').forEach(el => revealObserver.observe(el));
  const navMap = { home:'', overview:'overview', entry:'entry', companions:'companions', lobby:'lobby', rings:'rings', starmap:'explore', nightsky:'explore', news:'explore', systems:'systems', architecture:'architecture', evidence:'', closing:'' };
  const indexMap = { starmap:'starmap', nightsky:'nightsky', closing:'evidence' };
  const sectionObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(e => e.isIntersecting).sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0]; if (!visible) return; const id = visible.target.id;
    $$('.topnav a').forEach(a => a.classList.toggle('active', a.dataset.nav === navMap[id]));
    $$('.section-index a').forEach(a => a.classList.toggle('active', a.dataset.index === (indexMap[id] || id)));
  }, { rootMargin:'-35% 0px -55% 0px', threshold:[0,.1,.4] });
  $$('[data-section]').forEach(s => sectionObserver.observe(s));

  // Hero Saturn and audio
  const saturn = $('#saturnObject');
  saturn?.addEventListener('click', () => { chime(); $$('.orbit').forEach((o, i) => o.animate([{ transform:'rotate(0deg)' }, { transform:`rotate(${i % 2 ? -90 : 90}deg)` }, { transform:'rotate(0deg)' }], { duration:1600, easing:'cubic-bezier(.2,.72,.2,1)' })); });
  const jazz = $('#jazzAudio'), voice = $('#voiceAudio'), soundToggle = $('#soundToggle'), heroSound = $('#heroSound'); let jazzPlaying = false;
  if (jazz) jazz.volume = .34;
  async function setJazz(play) { if (!jazz) return; if (play) { try { await jazz.play(); jazzPlaying = true; soundToggle.textContent = 'SOUND / ON'; soundToggle.setAttribute('aria-pressed','true'); } catch { soundToggle.textContent = 'SOUND / BLOCKED'; } } else { jazz.pause(); jazzPlaying = false; soundToggle.textContent = 'SOUND / OFF'; soundToggle.setAttribute('aria-pressed','false'); } }
  const toggleJazz = () => setJazz(!jazzPlaying); soundToggle?.addEventListener('click', toggleJazz); heroSound?.addEventListener('click', toggleJazz);
  voice?.addEventListener('playing', () => { if (jazz && !jazz.paused) jazz.volume = .08; }); voice?.addEventListener('ended', () => { if (jazz && !jazz.paused) jazz.volume = .34; });

  // Companion draw sequence
  const drawConsole = $('#drawConsole'), drawText = $('#drawText'), runDraw = $('#runDraw'), drawResult = $('#drawResult'), drawStatus = $('#drawStatus'), drawPlanetImage = $('#drawPlanetImage'), drawPlanetName = $('#drawPlanetName');
  const drawLines = ['Click the button,', 'to randomly draw', 'your own planet', 'companion.']; let drawTimer = 0, drawReady = false, drawStarted = false;
  function playDrawSequence() {
    clearTimeout(drawTimer); drawStarted = true; drawReady = false; drawResult?.classList.remove('is-visible'); runDraw?.classList.remove('is-ready'); drawConsole?.classList.add('is-running'); if (drawStatus) drawStatus.textContent = 'SEQUENCE RUNNING';
    let line = 0, ch = 0, out = ''; if (drawText) drawText.textContent = '';
    function step() {
      if (line >= drawLines.length) { drawConsole?.classList.remove('is-running'); drawReady = true; runDraw?.classList.add('is-ready'); if (drawStatus) drawStatus.textContent = 'AWAITING DRAW COMMAND'; return; }
      const current = drawLines[line]; out += current[ch] || ''; if (drawText) drawText.innerHTML = out.replace(/\n/g, '<br>'); ch++;
      const delay = ch >= current.length ? 460 : line >= 2 ? 52 : 34; if (ch >= current.length) { out += '\n'; line++; ch = 0; } drawTimer = setTimeout(step, delay);
    }
    step();
  }
  const drawObserver = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting && !drawStarted) { playDrawSequence(); drawObserver.disconnect(); } }), { threshold:.35 });
  if (drawConsole) drawObserver.observe(drawConsole);
  runDraw?.addEventListener('click', () => { if (!drawReady) return; const p = planets[Math.floor(Math.random() * planets.length)]; if (drawPlanetImage) { drawPlanetImage.src = p.image; drawPlanetImage.alt = p.name; } if (drawPlanetName) drawPlanetName.textContent = p.name; drawResult?.classList.add('is-visible'); chime(); if (drawStatus) drawStatus.textContent = `COMPANION SELECTED / ${p.name}`; });

  // Companion interactive system
  const planetList = $('#planetList'), companionImage = $('#companionImage'), companionMain = $('#companionMain'), companionName = $('#companionName'), companionRole = $('#companionRole'), companionCoordinate = $('#companionCoordinate'), companionGreeting = $('#companionGreeting');
  let companionIdx = 0, voiceIdx = 0, drag = null, dragged = false;
  if (planetList) {
    planetList.innerHTML = planets.map((p, i) => `<button class="planet-option${i === 0 ? ' active' : ''}" type="button" data-planet="${i}"><img src="${p.image}" alt=""><span>${p.name}</span></button>`).join('');
    planetList.addEventListener('click', e => { const b = e.target.closest('[data-planet]'); if (b) selectCompanion(Number(b.dataset.planet), true); });
  }
  function selectCompanion(index, speak = false) {
    companionIdx = (index + planets.length) % planets.length; voiceIdx = 0; const p = planets[companionIdx];
    if (companionImage) { companionImage.src = p.image; companionImage.alt = p.name; companionImage.style.transform = ''; }
    if (companionName) companionName.textContent = p.name; if (companionRole) companionRole.textContent = p.role; if (companionCoordinate) companionCoordinate.textContent = p.name; if (companionGreeting) companionGreeting.textContent = p.greetings[0];
    $$('.planet-option', planetList || document).forEach(b => b.classList.toggle('active', Number(b.dataset.planet) === companionIdx));
    if (speak) playVoice();
  }
  function playVoice(animate = false) {
    const p = planets[companionIdx]; if (companionGreeting) companionGreeting.textContent = p.greetings[voiceIdx];
    if (animate && companionMain) { companionMain.classList.remove('is-acting'); void companionMain.offsetWidth; companionMain.classList.add('is-acting'); setTimeout(() => companionMain.classList.remove('is-acting'), 620); }
    if (!voice) return; voice.src = `../assets/landing/voices/${p.key}-${voiceIdx + 1}.mp3`; voice.currentTime = 0; voice.play().catch(() => {});
  }
  companionMain?.addEventListener('click', () => { if (dragged) { dragged = false; return; } voiceIdx = Math.floor(Math.random() * 3); playVoice(true); });
  if (companionMain && finePointer) {
    companionMain.addEventListener('pointerdown', e => { drag = { x:e.clientX, r:0 }; dragged = false; companionMain.setPointerCapture?.(e.pointerId); });
    companionMain.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) dragged = true; drag.r = dx * .45; if (companionImage) companionImage.style.transform = `rotateY(${drag.r}deg) rotateZ(${(-dx * .03).toFixed(1)}deg) scaleX(${Math.max(.58, Math.abs(Math.cos(drag.r * Math.PI / 180))).toFixed(2)})`; });
    const endDrag = () => { if (!drag) return; drag = null; if (companionImage) companionImage.style.transform = ''; };
    companionMain.addEventListener('pointerup', endDrag); companionMain.addEventListener('pointercancel', endDrag); companionMain.addEventListener('lostpointercapture', endDrag);
  }
  $('#playVoice')?.addEventListener('click', () => playVoice(true));
  $('#nextVoice')?.addEventListener('click', () => { voiceIdx = (voiceIdx + 1) % 3; playVoice(true); });
  $('#randomCompanion')?.addEventListener('click', () => { let next = companionIdx; while (next === companionIdx) next = Math.floor(Math.random() * planets.length); selectCompanion(next, true); });
  selectCompanion(0, false);

  // Orbit Aim test
  const aimTarget = $('#aimTarget'), aimStatus = $('#aimStatus'); const statuses = ['TARGET ACQUIRED / POSITION UPDATED','TARGET TRACKED / CONTINUE OBSERVATION','HIT RECORDED / NEW TARGET RELEASED']; let aimHits = 0;
  aimTarget?.addEventListener('click', () => {
    aimHits++; const x = 16 + Math.random() * 68, y = 18 + Math.random() * 58; aimTarget.style.animation = 'none'; aimTarget.style.left = `${x}%`; aimTarget.style.top = `${y}%`; aimTarget.animate([{ transform:'scale(1.25)' }, { transform:'scale(1)' }], { duration:260 }); if (aimStatus) aimStatus.textContent = statuses[aimHits % statuses.length];
  });

  // Ring modes
  $$('[data-ring-mode]').forEach(btn => btn.addEventListener('click', () => {
    const mode = btn.dataset.ringMode; $$('[data-ring-mode]').forEach(b => { const on = b === btn; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
    $$('[data-ring-panel]').forEach(p => { const on = p.dataset.ringPanel === mode; p.hidden = !on; if (on) { p.classList.add('is-visible'); p.animate([{ opacity:0, transform:'translateY(8px)' }, { opacity:1, transform:'none' }], { duration:420, easing:'cubic-bezier(.2,.72,.2,1)' }); } });
  }));

  // Solar system atlas
  const bodyTabs = $('#bodyTabs'); let bodyIdx = 1;
  if (bodyTabs) {
    bodyTabs.innerHTML = bodies.map((b, i) => `<button class="body-tab${i === 1 ? ' active' : ''}" type="button" data-body="${i}" role="tab" aria-selected="${i === 1}">${b.name}</button>`).join('');
    bodyTabs.addEventListener('click', e => { const b = e.target.closest('[data-body]'); if (b) selectBody(Number(b.dataset.body)); });
  }
  function selectBody(index) {
    bodyIdx = index; const b = bodies[index], img = $('#bodyImage'), visual = $('#bodyVisual');
    if (img) {
      if (b.key === 'sun') { img.style.display = 'none'; if (visual) { visual.style.background = 'radial-gradient(circle at 50% 50%,#fff4b7 0 7%,#ffc45a 15%,#ff852d 27%,rgba(255,111,35,.28) 38%,transparent 66%)'; visual.animate([{ filter:'brightness(.85) scale(.97)' }, { filter:'brightness(1.2) scale(1.03)' }, { filter:'brightness(1) scale(1)' }], { duration:700 }); } }
      else { img.style.display = 'block'; if (visual) visual.style.background = ''; img.src = `../assets/companion-avatars/${b.key}.png`; img.alt = b.name; img.animate([{ transform:'scale(.84) rotate(-8deg)', opacity:.3 }, { transform:'scale(1.03) rotate(2deg)', opacity:1 }, { transform:'scale(1) rotate(0)' }], { duration:480, easing:'cubic-bezier(.2,.72,.2,1)' }); }
    }
    $('#bodyType').textContent = b.type; $('#bodyName').textContent = b.name; $('#bodyDescription').textContent = b.description; $('#bodyDiameter').textContent = b.diameter; $('#bodyPeriod').textContent = b.period; $('#bodyDistance').textContent = b.distance; $('#bodyTilt').textContent = b.tilt; $('#bodyFeature').textContent = b.feature;
    $$('.body-tab', bodyTabs || document).forEach(t => { const on = Number(t.dataset.body) === index; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
  }
  selectBody(1);

  // Night Sky interactive canvas
  const skyCanvas = $('#skyCanvas'), skyCtx = skyCanvas ? skyCanvas.getContext('2d') : null, skyTime = $('#skyTime'), skyTimeLabel = $('#skyTimeLabel'), skyStatus = $('#skyStatus');
  let skyValue = 23, skyPointerX = 0, skyPointerY = 0;
  const skyStars = Array.from({ length: 130 }, (_, i) => { const r1=((i*9301+49297)%233280)/233280, r2=((i*4177+12345)%65521)/65521, r3=((i*7919+71)%9973)/9973; return { x:70+r1*1260, y:28+r2*450, r:.6+r3*1.6, phase:r1*10, alpha:.32+r2*.55, warm:i%12===0 }; });
  const skyObjects = [
    { name:'SIRIUS', type:'Bright star · The brightest star in the night sky, located in Canis Major.', x:900, y:196, r:4.6, color:'#eef6ff', dir:'S', alt:'48°' },
    { name:'CANOPUS', type:'Bright star · The second-brightest night star, visible low in the southern sky.', x:810, y:420, r:4.1, color:'#fff0cb', dir:'S', alt:'12°' },
    { name:'RIGEL', type:'Blue supergiant · A brilliant blue supergiant in Orion.', x:1070, y:120, r:3.8, color:'#d5ecff', dir:'SW', alt:'45°' },
    { name:'BETELGEUSE', type:'Red supergiant · A red supergiant marking Orion’s shoulder.', x:1060, y:260, r:4.2, color:'#ffb17a', dir:'SW', alt:'63°' },
    { name:'PROCYON', type:'Bright star · A bright nearby star in Canis Minor.', x:690, y:350, r:3.4, color:'#f4f6ff', dir:'S', alt:'70°' },
    { name:'CAPELLA', type:'Bright star · A bright multiple-star system in Auriga.', x:380, y:144, r:3.5, color:'#fff3ce', dir:'NW', alt:'57°' },
    { name:'JUPITER', type:'Gas giant · The largest planet, currently a bright evening object.', x:580, y:190, r:5.8, color:'#ffd28e', planet:true, dir:'E', alt:'52°' },
    { name:'MARS', type:'Rocky planet · The Red Planet, visible with a warm orange hue.', x:744, y:268, r:4.8, color:'#ff966e', planet:true, dir:'E', alt:'41°' },
    { name:'MOON', type:'Natural satellite · A waxing gibbous Moon with most of its face illuminated.', x:410, y:235, r:11, color:'#e8e9ef', moon:true, dir:'W', alt:'52°' }
  ];
  function formatHour(v) { const h = v % 24, hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`; }
  function skyPos(o, x, y) { const drift = (skyValue - 23) * 22; return { x: Math.max(50, Math.min(1350, x + drift + skyPointerX * 8)), y: Math.max(26, Math.min(515, y + Math.sin((skyValue - 23) * .5) * 8 + skyPointerY * 5)) }; }
  function drawSky(now = 0) {
    if (!skyCtx || !skyCanvas) return; const W = 1400, H = 620, h = skyValue % 24, t = now / 1000, twilight = (h >= 18 && h < 20.2) || (h >= 4.2 && h <= 6.5);
    const g = skyCtx.createLinearGradient(0, 0, 0, H); if (twilight) { g.addColorStop(0,'#06142b'); g.addColorStop(.62,'#17385c'); g.addColorStop(.85,'#865a58'); g.addColorStop(1,'#bf7959'); } else { g.addColorStop(0,'#020817'); g.addColorStop(.62,'#061b3e'); g.addColorStop(1,'#0a274d'); }
    skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, W, H);
    skyCtx.save(); skyCtx.globalCompositeOperation = 'screen';
    for (const s of skyStars) { const a=s.alpha*(reducedMotion?.9:(.65+Math.sin(t*1.2+s.phase)*.35)); const x=(s.x+skyValue*4+skyPointerX*4+W)%W, y=s.y+skyPointerY*2; skyCtx.fillStyle=s.warm?`rgba(232,205,165,${a})`:`rgba(205,229,250,${a})`; skyCtx.beginPath(); skyCtx.arc(x,y,s.r,0,Math.PI*2); skyCtx.fill(); }
    skyCtx.restore();
    for (const o of skyObjects) {
      const pos = skyPos(o, o.x, o.y); o._pos = pos; const pulse = reducedMotion ? 1 : .84 + Math.sin(t * 1.6 + o.x) * .16; const halo = skyCtx.createRadialGradient(pos.x,pos.y,0,pos.x,pos.y,o.r*4.6); halo.addColorStop(0,o.color); halo.addColorStop(.16,o.color); halo.addColorStop(.3,o.planet?'rgba(221,185,112,.22)':'rgba(107,185,255,.16)'); halo.addColorStop(1,'rgba(0,0,0,0)'); skyCtx.save(); skyCtx.globalAlpha=pulse; skyCtx.fillStyle=halo; skyCtx.beginPath(); skyCtx.arc(pos.x,pos.y,o.r*4.6,0,Math.PI*2); skyCtx.fill(); skyCtx.fillStyle=o.color; skyCtx.beginPath(); skyCtx.arc(pos.x,pos.y,o.r,0,Math.PI*2); skyCtx.fill(); skyCtx.fillStyle='rgba(220,233,248,.84)'; skyCtx.font='10px Consolas, monospace'; skyCtx.fillText(o.name,pos.x+o.r+8,pos.y+3); skyCtx.restore();
    }
    const hg = skyCtx.createLinearGradient(0,500,0,H); hg.addColorStop(0,'rgba(2,8,20,0)'); hg.addColorStop(1,'rgba(1,5,13,.98)'); skyCtx.fillStyle=hg; skyCtx.fillRect(0,492,W,128); skyCtx.fillStyle='#020713'; skyCtx.beginPath(); skyCtx.moveTo(0,565); for(let x=0;x<=W;x+=70) skyCtx.lineTo(x,548+Math.sin(x*.015)*10+Math.sin(x*.047)*4); skyCtx.lineTo(W,H); skyCtx.lineTo(0,H); skyCtx.closePath(); skyCtx.fill();
  }
  function skyLoop(now) { drawSky(now); requestAnimationFrame(skyLoop); }
  if (skyCanvas && skyCtx) {
    if (reducedMotion) drawSky(0); else requestAnimationFrame(skyLoop);
    const toCanvas = e => { const r=skyCanvas.getBoundingClientRect(); return { x:(e.clientX-r.left)/r.width*1400, y:(e.clientY-r.top)/r.height*620 }; };
    skyCanvas.addEventListener('pointermove', e => { const r=skyCanvas.getBoundingClientRect(); skyPointerX=(e.clientX-r.left)/r.width-.5; skyPointerY=(e.clientY-r.top)/r.height-.5; });
    skyCanvas.addEventListener('pointerleave', () => { skyPointerX=0; skyPointerY=0; });
    skyCanvas.addEventListener('click', e => { const p=toCanvas(e); let best=null,min=48; for(const o of skyObjects){ const pos=o._pos||skyPos(o,o.x,o.y),d=Math.hypot(p.x-pos.x,p.y-pos.y); if(d<min){min=d;best=o;} } if(!best) return; const n=$('#skySelectedName'), t=$('#skySelectedType'), dir=$('#skySelectedDirection'), alt=$('#skySelectedAltitude'); if(n)n.textContent=best.name; if(t)t.textContent=best.type; if(dir)dir.textContent=best.dir; if(alt)alt.textContent=best.alt; });
    skyTime?.addEventListener('input', () => { skyValue=Number(skyTime.value); if(skyTimeLabel)skyTimeLabel.textContent=formatHour(skyValue); if(skyStatus)skyStatus.textContent=`XIAMEN / ${formatHour(skyValue)} / SIMULATED SKY`; if(reducedMotion)drawSky(0); });
  }

  // News tabs and calendar
  $$('[data-news-tab]').forEach(btn => btn.addEventListener('click', () => { const tab=btn.dataset.newsTab; $$('[data-news-tab]').forEach(b=>{const on=b===btn;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));}); $$('[data-news-panel]').forEach(p=>{const on=p.dataset.newsPanel===tab;p.hidden=!on;if(on){p.classList.add('is-visible');p.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:360});}}); }));
  const calendarGrid = $('#calendarGrid'), calendarDetail = $('#calendarDetail'), monthEvents = { 14:['GEMINIDS METEOR SHOWER PEAK','Best observed after midnight in a dark sky.'], 21:['DECEMBER SOLSTICE','The Sun reaches its southernmost point in the sky.','MOON NEAR JUPITER','A close evening pairing visible after sunset.'], 23:['MOON NEAR THE PLEIADES','A binocular target in the evening sky.'], 31:['YEAR-END SKY WATCH','Bright winter constellations remain visible before midnight.'] }; let selectedDay = 21;
  function renderCalendar() {
    if (!calendarGrid) return; const first = new Date(2026,11,1).getDay(), days = new Date(2026,12,0).getDate(), prev = new Date(2026,11,0).getDate(); let html='';
    for(let i=first-1;i>=0;i--) html+=`<button type="button" class="muted" disabled>${prev-i}</button>`;
    for(let d=1;d<=days;d++) html+=`<button type="button" class="${d===selectedDay?'selected':''}${d===21?' today':''}${monthEvents[d]?' has-event':''}" data-day="${d}">${d}</button>`;
    const trailing=(7-(first+days)%7)%7; for(let d=1;d<=trailing;d++) html+=`<button type="button" class="muted" disabled>${d}</button>`; calendarGrid.innerHTML=html; renderCalendarDetail(selectedDay);
  }
  function renderCalendarDetail(day) {
    if (!calendarDetail) return; const ev=monthEvents[day]; const items=ev?`<div class="calendar-event"><strong>${ev[0]}</strong><p>${ev[1]}</p></div>${ev[2]?`<div class="calendar-event"><strong>${ev[2]}</strong><p>${ev[3]}</p></div>`:''}`:'<div class="calendar-event"><strong>OPEN SKY WATCH</strong><p>No major event is listed for this date in the demonstration calendar.</p></div>';
    calendarDetail.innerHTML=`<span class="chapter-code">SELECTED DATE</span><h3>DECEMBER ${day}</h3>${items}<button class="text-link" type="button" data-ics>EXPORT CALENDAR / .ICS</button>`;
  }
  calendarGrid?.addEventListener('click', e => { const b=e.target.closest('[data-day]'); if(!b)return; selectedDay=Number(b.dataset.day); renderCalendar(); });
  calendarDetail?.addEventListener('click', e => { if(!e.target.matches('[data-ics]'))return; const ev=monthEvents[selectedDay], summary=ev?ev[0]:'STELLAFOLK SKY WATCH', desc=ev?ev[1]:'Open sky observation', d=String(selectedDay).padStart(2,'0'), ics=`BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Stellafolk//Sky Calendar//EN\nBEGIN:VEVENT\nUID:stellafolk-202612${d}@example\nDTSTAMP:20261223T000000Z\nDTSTART:202612${d}T120000Z\nSUMMARY:${summary}\nDESCRIPTION:${desc}\nEND:VEVENT\nEND:VCALENDAR`; const blob=new Blob([ics],{type:'text/calendar'}), a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`stellafolk-sky-2026-12-${d}.ics`; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); });
  renderCalendar();

  // Lightbox
  const lightbox=$('#lightbox'), lightboxImage=$('#lightboxImage'), lightboxCaption=$('#lightboxCaption'), lightboxClose=$('#lightboxClose'); let lastFocus=null;
  function openLightbox(el){ const img=el.querySelector('img'); if(!img||!lightbox||!lightboxImage)return; lastFocus=document.activeElement; lightboxImage.src=img.currentSrc||img.src; lightboxImage.alt=img.alt||''; if(lightboxCaption)lightboxCaption.textContent=el.dataset.caption||img.alt||''; lightbox.hidden=false; document.body.style.overflow='hidden'; lightboxClose?.focus(); }
  function closeLightbox(){ if(!lightbox)return; lightbox.hidden=true; document.body.style.overflow=''; lastFocus?.focus?.(); }
  $$('[data-lightbox]').forEach(el=>{el.setAttribute('tabindex','0');el.setAttribute('role','button');el.addEventListener('click',()=>openLightbox(el));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLightbox(el);}});});
  lightboxClose?.addEventListener('click',closeLightbox); lightbox?.addEventListener('click',e=>{if(e.target===lightbox)closeLightbox();}); document.addEventListener('keydown',e=>{if(e.key==='Escape'&&lightbox&&!lightbox.hidden)closeLightbox();});
})();

