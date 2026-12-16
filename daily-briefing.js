const page = document.querySelector('#daily-briefing-page');
const list = document.querySelector('#daily-list');

const FEED_URL = 'https://www.nasa.gov/feed/';
const CACHE_KEY = 'stellafolk-daily-briefing-v1';
const ITEM_LIMIT = 5;

// Safe snapshot of the five items available when this page was built. The live
// NASA RSS feed replaces it automatically whenever the Daily Briefing opens.
const FALLBACK_ITEMS = [
  {
    title: 'Contractor to Civil Servant: NASA Welcomes Micah Jones',
    link: 'https://www.nasa.gov/centers-and-facilities/stennis/contractor-to-civil-servant-micah-jones/',
    image: './assets/daily/micah-jones.jpg',
    readTime: '3 min read',
    excerpt: 'What does a highly specialized plumber for rockets look like? Meet Micah Jones. He will humbly tell you he, “puts tubing and components together to make things work” at NASA’s Stennis Space Center near Bay St. Louis, Mississippi. For nearly…',
    date: 'December 16, 2026',
    type: 'Article'
  },
  {
    title: 'NASA’s Hubble Catches an Exploding Star',
    link: 'https://science.nasa.gov/missions/hubble/nasas-hubble-catches-an-exploding-star/',
    image: './assets/daily/hubble-sn2023ono.jpg',
    readTime: '2 min read',
    excerpt: 'This Hubble image builds on one of the mission’s defining scientific legacies: measuring the expansion rate of the universe, or the Hubble Constant.',
    date: 'December 16, 2026',
    type: 'Article'
  },
  {
    title: 'APOD: 2026 December 16 – LBN 777: the Baby Eagle Nebula',
    link: 'https://science.nasa.gov/image-article/apod-2026-december-16-lbn-777-the-baby-eagle-nebula/',
    image: './assets/daily/apod-lbn-777.jpg',
    readTime: '1 min read',
    excerpt: 'From Baby Eagle to baby stars! Today’s image reveals LBN 777, also known as the Baby Eagle Nebula: a faint reflection nebula in the Taurus Molecular Cloud, where starlight scatters off tiny dust grains as new stars form.',
    date: 'December 16, 2026',
    type: 'Image Article'
  },
  {
    title: 'Aqua Satellite Eyes Punjab Fires',
    link: 'https://science.nasa.gov/earth/earth-observatory/aqua-satellite-eyes-punjab-fires/',
    image: './assets/daily/aqua-punjab-fires.jpg',
    readTime: '6 min read',
    excerpt: 'The aging satellite’s changing orbit provided an unusual glimpse of late-afternoon crop fires in northern India.',
    date: 'December 16, 2026',
    type: 'Article'
  },
  {
    title: 'Making an Impact: Johnson Recognizes Fall 2026 Interns and Mentors',
    link: 'https://www.nasa.gov/centers-and-facilities/johnson/making-an-impact-johnson-recognizes-fall-2026-interns-and-mentors/',
    image: './assets/daily/jsc-interns-2026.jpg',
    readTime: '8 min read',
    excerpt: 'Through NASA’s Office of STEM Engagement, interns contribute to agency projects while learning from NASA mentors and gaining the technical skills and hands-on experience needed to pursue careers in space exploration.',
    date: 'December 16, 2026',
    type: 'Article'
  }
];

const ARTICLE_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 0C3.5 0-.1 3.7 0 8.2.1 12.5 3.6 16 8 16c4.4 0 8-3.6 8-8C16 3.5 12.4 0 8 0Zm0 15.2C4 15.2.8 12 .8 8 .8 4 4 .8 8 .8c3.9 0 7.2 3.2 7.2 7.1 0 4-3.2 7.3-7.2 7.3Z"/><path d="M5.6 12c.8-.8 1.6-1.6 2.4-2.4.8.8 1.6 1.6 2.4 2.4V4H5.6v8Z"/></svg>';

let renderedItems = [];
let lastFetchAt = 0;
let fetchPromise = null;

function plainText(value) {
  if (!value) return '';
  const doc = new DOMParser().parseFromString(String(value), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

function childText(item, names) {
  const wanted = names.map((name) => name.toLowerCase());
  for (const child of item.children || []) {
    if (wanted.includes(String(child.nodeName).toLowerCase())) {
      return (child.textContent || '').trim();
    }
  }
  return '';
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function optimizeImageUrl(value) {
  const safe = safeUrl(value);
  if (!safe) return '';
  try {
    const url = new URL(safe);
    if (url.searchParams.has('w')) {
      url.searchParams.set('w', '600');
    } else if (/\.(?:jpe?g|png|webp)$/i.test(url.pathname)) {
      url.searchParams.set('w', '600');
    }
    return url.href;
  } catch {
    return safe;
  }
}

function trimExcerpt(value, limit = 250) {
  const text = String(value || '')
    .replace(/\s*\[\s*(?:…|\.\.\.)\s*\]\s*$/g, '')
    .replace(/…\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= limit) return text;
  const slice = text.slice(0, limit);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 120 ? slice.slice(0, lastSpace) : slice).replace(/[,;:.\s]+$/, '')}…`;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

function detectContentType(link, title) {
  const value = `${link} ${title}`.toLowerCase();
  if (value.includes('podcast')) return 'Podcast';
  if (value.includes('image-article') || value.includes('/apod') || value.startsWith('apod')) return 'Image Article';
  if (value.includes('press-release')) return 'Press Release';
  if (value.includes('feature')) return 'Feature';
  return 'Article';
}

function parseFeedItem(item) {
  const title = plainText(childText(item, ['title']));
  const link = safeUrl(childText(item, ['link']));
  const description = childText(item, ['description']);
  const content = childText(item, ['content:encoded', 'encoded']);
  const pubDate = childText(item, ['pubDate', 'pubdate']);
  if (!title || !link) return null;

  const contentDoc = new DOMParser().parseFromString(content, 'text/html');
  const fallbackMatch = FALLBACK_ITEMS.find((entry) => entry.link === link);
  const image = fallbackMatch?.image || optimizeImageUrl(
    contentDoc.querySelector('img[src]')?.getAttribute('src') ||
    childText(item, ['media:content']) ||
    ''
  );

  const paragraphs = [...contentDoc.querySelectorAll('p')]
    .map((node) => plainText(node.textContent))
    .filter(Boolean);

  let excerpt = plainText(description);
  if (/APOD Science|Archive Submissions Index|Today.?s APOD Archive/i.test(excerpt)) {
    const explanation = paragraphs.find((paragraph) => /^Explanation:/i.test(paragraph));
    if (explanation) excerpt = explanation.replace(/^Explanation:\s*/i, '');
  }
  if (!excerpt) excerpt = paragraphs.find((paragraph) => paragraph.length > 60) || '';
  if (!excerpt) excerpt = paragraphs.find((paragraph) => paragraph.length > 20) || '';
  excerpt = trimExcerpt(excerpt);

  const contentText = contentDoc.body.textContent || '';
  const readMatch = contentText.match(/(\d+)\s*min(?:ute)?s?\s*read/i);
  const wordCount = excerpt.split(/\s+/).filter(Boolean).length;
  const readTime = readMatch ? `${readMatch[1]} min read` : `${Math.max(1, Math.ceil(wordCount / 45))} min read`;

  return {
    title,
    link,
    image,
    readTime,
    excerpt,
    date: formatDate(pubDate),
    type: detectContentType(link, title)
  };
}

function parseRss(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) return [];
  return [...doc.querySelectorAll('item')]
    .slice(0, ITEM_LIMIT)
    .map(parseFeedItem)
    .filter((item) => item && item.title && item.link);
}

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && Array.isArray(cached.items) && cached.items.length === ITEM_LIMIT) {
      const items = cached.items
        .filter((item) => item && item.title && item.link && item.image)
        .map((item) => {
          const fallback = FALLBACK_ITEMS.find((entry) => entry.link === item.link);
          return fallback ? { ...item, image: fallback.image } : item;
        });
      if (items.length === ITEM_LIMIT) return items;
    }
  } catch {}
  return null;
}

function writeCache(items) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), items }));
  } catch {}
}

function createItem(item, index) {
  const article = document.createElement('article');
  article.className = 'daily-item';

  const thumbnail = document.createElement('a');
  thumbnail.className = 'daily-thumbnail';
  thumbnail.href = item.link;
  thumbnail.target = '_blank';
  thumbnail.rel = 'noopener noreferrer';
  thumbnail.setAttribute('aria-label', item.title);
  const figure = document.createElement('figure');
  figure.className = 'daily-media-background';
  const image = document.createElement('img');
  image.src = item.image;
  image.alt = '';
  image.loading = index === 0 ? 'eager' : 'lazy';
  image.decoding = 'async';
  image.addEventListener('error', () => {
    image.style.opacity = '0';
  });
  figure.append(image);
  thumbnail.append(figure);

  const body = document.createElement('div');
  body.className = 'daily-item__body';

  const heading = document.createElement('a');
  heading.className = 'daily-item__heading';
  heading.href = item.link;
  heading.target = '_blank';
  heading.rel = 'noopener noreferrer';
  const title = document.createElement('h2');
  title.textContent = item.title;
  heading.append(title);

  const readTime = document.createElement('div');
  readTime.className = 'daily-item__readtime';
  readTime.textContent = item.readTime || '1 min read';

  const excerpt = document.createElement('p');
  excerpt.className = 'daily-item__excerpt';
  excerpt.textContent = item.excerpt || '';

  const date = document.createElement('div');
  date.className = 'daily-item__meta daily-item__date';
  date.textContent = item.date || '';

  const type = document.createElement('div');
  type.className = 'daily-item__meta daily-item__type';
  const icon = document.createElement('span');
  icon.innerHTML = ARTICLE_ICON;
  const typeLabel = document.createElement('span');
  typeLabel.textContent = item.type || 'Article';
  type.append(icon, typeLabel);

  body.append(heading, readTime, excerpt, date, type);
  article.append(thumbnail, body);
  return article;
}

function render(items) {
  if (!list) return;
  renderedItems = items.slice(0, ITEM_LIMIT);
  const fragment = document.createDocumentFragment();
  renderedItems.forEach((item, index) => fragment.append(createItem(item, index)));
  list.replaceChildren(fragment);
  list.setAttribute('aria-busy', 'false');
}

async function fetchLatest() {
  if (fetchPromise) return fetchPromise;
  fetchPromise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(FEED_URL, {
        cache: 'no-store',
        headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`NASA feed returned ${response.status}`);
      const items = parseRss(await response.text());
      if (items.length < ITEM_LIMIT) throw new Error('NASA feed returned fewer than five items');
      lastFetchAt = Date.now();
      writeCache(items);
      render(items);
      return items;
    } catch {
      lastFetchAt = Date.now();
      return renderedItems;
    } finally {
      clearTimeout(timeout);
      fetchPromise = null;
    }
  })();
  return fetchPromise;
}

function isVisibleRoute() {
  const route = location.hash.slice(1).split('?')[0];
  return route === 'news' || route === 'daily-briefing';
}

function syncVisibility() {
  if (!page) return;
  const visible = isVisibleRoute();
  page.hidden = !visible;
  if (!visible) return;
  if (!renderedItems.length) render(readCache() || FALLBACK_ITEMS);
  if (Date.now() - lastFetchAt > 5 * 60 * 1000) fetchLatest();
}

if (page && list) {
  render(readCache() || FALLBACK_ITEMS);
  syncVisibility();
  window.addEventListener('hashchange', syncVisibility);
  setInterval(() => {
    if (!page.hidden && Date.now() - lastFetchAt > 30 * 60 * 1000) fetchLatest();
  }, 60 * 1000);
}
