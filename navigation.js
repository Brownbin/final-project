// Keep unfinished routes available for future development without advertising them.
const hiddenPreviewRoutes = new Set(['#search', '#journey', '#settings', '#star-map/profiles']);
const sections = [
  {
    key: 'lobby',
    label: 'Lobby',
    href: '#games',
    items: [
      { label: 'Level Directory', href: '#games' },
      { label: 'Daily Challenge', href: '#daily-challenge' },
      { label: 'Events', href: '#events' }
    ]
  },
  {
    key: 'star-map',
    label: 'Star Map',
    href: '#star-map',
    items: [
      { label: 'Solar System Overview', href: '#star-map' },
      { label: 'Celestial Profiles', href: '#star-map/profiles' }
    ]
  },
  {
    key: 'night-sky',
    label: 'Night Sky',
    href: '#night-sky',
    items: [{ label: 'Live Sky', href: '#night-sky' }]
  },
  {
    key: 'news',
    label: 'News',
    href: '#news',
    items: [
      { label: 'Daily Briefing', href: '#news' },
      { label: 'Sky Calendar', href: '#sky-calendar' }
    ]
  },
  {
    key: 'community',
    label: 'Community',
    href: '#discussion',
    items: [
      { label: 'Q&A', href: '#community/q-a' },
      { label: 'Discussions', href: '#discussion' },
      { label: 'Site Feedback', href: '#suggestions' },
      { label: 'Rules & Safety', href: '#community/rules' }
    ]
  },
  {
    key: 'compete',
    label: 'Compete',
    href: '#leaderboard',
    items: [
      { label: 'Leaderboard', href: '#leaderboard' },
      { label: 'Quick Match', href: '#match' },
      { label: 'Friend PK', href: '#pk' },
      { label: 'Online Players', href: '#online' }
    ]
  }
];

const sectionByKey = Object.fromEntries(sections.map((section) => [section.key, section]));

const toolDirectories = {
  notifications: {
    label: 'Notifications',
    items: [{ label: 'Notifications', href: '#notifications' }]
  },
  messages: {
    label: 'Messages',
    items: [{ label: 'Messages', href: '#friends' }]
  },
  account: {
    label: 'Account',
    items: [
      { label: 'My Journey', href: '#journey' },
      { label: 'Profile', href: '#profile' },
      { label: 'Settings', href: '#settings' }
    ]
  },
  search: {
    label: 'Search',
    items: [{ label: 'Search', href: '#search' }]
  }
};

const pageSelectors = ['#lobby', '#game-screen', '#club-page', '#pk-page', '#match-page', '#online-page', '#friends-page', '#daily-briefing-page', '#sky-calendar-page', '#star-map-page', '#night-sky-page', '#daily-challenge-page'];
const placeholder = document.querySelector('#route-placeholder');
const directoryList = document.querySelector('#sf-directory-list');
const directoryLabel = document.querySelector('#sf-directory-label');
const directoryNav = directoryList?.closest('nav') || null;
const directoryTrack = document.querySelector('#sf-directory-track');
const directoryToggle = document.querySelector('#sf-directory-mobile-toggle');
const mobileSearchToggle = document.querySelector('#sf-mobile-search-toggle');
const mobileSearch = document.querySelector('#sf-mobile-search');
const mobileMenuToggle = document.querySelector('#sf-mobile-menu-toggle');
const mobileDrawer = document.querySelector('#sf-mobile-drawer');
const accountMenu = document.querySelector('#sf-account');
const accountChip = document.querySelector('#account-chip');
const accountPopover = document.querySelector('#account-popover');
const accountLogout = document.querySelector('#account-logout');

function resolveRoute(route) {
  const clean = decodeURIComponent(route || '').replace(/^#/, '');
  const sectionResult = (key, active) => ({
    section: key,
    directory: sectionByKey[key],
    active,
    placeholder: false
  });
  const toolResult = (key, active, isPlaceholder = false) => ({
    section: null,
    directory: toolDirectories[key],
    active,
    placeholder: isPlaceholder
  });
  const blank = (key, label, active) => ({
    section: key,
    directory: sectionByKey[key] || { label, items: [] },
    active,
    placeholder: true
  });

  if (!clean || clean === 'games' || clean === 'lobby') return sectionResult('lobby', '#games');
  if (['tap', 'merge', 'flap', 'puzzle', 'aim'].includes(clean)) return sectionResult('lobby', '#games');
  if (clean === 'daily-challenge' || clean === 'daily-challenge/play') return sectionResult('lobby', '#daily-challenge');
  if (clean === 'events') return { ...sectionResult('lobby', '#events'), placeholder: true };

  if (clean === 'star-map') return sectionResult('star-map', '#star-map');
  if (clean === 'star-map/profiles') return sectionResult('star-map', '#star-map/profiles');
  if (clean === 'star-map/modeling') return { ...sectionResult('star-map', '#star-map/modeling'), placeholder: true };
  if (clean.startsWith('star-map/')) return blank('star-map', 'Star Map', null);

  if (clean === 'night-sky') return sectionResult('night-sky', '#night-sky');

  if (clean === 'news' || clean === 'daily-briefing') return sectionResult('news', '#news');
  if (clean === 'sky-calendar') return sectionResult('news', '#sky-calendar');

  if (clean === 'community/q-a' || clean.startsWith('community/q-a/')) return sectionResult('community', '#community/q-a');
  if (clean === 'community/rules') return sectionResult('community', '#community/rules');
  if (clean === 'discussion' || clean.startsWith('discussion/')) return sectionResult('community', '#discussion');
  if (clean === 'suggestions' || clean.startsWith('suggestions/')) return sectionResult('community', '#suggestions');
  if (clean === 'community' || clean.startsWith('community/')) return blank('community', 'Community', null);

  if (clean === 'leaderboard') return sectionResult('compete', '#leaderboard');
  if (clean === 'match') return sectionResult('compete', '#match');
  if (clean === 'pk' || clean.startsWith('pk/')) return sectionResult('compete', '#pk');
  if (clean === 'online') return sectionResult('compete', '#online');

  if (clean === 'notifications') return toolResult('notifications', '#notifications');
  if (clean === 'friends' || clean.startsWith('friends/')) return toolResult('messages', '#friends');
  if (clean === 'profile' || clean === 'account' || clean === 'history' || clean === 'achievements') {
    return toolResult('account', '#profile');
  }
  if (clean === 'journey') return toolResult('account', '#journey', true);
  if (clean === 'settings') return toolResult('account', '#settings', true);
  if (clean === 'search') return toolResult('search', '#search', true);

  return { section: null, directory: { label: 'Stellafolk', items: [] }, active: null, placeholder: true };
}

function renderDirectory(context) {
  if (directoryList) {
    directoryList.replaceChildren();
    for (const item of context.directory.items) {
      if (hiddenPreviewRoutes.has(item.href)) continue;
      const listItem = document.createElement('li');
      listItem.className = 'sf-directory__item';
      const link = document.createElement('a');
      link.className = 'sf-directory__link';
      link.href = item.href;
      link.textContent = item.label;
      if (context.active === item.href) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
      listItem.append(link);
      directoryList.append(listItem);
    }
  }
  if (directoryLabel) directoryLabel.textContent = context.directory.label;
  if (directoryNav) directoryNav.setAttribute('aria-label', `${context.directory.label} directory`);
}

function syncPrimaryNavigation(context) {
  document.querySelectorAll('[data-nav-section]').forEach((link) => {
    if (context.section && link.dataset.navSection === context.section) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function syncPlaceholder(context) {
  if (!placeholder) return;
  const events = context.active === '#events';
  placeholder.querySelector('.events-empty').hidden = !events;
  placeholder.querySelector('.route-placeholder-note').hidden = events;
  placeholder.hidden = !context.placeholder;
  document.body.classList.toggle('sf-placeholder-route', context.placeholder);
  if (!context.placeholder) return;
  for (const selector of pageSelectors) {
    const node = document.querySelector(selector);
    if (node) node.hidden = true;
  }
}

function closeDirectoryMobile() {
  if (!directoryToggle || !directoryTrack) return;
  directoryToggle.setAttribute('aria-expanded', 'false');
  directoryTrack.classList.remove('is-open');
}

function syncRoute() {
  const context = resolveRoute(location.hash.slice(1));
  renderDirectory(context);
  syncPrimaryNavigation(context);
  syncPlaceholder(context);
  closeDirectoryMobile();
  closeMobileSearch();
  closeMobileDrawer();
  closeAccountMenu();  window.scrollTo(0, 0);
}

function closeMobileSearch() {
  if (!mobileSearchToggle || !mobileSearch) return;
  mobileSearchToggle.setAttribute('aria-expanded', 'false');
  mobileSearch.hidden = true;
}

function closeMobileDrawer() {
  if (!mobileMenuToggle || !mobileDrawer) return;
  mobileMenuToggle.setAttribute('aria-expanded', 'false');
  mobileDrawer.hidden = true;
}

function closeAccountMenu() {
  if (!accountChip || !accountPopover) return;
  accountChip.setAttribute('aria-expanded', 'false');
  accountPopover.hidden = true;
}

// Build the mobile drawer from the same navigation map so desktop and mobile stay in sync.
function renderMobileDrawer() {
  if (!mobileDrawer) return;
  let soundOn = true;
  try { soundOn = localStorage.getItem('sweetfrog-sound') !== 'off'; } catch {}
  const primary = sections.map((section) =>
    `<a class="sf-mobile-drawer__link" href="${section.href}" data-mobile-section="${section.key}"><span>${section.label}</span></a>`
  ).join('');
  mobileDrawer.innerHTML = `
    <div class="sf-mobile-drawer__section">Primary</div>
    ${primary}
    <div class="sf-mobile-drawer__section">Tools</div>
    ${hiddenPreviewRoutes.has('#search') ? '' : '<a class="sf-mobile-drawer__link" href="#search"><span>Search</span></a>'}
    <a class="sf-mobile-drawer__link" href="#notifications"><span>Notifications</span></a>
    <a class="sf-mobile-drawer__link" href="#friends"><span>Messages</span></a>
    <button class="sf-mobile-drawer__link" type="button" data-mobile-sound><span>Sound</span><span data-mobile-sound-state>${soundOn ? 'On' : 'Muted'}</span></button>
  `;
  const soundButton = mobileDrawer.querySelector('[data-mobile-sound]');
  soundButton?.addEventListener('click', () => {
    document.querySelector('#sound-toggle')?.click();
    requestAnimationFrame(() => {
      const pressed = document.querySelector('#sound-toggle')?.getAttribute('aria-pressed') === 'true';
      const state = soundButton.querySelector('[data-mobile-sound-state]');
      if (state) state.textContent = pressed ? 'On' : 'Muted';
    });
  });
}

function searchFrom(form) {
  form.querySelector('input')?.blur();
  closeMobileSearch();
  closeMobileDrawer();
  if (location.hash === '#search') syncRoute();
  else location.hash = 'search';
}

// Toggles
mobileSearchToggle?.addEventListener('click', () => {
  const open = mobileSearchToggle.getAttribute('aria-expanded') !== 'true';
  mobileSearchToggle.setAttribute('aria-expanded', String(open));
  if (mobileSearch) mobileSearch.hidden = !open;
  closeMobileDrawer();
  if (open) mobileSearch?.querySelector('input')?.focus();
});

mobileMenuToggle?.addEventListener('click', () => {
  const open = mobileMenuToggle.getAttribute('aria-expanded') !== 'true';
  mobileMenuToggle.setAttribute('aria-expanded', String(open));
  if (mobileDrawer) mobileDrawer.hidden = !open;
  closeMobileSearch();
  closeAccountMenu();
});

directoryToggle?.addEventListener('click', () => {
  if (!directoryTrack || !directoryToggle) return;
  const open = directoryToggle.getAttribute('aria-expanded') !== 'true';
  directoryToggle.setAttribute('aria-expanded', String(open));
  directoryTrack.classList.toggle('is-open', open);
});

document.querySelectorAll('[data-sf-search-form]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    searchFrom(form);
  });
});

mobileDrawer?.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMobileDrawer();
});

// Account / avatar menu
accountChip?.addEventListener('click', (event) => {
  if (!accountChip.classList.contains('signed-in') || !accountPopover) return;
  event.preventDefault();
  const open = accountPopover.hidden;
  accountPopover.hidden = !open;
  accountChip.setAttribute('aria-expanded', String(open));
});

accountMenu?.addEventListener('click', (event) => {
  if (event.target.closest('[data-account-link]')) closeAccountMenu();
});

accountLogout?.addEventListener('click', () => {
  closeAccountMenu();
  window.dispatchEvent(new Event('sweetfrog:logout'));
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('#sf-account')) closeAccountMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (accountPopover && !accountPopover.hidden) {
    closeAccountMenu();
    accountChip?.focus();
    return;
  }
  if (mobileSearch && !mobileSearch.hidden) {
    closeMobileSearch();
    mobileSearchToggle?.focus();
    return;
  }
  if (mobileDrawer && !mobileDrawer.hidden) {
    closeMobileDrawer();
    mobileMenuToggle?.focus();
    return;
  }
  closeDirectoryMobile();
});

window.addEventListener('hashchange', syncRoute);
renderMobileDrawer();
syncRoute();
