const PLANET_COMPANIONS = [
  { key: 'mercury', name: 'Mercury', role: 'The Speedy Errand Runner', action: 'Rush', glow: 'rgba(224, 212, 196, 0.22)', greetings: ["Zoom! Mercury here—bet I can beat you to the fun!", "Ready, set, go? I was born ready!", "Whoa, a new friend! Got a race for me?"] },
  { key: 'venus', name: 'Venus', role: 'The Glamour Star', action: 'Wink', glow: 'rgba(255, 205, 122, 0.24)', greetings: ["Oh, hello gorgeous! Venus here—ready to shine together?", "A little sparkle makes everything better.", "Tell me—what makes you feel beautiful today?"] },
  { key: 'earth', name: 'Earth', role: 'The Foodie', action: 'Feast', glow: 'rgba(88, 177, 255, 0.24)', greetings: ["Snack time! Earth here—what's your favorite treat? Let's share!", "Come sit with me—I brought stories and treats!", "Have you eaten yet? Everything's better with a bite!"] },
  { key: 'mars', name: 'Mars', role: 'The Little Engineer', action: 'Repair', glow: 'rgba(255, 108, 77, 0.23)', greetings: ["Got a problem? Mars here—I can fix that!", "All aboard! Let's build something awesome.", "Pass me a wrench—and maybe a snack?"] },
  { key: 'jupiter', name: 'Jupiter', role: 'The Popcorn King', action: 'Pop', glow: 'rgba(255, 171, 98, 0.24)', greetings: ["Pop-pop! Jupiter's here—grab some popcorn!", "Make some noise! This party just started!", "Now this is my kind of celebration!"] },
  { key: 'saturn', name: 'Saturn', role: 'The Interstellar Guitarist', action: 'Strum', glow: 'rgba(255, 222, 150, 0.24)', greetings: ["What song should I play for you? Saturn's ready to strum!", "Pull up a seat—the stars are our audience tonight.", "Nice to meet you! Let's find a rhythm together."] },
  { key: 'uranus', name: 'Uranus', role: 'The Aurora Magician', action: 'Magic', glow: 'rgba(122, 229, 240, 0.22)', greetings: ["Ta-da! Uranus here—care to see a little magic?", "Wish upon a star—I might just grant it!", "Ooh, want to see something impossible?"] },
  { key: 'neptune', name: 'Neptune', role: 'The Stargazer', action: 'Discover', glow: 'rgba(100, 136, 255, 0.24)', greetings: ["Look up, stargazer—Neptune's here to wander the stars with you.", "There's a whole universe waiting—shall we explore?", "What's your favorite star? Let's find it together."] }
];

const root = document.querySelector('#lobby-companion');
if (root) {
  const stage = root.querySelector('.lobby-companion-stage');
  const canvas = root.querySelector('#lobby-companion-canvas');
  const fallback = root.querySelector('#lobby-companion-fallback');
  const bubble = root.querySelector('#lobby-companion-bubble');
  const cue = root.querySelector('#lobby-companion-cue');
  const hint = root.querySelector('#lobby-companion-hint');
  const nameEl = root.querySelector('#lobby-companion-name');
  const roleEl = root.querySelector('#lobby-companion-role');

  const byKey = new Map(PLANET_COMPANIONS.map((planet) => [planet.key, planet]));
  const voiceCache = new Map();
  let controller = null;
  let current = null;
  let preview = false;
  let greetingTimer = 0;
  let currentAudio = null;
  let greetingDeck = [];
  let lastGreetingIndex = -1;
  let lastKey = '';

  const validKey = (key) => byKey.has(key);
  const storageKey = (user) => `stellafolk-companion:${user?.id ?? user?.username ?? 'guest'}`;

  async function resolveSelection() {
    let token = null;
    try { token = localStorage.getItem('sweetfrog-session'); } catch {}
    let user = null;
    if (token) {
      try {
        const response = await fetch('/api/session', { headers: { Authorization: `Bearer ${token}` } });
        if (response.ok) user = (await response.json()).user || null;
      } catch {}
    }
    if (token && user) {
      try {
        const response = await fetch('/api/companion', { headers: { Authorization: `Bearer ${token}` } });
        if (response.ok) {
          const data = await response.json();
          if (validKey(data.companion)) {
            try { localStorage.setItem(storageKey(user), data.companion); } catch {}
            return { key: data.companion, preview: false };
          }
        }
      } catch {}
    }
    const candidates = [];
    if (user) {
      candidates.push(`stellafolk-companion:${user.id}`, `stellafolk-companion:${user.username}`);
    }
    candidates.push(storageKey(user), 'stellafolk-companion:guest');
    for (const key of candidates) {
      try {
        const value = localStorage.getItem(key);
        if (validKey(value)) return { key: value, preview: false };
      } catch {}
    }
    return { key: 'earth', preview: true };
  }

  function waitForVisible(element) {
    if (element.clientWidth > 0 && element.clientHeight > 0) return Promise.resolve();
    return new Promise((resolve) => {
      const observer = new ResizeObserver(() => {
        if (element.clientWidth > 0 && element.clientHeight > 0) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(element);
    });
  }

  function applyMeta(planet, isPreview) {
    root.dataset.planet = planet.key;
    root.dataset.preview = String(isPreview);
    root.style.setProperty('--companion-glow', planet.glow);
    nameEl.textContent = planet.name;
    roleEl.textContent = isPreview ? 'Preview · ' + planet.role : planet.role;
    hint.textContent = 'Try clicking me!';
    canvas.setAttribute('aria-label', `${planet.name}, ${planet.role}. Try clicking me to ${planet.action.toLowerCase()}. Drag to rotate.`);
    fallback.src = new URL(`./planet-gallery/models/${planet.key}.png`, location.href).href;
    fallback.alt = `${planet.name} · ${planet.role}`;
    preloadVoices(planet.key);
  }

  function voiceUrl(key, lineNumber) {
    return new URL(`./assets/landing/voices/${key}-${lineNumber}.mp3`, location.href).href;
  }

  function getVoice(key, lineNumber) {
    const url = voiceUrl(key, lineNumber);
    if (!voiceCache.has(url)) {
      const audio = new Audio(url);
      audio.preload = 'auto';
      voiceCache.set(url, audio);
    }
    return voiceCache.get(url);
  }

  function preloadVoices(key) {
    for (let line = 1; line <= 3; line += 1) getVoice(key, line);
  }

  function stopVoice() {
    if (!currentAudio) return;
    currentAudio.onended = null;
    currentAudio.pause();
    try { currentAudio.currentTime = 0; } catch {}
    currentAudio = null;
  }

  function playVoice(key, lineNumber) {
    stopVoice();
    const audio = getVoice(key, lineNumber);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio !== audio) return;
      clearTimeout(greetingTimer);
      greetingTimer = window.setTimeout(resetGreeting, 900);
    };
    try { audio.currentTime = 0; } catch {}
    const playback = audio.play();
    if (playback && typeof playback.catch === 'function') {
      playback.catch(() => {
        if (currentAudio !== audio) return;
        clearTimeout(greetingTimer);
        greetingTimer = window.setTimeout(resetGreeting, 4500);
      });
    }
  }

  function resetGreeting() {
    clearTimeout(greetingTimer);
    greetingTimer = 0;
    stopVoice();
    root.classList.remove('is-greeting');
    if (controller) controller.setLifted(false);
  }

  function nextGreeting(planet) {
    if (lastKey !== planet.key || !greetingDeck.length) {
      lastKey = planet.key;
      greetingDeck = planet.greetings.map((_, index) => index);
      for (let i = greetingDeck.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [greetingDeck[i], greetingDeck[j]] = [greetingDeck[j], greetingDeck[i]];
      }
      if (greetingDeck.length > 1 && greetingDeck[0] === lastGreetingIndex) {
        [greetingDeck[0], greetingDeck[1]] = [greetingDeck[1], greetingDeck[0]];
      }
    }
    const index = greetingDeck.shift();
    lastGreetingIndex = index;
    return index;
  }

  function greet() {
    if (!current) return;
    clearTimeout(greetingTimer);
    const greetingIndex = nextGreeting(current);
    bubble.textContent = current.greetings[greetingIndex];
    root.classList.remove('is-greeting');
    void bubble.offsetWidth;
    requestAnimationFrame(() => root.classList.add('is-greeting'));
    if (controller) controller.setLifted(true);
    greetingTimer = window.setTimeout(resetGreeting, 9000);
    playVoice(current.key, greetingIndex + 1);
  }

  function triggerAction() {
    if (!current) return;
    if (controller) {
      const started = controller.playAction();
      const state = controller.getState();
      if (!started && !state.actionRunning) greet();
      return;
    }
    greet();
  }

  cue.addEventListener('click', triggerAction);
  fallback.addEventListener('click', greet);

  async function mount() {
    const selection = await resolveSelection();
    current = byKey.get(selection.key);
    preview = selection.preview;
    applyMeta(current, preview);
    await waitForVisible(stage);
    try {
      const module = await import('./assets/landing/planet-companion.js?v=1');
      const modelUrl = new URL(`./planet-gallery/models/${current.key}.glb`, location.href).href;
      controller = await module.mountPlanetCompanion({ canvas, modelUrl, onAction: greet });
      controller.resize();
      canvas.hidden = false;
      fallback.hidden = true;
      root.classList.add('is-3d');
    } catch (error) {
      console.warn('Lobby companion 3D unavailable, using still image', error);
      controller = null;
      canvas.hidden = true;
      fallback.hidden = false;
      root.classList.add('is-fallback');
    } finally {
      root.dataset.ready = 'true';
    }
  }

  mount().catch((error) => {
    console.warn('Lobby companion unavailable', error);
    root.dataset.ready = 'error';
    if (!fallback.hidden || !fallback.src) {
      const planet = byKey.get('earth');
      current = planet;
      applyMeta(planet, true);
      canvas.hidden = true;
      fallback.hidden = false;
    }
  });
}
