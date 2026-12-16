(() => {
  const menuTriggers = [...document.querySelectorAll('[data-menu-trigger]')];

  function closeMenus() {
    menuTriggers.forEach((trigger) => {
      trigger.setAttribute('aria-expanded', 'false');
      const panel = document.getElementById(trigger.getAttribute('aria-controls'));
      if (panel) panel.hidden = true;
    });
  }

  menuTriggers.forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      const panel = document.getElementById(trigger.getAttribute('aria-controls'));
      if (!panel) return;

      const willOpen = trigger.getAttribute('aria-expanded') !== 'true';
      closeMenus();

      if (willOpen) {
        trigger.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
      }
    });
  });

  document.addEventListener('pointerdown', (event) => {
    if (
      event.target.closest('[data-menu-trigger]') ||
      event.target.closest('.nasa-dropdown') ||
      event.target.closest('.nasa-mega-menu')
    ) {
      return;
    }
    closeMenus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeMenus();
      const openTrigger = menuTriggers.find(
        (trigger) => trigger.getAttribute('aria-expanded') === 'true'
      );
      openTrigger?.focus();
    }
  });

  // Mobile search drawer
  const searchToggle = document.querySelector('.nasa-mobile-search-toggle');
  const mobileSearch = document.getElementById('nasa-mobile-search');
  const mobileSearchInput = document.getElementById('nasa-mobile-search-input');
  const menuToggle = document.querySelector('.nasa-mobile-menu-toggle');
  const mobileDrawer = document.getElementById('nasa-mobile-drawer');

  function setMobilePanel(toggle, panel, open) {
    toggle.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  }

  searchToggle?.addEventListener('click', () => {
    const willOpen = searchToggle.getAttribute('aria-expanded') !== 'true';
    setMobilePanel(searchToggle, mobileSearch, willOpen);
    if (menuToggle && mobileDrawer) setMobilePanel(menuToggle, mobileDrawer, false);
    if (willOpen) mobileSearchInput?.focus();
  });

  menuToggle?.addEventListener('click', () => {
    const willOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
    setMobilePanel(menuToggle, mobileDrawer, willOpen);
    if (searchToggle && mobileSearch) setMobilePanel(searchToggle, mobileSearch, false);
  });

  // Keep one mobile accordion section open at a time.
  const mobileDetails = [...document.querySelectorAll('.nasa-mobile-drawer details')];
  mobileDetails.forEach((detail) => {
    detail.addEventListener('toggle', () => {
      if (!detail.open) return;
      mobileDetails.forEach((other) => {
        if (other !== detail) other.open = false;
      });
    });
  });

  // Mobile secondary directory bar
  const directoryToggle = document.querySelector('.nasa-directory__mobile-toggle');
  const directoryTrack = document.getElementById('hds-secondary-nav-track');
  directoryToggle?.addEventListener('click', () => {
    const willOpen = directoryToggle.getAttribute('aria-expanded') !== 'true';
    directoryToggle.setAttribute('aria-expanded', String(willOpen));
    directoryTrack.classList.toggle('is-open', willOpen);
  });

  // Demo-only links and search behavior. Replace these with real URLs/endpoints.
  document.querySelectorAll('a[href="#"]').forEach((link) => {
    link.addEventListener('click', (event) => event.preventDefault());
  });

  document.querySelectorAll('form.nasa-search').forEach((form) => {
    form.addEventListener('submit', (event) => event.preventDefault());
  });

  document.querySelector('.nasa-mobile-search__submit')?.addEventListener('click', () => {
    mobileSearchInput?.focus();
  });
})();
