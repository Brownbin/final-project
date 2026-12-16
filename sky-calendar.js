const Astronomy = window.Astronomy;
const page = document.querySelector('#sky-calendar-page');
const monthTitle = document.querySelector('#sky-month-title');
const calendarGrid = document.querySelector('#sky-calendar-grid');
const prevButton = document.querySelector('#sky-prev-month');
const nextButton = document.querySelector('#sky-next-month');
const todayButton = document.querySelector('#sky-today-button');
const selectedDateTitle = document.querySelector('#sky-selected-date');
const selectedEventsHost = document.querySelector('#sky-selected-events');
const timezoneNote = document.querySelector('#sky-timezone-note');
const upcomingList = document.querySelector('#sky-upcoming-list');
const upcomingNote = document.querySelector('#sky-upcoming-note');
const dialog = document.querySelector('#sky-event-dialog');
const dialogContent = document.querySelector('#sky-event-content');
const dialogClose = document.querySelector('#sky-event-close');

const DAY_MS = 86400000;
const MIN_MONTH = { year: 2026, month: 11 };
const MAX_MONTH = { year: 2027, month: 11 };
const RANGE_START = new Date('2026-12-01T00:00:00Z');
const RANGE_END = new Date('2027-12-31T23:59:59Z');

const CATEGORY_META = {
  moon: { label: 'Moon', color: '#0b3d91' },
  meteor: { label: 'Meteor Shower', color: '#6450a1' },
  eclipse: { label: 'Eclipse', color: '#c7322b' },
  planet: { label: 'Planet', color: '#12796f' },
  season: { label: 'Season', color: '#9a671e' },
  mission: { label: 'Mission', color: '#2b64a5' }
};

const pad2 = (number) => String(number).padStart(2, '0');
const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
const zoneFormatter = new Intl.DateTimeFormat('en-US', { timeZone: localTimeZone, timeZoneName: 'short' });
const zoneAbbr = zoneFormatter.formatToParts(new Date()).find((part) => part.type === 'timeZoneName')?.value || localTimeZone;

function dateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function addDaysKey(key, days) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

function compareKeys(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function formatDateLongKey(key) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  }).format(parseDateKey(key));
}

function formatDateShortKey(key) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric'
  }).format(parseDateKey(key));
}

function formatMonthYear(year, month) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
}

function formatTimeOnly(date) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  }).format(date);
}

function formatDateTimeLong(date) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'long', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  }).format(date);
}

function eventDateKey(event) {
  return event.allDay ? event.dateKey : dateKey(new Date(event.startUTC));
}

function eventSortTime(event) {
  if (event.allDay) return parseDateKey(event.dateKey).getTime();
  return new Date(event.startUTC).getTime();
}

function truncate(text, limit) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  const slice = clean.slice(0, limit);
  const space = slice.lastIndexOf(' ');
  return `${(space > limit * 0.55 ? slice.slice(0, space) : slice).replace(/[,;:.\s]+$/, '')}…`;
}

function buildMeteorEvents() {
  const definitions = [
    {
      id: 'meteor-geminids-2026', title: 'Geminids Meteor Shower Peak', shortTitle: 'Geminids',
      dateKey: '2026-12-13', activeStart: '2026-12-04', activeEnd: '2026-12-17', peak: 'Dec 13–14',
      summary: 'One of the year’s best meteor showers peaks overnight Dec 13–14. The crescent Moon sets early, leaving dark skies, and bright meteors are possible across the whole sky.',
      visibility: 'Worldwide; best from a dark site away from city lights', related: 'Gemini · Meteor Showers',
      how: 'Look up in any direction—you do not need to face Gemini. Give your eyes about 30 minutes to adapt to darkness.',
      source: 'NASA Science · Meteor Showers / What’s Up December 2026'
    },
    {
      id: 'meteor-quadrantids-2027', title: 'Quadrantids Meteor Shower Peak', shortTitle: 'Quadrantids',
      dateKey: '2027-01-03', activeStart: '2026-12-28', activeEnd: '2027-01-12', peak: 'Jan 3–4',
      summary: 'The Quadrantids produce a short, sharp peak overnight Jan 3–4. The radiant is near Boötes, with the best viewing from the Northern Hemisphere.',
      visibility: 'Northern Hemisphere best; worldwide at lower rates', related: 'Boötes · Meteor Showers',
      how: 'Find a wide view of the sky away from lights and watch the northern sky after midnight; the shower’s peak is brief.',
      source: 'NASA Science · Meteor Showers'
    },
    {
      id: 'meteor-lyrids-2027', title: 'Lyrids Meteor Shower Peak', shortTitle: 'Lyrids',
      dateKey: '2027-04-21', activeStart: '2027-04-14', activeEnd: '2027-04-30', peak: 'Apr 21–22',
      summary: 'The Lyrids peak overnight April 21–22, producing fast meteors from debris left by Comet Thatcher. The radiant is in Lyra.',
      visibility: 'Worldwide; Northern Hemisphere favored', related: 'Lyra · Comet Thatcher',
      how: 'After midnight, look high in the eastern sky. A wide view and a dark site give the best chance to catch bright Lyrids.',
      source: 'NASA Science · Meteor Showers'
    },
    {
      id: 'meteor-eta-aquariids-2027', title: 'Eta Aquariids Meteor Shower Peak', shortTitle: 'Eta Aquariids',
      dateKey: '2027-05-05', activeStart: '2027-04-19', activeEnd: '2027-05-28', peak: 'May 5–6',
      summary: 'The Eta Aquariids peak overnight May 5–6. These meteors are dust from Halley’s Comet and are strongest before dawn, especially in the Southern Hemisphere.',
      visibility: 'Southern Hemisphere best; visible farther north before dawn', related: 'Aquarius · Halley’s Comet',
      how: 'Look low in the east before dawn. A clear view of the horizon helps, especially from the Northern Hemisphere.',
      source: 'NASA Science · Meteor Showers'
    },
    {
      id: 'meteor-southern-delta-aquariids-2027', title: 'Southern Delta Aquariids Meteor Shower Peak', shortTitle: 'Delta Aquariids',
      dateKey: '2027-07-30', activeStart: '2027-07-12', activeEnd: '2027-08-23', peak: 'Jul 30–31',
      summary: 'The Southern Delta Aquariids peak overnight July 30–31, delivering a steady stream of faint meteors that are strongest from the Southern Hemisphere.',
      visibility: 'Southern Hemisphere best; visible at lower rates in the north', related: 'Aquarius · Meteor Showers',
      how: 'Watch after midnight with a wide view of the sky. Let your eyes adapt for at least 30 minutes and avoid looking at a phone screen.',
      source: 'NASA Science · Meteor Showers'
    },
    {
      id: 'meteor-perseids-2027', title: 'Perseids Meteor Shower Peak', shortTitle: 'Perseids',
      dateKey: '2027-08-12', activeStart: '2027-07-17', activeEnd: '2027-08-24', peak: 'Aug 12–13',
      summary: 'The Perseids peak overnight Aug 12–13, with bright, fast meteors from Comet Swift–Tuttle. The shower is strongest from the Northern Hemisphere.',
      visibility: 'Northern Hemisphere best; worldwide at lower rates', related: 'Perseus · Comet Swift–Tuttle',
      how: 'Look toward the northeastern sky after midnight, but scan broadly—meteors can appear across the whole sky.',
      source: 'NASA Science · Meteor Showers'
    },
    {
      id: 'meteor-orionids-2027', title: 'Orionids Meteor Shower Peak', shortTitle: 'Orionids',
      dateKey: '2027-10-21', activeStart: '2027-10-02', activeEnd: '2027-11-07', peak: 'Oct 21–22',
      summary: 'The Orionids peak overnight Oct 21–22. They are fast meteors produced by dust from Halley’s Comet, radiating from Orion.',
      visibility: 'Worldwide; best after midnight from a dark site', related: 'Orion · Halley’s Comet',
      how: 'Look high in the sky after midnight, near the Orion–Gemini region, while keeping a wide field of view.',
      source: 'NASA Science · Meteor Showers'
    },
    {
      id: 'meteor-leonids-2027', title: 'Leonids Meteor Shower Peak', shortTitle: 'Leonids',
      dateKey: '2027-11-16', activeStart: '2027-11-06', activeEnd: '2027-11-30', peak: 'Nov 16–17',
      summary: 'The Leonids peak overnight Nov 16–17, with fast meteors from Comet Tempel–Tuttle radiating from Leo.',
      visibility: 'Worldwide; best after midnight away from city lights', related: 'Leo · Comet Tempel–Tuttle',
      how: 'Look toward Leo after midnight. Scan a broad area of the sky and give your eyes time to adjust to darkness.',
      source: 'NASA Science · Meteor Showers'
    }
  ];
  return definitions.map((item) => ({
    ...item, category: 'meteor', allDay: true, calendarDays: 2,
    timeNote: `Peak night · ${item.peak}`, equipment: 'Naked eye · wide view of the sky',
    safety: 'Choose a safe location away from traffic, dress for the weather, and avoid bright lights or phone screens.',
    cloudy: 'Watch a meteor livestream or try again on an adjacent night around the peak.'
  }));
}
function buildEclipseEvents() {
  return [
    {
      id: 'eclipse-annular-solar-2027-02-06', title: 'Annular Solar Eclipse', shortTitle: 'Solar Eclipse',
      category: 'eclipse', startUTC: '2027-02-06T16:00:47Z', durationMinutes: 180,
      summary: 'Greatest eclipse occurs at 16:00 UTC. The annular path crosses Chile, Argentina, and the Atlantic, while a partial eclipse is visible across southern South America, Antarctica, and western and southern Africa.',
      visibility: 'Southern South America, Antarctica, western and southern Africa; annular path: Chile, Argentina, Atlantic',
      equipment: 'Certified solar eclipse glasses or indirect projection',
      how: 'Use eclipse glasses throughout the partial and annular phases. For a magnified view, use a telescope with a certified front solar filter.',
      safety: 'Never look directly at the Sun without certified eye protection. Ordinary sunglasses, smoked glass, and unfiltered telescopes are unsafe.',
      cloudy: 'Watch a NASA or observatory livestream; the next total solar eclipse follows on Aug 2, 2027.',
      related: 'Sun · Moon · Eclipses', source: 'Eclipse Predictions by Fred Espenak, NASA/GSFC'
    },
    {
      id: 'eclipse-penumbral-lunar-2027-02-20', title: 'Penumbral Lunar Eclipse', shortTitle: 'Lunar Eclipse',
      category: 'eclipse', startUTC: '2027-02-20T23:14:06Z', durationMinutes: 180,
      summary: 'Greatest eclipse occurs at 23:14 UTC. The Moon passes through Earth’s outer penumbral shadow, producing a subtle gradual dimming.',
      visibility: 'Americas, Europe, Africa, Asia', equipment: 'Naked eye · binoculars optional',
      how: 'Watch the Moon over the eclipse window and compare its brightness with nearby stars; penumbral dimming is subtle.',
      safety: 'Safe to view with the naked eye and ordinary binoculars.',
      cloudy: 'Watch a livestream or check back for the penumbral lunar eclipses on Jul 18 and Aug 17, 2027.',
      related: 'Moon · Earth’s shadow · Eclipses', source: 'Eclipse Predictions by Fred Espenak, NASA/GSFC'
    },
    {
      id: 'eclipse-penumbral-lunar-2027-07-18', title: 'Penumbral Lunar Eclipse', shortTitle: 'Lunar Eclipse',
      category: 'eclipse', startUTC: '2027-07-18T16:04:09Z', durationMinutes: 180,
      summary: 'Greatest eclipse occurs at 16:04 UTC. This subtle penumbral eclipse is visible from eastern Africa, Asia, Australia, and the Pacific.',
      visibility: 'Eastern Africa, Asia, Australia, Pacific', equipment: 'Naked eye · binoculars optional',
      how: 'Find the Moon above the horizon during the eclipse window and look for a gentle reduction in brightness.',
      safety: 'Safe to view with the naked eye and ordinary binoculars.',
      cloudy: 'Check a livestream or use the next lunar eclipse on Aug 17, 2027.',
      related: 'Moon · Earth’s shadow · Eclipses', source: 'Eclipse Predictions by Fred Espenak, NASA/GSFC'
    },
    {
      id: 'eclipse-total-solar-2027-08-02', title: 'Total Solar Eclipse', shortTitle: 'Total Solar Eclipse',
      category: 'eclipse', startUTC: '2027-08-02T10:07:49Z', durationMinutes: 210,
      summary: 'Greatest eclipse occurs at 10:07 UTC with a total phase lasting up to 6 minutes 23 seconds. Totality crosses Morocco, Spain, Algeria, Libya, Egypt, Saudi Arabia, Yemen, and Somalia.',
      visibility: 'Africa, Europe, Middle East, western and southern Asia; totality: Morocco, Spain, Algeria, Libya, Egypt, Saudi Arabia, Yemen, Somalia',
      equipment: 'Certified solar filters for all partial phases; eclipse glasses for direct viewing',
      how: 'Use certified solar filters during every partial phase. Only remove filters during the brief moments of totality if you are inside the path of totality.',
      safety: 'Never look at the Sun without certified solar protection except during complete totality. Always supervise children and use filters on all optics.',
      cloudy: 'Watch a NASA or observatory livestream, or check the next total solar eclipse path.',
      related: 'Sun · Moon · Totality · Eclipses', source: 'Eclipse Predictions by Fred Espenak, NASA/GSFC'
    },
    {
      id: 'eclipse-penumbral-lunar-2027-08-17', title: 'Penumbral Lunar Eclipse', shortTitle: 'Lunar Eclipse',
      category: 'eclipse', startUTC: '2027-08-17T07:14:59Z', durationMinutes: 180,
      summary: 'Greatest eclipse occurs at 07:14 UTC. This penumbral eclipse is visible from the Pacific and the Americas.',
      visibility: 'Pacific, Americas', equipment: 'Naked eye · binoculars optional',
      how: 'Watch the Moon during the eclipse window and compare its brightness with nearby stars.',
      safety: 'Safe to view with the naked eye and ordinary binoculars.',
      cloudy: 'Check a livestream or compare photographs taken across the eclipse window.',
      related: 'Moon · Earth’s shadow · Eclipses', source: 'Eclipse Predictions by Fred Espenak, NASA/GSFC'
    }
  ];
}

function buildMissionEvents() {
  return [{
    id: 'mission-europa-clipper-earth-flyby-2026', title: 'Europa Clipper Earth Gravity Assist', shortTitle: 'Europa Flyby',
    category: 'mission', dateKey: '2026-12-03', allDay: true, calendarDays: 1,
    timeNote: 'Spacecraft event · timing in mission updates',
    summary: 'NASA’s Europa Clipper swings past Earth for a gravity assist on its way to Jupiter and its icy moon Europa.',
    visibility: 'Global via NASA mission tracking', equipment: 'Online tracking · NASA’s Eyes on the Solar System',
    how: 'Follow NASA’s Eyes on the Solar System or mission updates to preview the flyby.',
    safety: 'No direct sky observation is required; follow official mission guidance.',
    cloudy: 'Not weather dependent.', related: 'Europa Clipper · Jupiter system',
    source: 'NASA Science · What’s Up December 2026'
  }];
}

function nearestPerigeeDays(time) {
  let best = Infinity;
  let apsis = Astronomy.SearchLunarApsis(new Date(time.getTime() - 8 * DAY_MS));
  for (let i = 0; i < 5; i++) {
    if (apsis.kind === 0) best = Math.min(best, Math.abs(apsis.time.date.getTime() - time.getTime()) / DAY_MS);
    apsis = Astronomy.NextLunarApsis(apsis);
  }
  return best;
}

function buildMoonEvents() {
  const events = [];
  const names = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
  const descriptions = [
    'The Moon passes between Earth and the Sun and is not visible in the night sky. The dark skies offer a good window for deep-sky observing.',
    'The Moon is half illuminated and visible during the afternoon and evening sky.',
    'The Moon is fully illuminated and rises near sunset, remaining visible through the night.',
    'The Moon is half illuminated and is best seen after midnight and in the morning sky.'
  ];
  const how = [
    'Use the dark night sky for stargazing; the Moon itself is too close to the Sun to observe.',
    'Look for the half-lit Moon in the evening sky, high enough for a clear view.',
    'Look east around sunset as the Moon rises; it stays visible all night.',
    'Look for the half-lit Moon after midnight and before sunrise.'
  ];
  let mq = Astronomy.SearchMoonQuarter(RANGE_START);
  while (mq.time.date <= RANGE_END) {
    const time = mq.time.date;
    const quarter = mq.quarter;
    let title = names[quarter];
    let shortTitle = names[quarter];
    let summary = descriptions[quarter];
    if (quarter === 2 && nearestPerigeeDays(time) < 1.2) {
      title = 'Full Moon · Supermoon';
      shortTitle = 'Supermoon';
      summary = 'The Moon reaches full phase close to perigee, so it appears slightly larger and brighter than an average full Moon.';
    }
    events.push({
      id: `moon-${time.toISOString().slice(0, 10)}-${quarter}`, title, shortTitle,
      category: 'moon', startUTC: time.toISOString(), durationMinutes: 30, summary,
      visibility: 'Worldwide (weather permitting)', equipment: 'Naked eye · binoculars optional',
      how: how[quarter], safety: 'Safe to view with the naked eye. Use a Moon filter with a telescope for comfort.',
      cloudy: 'Try again on an adjacent night or use a planetarium app / NASA Daily Moon Guide.',
      related: 'Moon · Daily Moon Guide', source: 'Astronomy Engine calculation'
    });
    mq = Astronomy.NextMoonQuarter(mq);
  }
  return events;
}

function buildSeasonEvents() {
  const definitions = {
    mar_equinox: { title: 'March Equinox', shortTitle: 'Equinox', summary: 'The Sun crosses the celestial equator, bringing the astronomical start of spring in the Northern Hemisphere and autumn in the Southern Hemisphere.' },
    jun_solstice: { title: 'June Solstice', shortTitle: 'Solstice', summary: 'The Sun reaches its northernmost point, bringing the longest day to the Northern Hemisphere and the shortest day to the Southern Hemisphere.' },
    sep_equinox: { title: 'September Equinox', shortTitle: 'Equinox', summary: 'The Sun crosses the celestial equator again, marking the start of autumn in the Northern Hemisphere and spring in the Southern Hemisphere.' },
    dec_solstice: { title: 'December Solstice', shortTitle: 'Solstice', summary: 'The Sun reaches its southernmost point, bringing the longest night to the Northern Hemisphere and the longest day to the Southern Hemisphere.' }
  };
  const events = [];
  for (const year of [2026, 2027]) {
    const seasons = Astronomy.Seasons(year);
    for (const [key, time] of Object.entries(seasons)) {
      if (time.date < RANGE_START || time.date > RANGE_END) continue;
      if (year === 2026 && key !== 'dec_solstice') continue;
      const def = definitions[key];
      events.push({
        id: `season-${key}-${year}`, title: def.title, shortTitle: def.shortTitle, category: 'season',
        startUTC: time.date.toISOString(), durationMinutes: 30, summary: def.summary,
        visibility: 'Worldwide · hemispheres experience opposite seasons', equipment: 'Naked eye · calendar',
        how: 'No equipment is needed. Note the sunset direction and the length of daylight on this date.',
        safety: 'Safe to observe; never look directly at the Sun without certified eye protection.',
        cloudy: 'Not weather dependent; use a planetarium app to visualize the Sun’s path.',
        related: 'Earth · Seasons · Sun', source: 'Astronomy Engine calculation'
      });
    }
  }
  return events;
}

function buildPlanetEvents() {
  const events = [];
  const superior = {
    Mars: { equipment: 'Naked eye; telescope for surface detail', how: 'Look for a bright orange-red point rising in the east around sunset and climbing high by midnight.' },
    Jupiter: { equipment: 'Naked eye; binoculars reveal the Galilean moons', how: 'Jupiter rises near sunset and is visible all night. Binoculars show its four largest moons; a telescope reveals cloud bands.' },
    Saturn: { equipment: 'Naked eye; telescope for the rings', how: 'Saturn rises near sunset and stays visible all night. A telescope is needed to see its rings clearly.' },
    Uranus: { equipment: 'Binoculars or telescope with a star chart', how: 'Use binoculars or a telescope with a current star chart; Uranus is too faint for most naked-eye viewers.' },
    Neptune: { equipment: 'Telescope with a star chart', how: 'Use a telescope and a current star chart; Neptune is too faint for naked-eye viewing.' }
  };
  for (const [body, info] of Object.entries(superior)) {
    let cursor = new Date('2026-12-01T00:00:00Z');
    while (true) {
      const time = Astronomy.SearchRelativeLongitude(body, 0, cursor);
      if (time.date > RANGE_END) break;
      events.push({
        id: `planet-${body.toLowerCase()}-opposition-${time.date.toISOString().slice(0, 10)}`,
        title: `${body} at Opposition`, shortTitle: `${body} Opposition`, category: 'planet',
        startUTC: time.date.toISOString(), durationMinutes: 120,
        summary: `${body} is opposite the Sun in Earth’s sky, rising around sunset and remaining visible all night.`,
        visibility: 'Worldwide; best with a clear view of the night sky', equipment: info.equipment, how: info.how,
        safety: 'Safe to view with the naked eye. Never point binoculars or a telescope at the Sun.',
        cloudy: 'Use a planetarium app or check back within the following weeks; the planet stays bright for weeks around opposition.',
        related: `${body} · Solar System Overview`, source: 'Astronomy Engine calculation'
      });
      cursor = new Date(time.date.getTime() + 30 * DAY_MS);
    }
  }
  for (const body of ['Mercury', 'Venus']) {
    let cursor = new Date('2026-12-01T00:00:00Z');
    while (true) {
      const event = Astronomy.SearchMaxElongation(body, cursor);
      if (event.time.date > RANGE_END) break;
      const isMorning = event.visibility === 'morning';
      events.push({
        id: `planet-${body.toLowerCase()}-elongation-${event.time.date.toISOString().slice(0, 10)}`,
        title: `${body} at Greatest Elongation`, shortTitle: `${body} Elongation`, category: 'planet',
        startUTC: event.time.date.toISOString(), durationMinutes: 90,
        summary: `${body} reaches its greatest separation from the Sun (${Math.round(event.elongation)}°) in the ${isMorning ? 'morning' : 'evening'} sky.`,
        visibility: `${isMorning ? 'Morning' : 'Evening'} sky, low near the horizon`, equipment: 'Naked eye · binoculars optional',
        how: isMorning ? 'Look low in the east 30–45 minutes before sunrise; a clear horizon helps.' : 'Look low in the west 30–45 minutes after sunset; a clear horizon helps.',
        safety: 'Safe to view with the naked eye, but never use binoculars or a telescope near the Sun.',
        cloudy: 'Use a planetarium app to check another morning or evening within the following week.',
        related: `${body} · Solar System Overview`, source: 'Astronomy Engine calculation'
      });
      cursor = new Date(event.time.date.getTime() + 15 * DAY_MS);
    }
  }
  return events;
}

function buildAllEvents() {
  return [
    ...buildMoonEvents(), ...buildSeasonEvents(), ...buildPlanetEvents(),
    ...buildMeteorEvents(), ...buildEclipseEvents(), ...buildMissionEvents()
  ].sort((a, b) => eventSortTime(a) - eventSortTime(b));
}
let events = [];
let eventById = new Map();
let eventsByDate = new Map();
let state = null;

function buildIndexes() {
  eventById = new Map(events.map((event) => [event.id, event]));
  eventsByDate = new Map();
  for (const event of events) {
    const key = eventDateKey(event);
    if (!eventsByDate.has(key)) eventsByDate.set(key, []);
    eventsByDate.get(key).push(event);
  }
  for (const list of eventsByDate.values()) list.sort((a, b) => eventSortTime(a) - eventSortTime(b));
}

function eventIsActiveOn(event, key) {
  return Boolean(event.activeStart && event.activeEnd && event.activeStart <= key && key <= event.activeEnd);
}

function selectedDayEvents(key) {
  const list = [...(eventsByDate.get(key) || [])];
  const directIds = new Set(list.map((event) => event.id));
  for (const event of events) {
    if (!directIds.has(event.id) && eventIsActiveOn(event, key)) list.push({ ...event, activeOnSelectedDay: true });
  }
  return list.sort((a, b) => eventSortTime(a) - eventSortTime(b));
}

function categoryColor(category) {
  return CATEGORY_META[category]?.color || '#0b3d91';
}

function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function eventTimeLabel(event) {
  if (event.allDay) return event.timeNote || 'All day · local evening';
  return formatDateTimeLong(new Date(event.startUTC));
}

function eventTimeOnlyLabel(event) {
  if (event.allDay) return event.timeNote || 'Local evening';
  return formatTimeOnly(new Date(event.startUTC));
}

function eventRangeLabel(event) {
  if (!event.activeStart || !event.activeEnd) return '';
  return `${formatDateShortKey(event.activeStart)} – ${formatDateShortKey(event.activeEnd)}`;
}

function makeCategoryBadge(event) {
  const meta = CATEGORY_META[event.category] || { label: event.category, color: '#0b3d91' };
  const badge = makeElement('span', 'sky-category', meta.label);
  badge.style.setProperty('--event-color', meta.color);
  return badge;
}

function renderCalendar() {
  if (!calendarGrid || !state) return;
  const year = state.viewYear;
  const month = state.viewMonth;
  monthTitle.textContent = formatMonthYear(year, month);
  prevButton.disabled = year === MIN_MONTH.year && month === MIN_MONTH.month;
  nextButton.disabled = year === MAX_MONTH.year && month === MAX_MONTH.month;

  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = dateKey(new Date());
  const fragment = document.createDocumentFragment();

  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  for (let i = 0; i < totalCells; i++) {
    const dayNumber = i - startOffset + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) {
      const blank = makeElement('div', 'sky-day sky-day--empty');
      blank.setAttribute('aria-hidden', 'true');
      fragment.append(blank);
      continue;
    }
    const key = `${year}-${pad2(month + 1)}-${pad2(dayNumber)}`;
    const dayEvents = eventsByDate.get(key) || [];
    const button = makeElement('button', 'sky-day');
    button.type = 'button';
    button.dataset.date = key;
    if (key === today) button.classList.add('is-today');
    if (key === state.selectedKey) button.classList.add('is-selected');
    const ariaParts = [formatDateLongKey(key)];
    if (dayEvents.length) ariaParts.push(`${dayEvents.length} event${dayEvents.length > 1 ? 's' : ''}: ${dayEvents.map((event) => event.title).join(', ')}`);
    button.setAttribute('aria-label', ariaParts.join('. '));

    const number = makeElement('span', 'sky-day__number');
    number.append(makeElement('span', '', String(dayNumber)));
    if (key === today) number.append(makeElement('span', 'sky-day__today-label', 'Today'));
    button.append(number);

    if (dayEvents.length) {
      const host = makeElement('span', 'sky-day__events');
      for (const event of dayEvents.slice(0, 2)) {
        const eventLine = makeElement('span', 'sky-day__event');
        const dot = makeElement('span', 'sky-day__dot');
        dot.style.setProperty('--event-color', categoryColor(event.category));
        eventLine.append(dot, makeElement('span', 'sky-day__event-text', event.shortTitle || event.title));
        host.append(eventLine);
      }
      if (dayEvents.length > 2) host.append(makeElement('span', 'sky-day__more', `+${dayEvents.length - 2} more`));
      button.append(host);
    }
    fragment.append(button);
  }
  calendarGrid.replaceChildren(fragment);
}

function createEventButton(event, className, upcoming = false) {
  const button = makeElement('button', className);
  button.type = 'button';
  button.dataset.eventId = event.id;

  const labelRow = makeElement('span', 'sky-event-label-row');
  labelRow.append(makeCategoryBadge(event));
  if (event.activeOnSelectedDay || (upcoming && event.activeOnUpcoming)) {
    labelRow.append(makeElement('span', 'sky-active-tag', 'Active'));
  }

  if (upcoming) {
    const dateRow = makeElement('span', 'sky-upcoming-card__date');
    const dateLabel = event.activeOnUpcoming ? 'Active now' : formatDateShortKey(eventDateKey(event));
    dateRow.append(makeElement('span', 'sky-upcoming-card__day', dateLabel));
    const timeLabel = event.activeOnUpcoming ? `Until ${formatDateShortKey(event.activeEnd)}` : eventTimeOnlyLabel(event);
    dateRow.append(makeElement('span', 'sky-upcoming-card__time', timeLabel));
    button.append(dateRow);
  }

  button.append(labelRow);
  button.append(makeElement('span', 'sky-event-title', event.title));
  if (!upcoming) {
    button.append(makeElement('span', 'sky-event-time', eventTimeLabel(event)));
    if (event.activeOnSelectedDay) button.append(makeElement('span', 'sky-event-time', `Active ${eventRangeLabel(event)}`));
  }
  button.append(makeElement('span', 'sky-event-meta', truncate(event.summary, upcoming ? 118 : 128)));
  button.append(makeElement('span', 'sky-detail-link', 'View details →'));
  return button;
}

function renderSelectedDay() {
  if (!state || !selectedEventsHost) return;
  selectedDateTitle.textContent = formatDateLongKey(state.selectedKey);
  timezoneNote.textContent = `Local time · ${localTimeZone} (${zoneAbbr})`;
  const dayEvents = selectedDayEvents(state.selectedKey);
  selectedEventsHost.replaceChildren();
  if (!dayEvents.length) {
    const empty = makeElement('div', 'sky-empty');
    empty.append(makeElement('p', '', 'No scheduled sky event on this date.'));
    const next = events.find((event) => compareKeys(eventDateKey(event), state.selectedKey) > 0);
    if (next) {
      const jump = makeElement('button', 'sky-btn', `Next: ${next.shortTitle || next.title}`);
      jump.type = 'button';
      jump.dataset.jumpDate = eventDateKey(next);
      empty.append(jump);
    }
    selectedEventsHost.append(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  dayEvents.forEach((event) => fragment.append(createEventButton(event, 'sky-selected-event')));
  selectedEventsHost.append(fragment);
}

function renderUpcoming() {
  if (!upcomingList || !state) return;
  const today = dateKey(new Date());
  const end = addDaysKey(today, 6);
  const upcoming = [];
  const included = new Set();
  for (const event of events) {
    const key = eventDateKey(event);
    if (key >= today && key <= end) {
      upcoming.push(event);
      included.add(event.id);
    }
  }
  for (const event of events) {
    if (included.has(event.id)) continue;
    if (event.activeStart && event.activeEnd && event.activeEnd >= today && event.activeStart <= end) {
      upcoming.push({ ...event, activeOnUpcoming: true });
      included.add(event.id);
    }
  }
  upcoming.sort((a, b) => {
    if (a.activeOnUpcoming && !b.activeOnUpcoming) return -1;
    if (!a.activeOnUpcoming && b.activeOnUpcoming) return 1;
    return eventSortTime(a) - eventSortTime(b);
  });
  upcomingList.replaceChildren();
  if (!upcoming.length) {
    upcomingList.append(makeElement('p', 'sky-empty', 'No major events in the next 7 days. Browse the calendar for the next month.'));
  } else {
    const fragment = document.createDocumentFragment();
    upcoming.slice(0, 6).forEach((event) => fragment.append(createEventButton(event, 'sky-upcoming-card', true)));
    upcomingList.append(fragment);
  }
  upcomingNote.textContent = `Next 7 days · times in ${zoneAbbr}`;
}

function renderAll() {
  if (!state) return;
  renderCalendar();
  renderSelectedDay();
  renderUpcoming();
}

function firstEventDateInMonth(year, month) {
  const prefix = `${year}-${pad2(month + 1)}-`;
  const keys = [...eventsByDate.keys()].filter((key) => key.startsWith(prefix)).sort();
  return keys[0] || `${prefix}01`;
}

function setSelectedDate(key) {
  state.selectedKey = key;
  const [year, month] = key.split('-').map(Number);
  state.viewYear = year;
  state.viewMonth = month - 1;
  renderAll();
}

function navigateMonth(delta) {
  if (!state) return;
  let total = state.viewYear * 12 + state.viewMonth + delta;
  const min = MIN_MONTH.year * 12 + MIN_MONTH.month;
  const max = MAX_MONTH.year * 12 + MAX_MONTH.month;
  total = Math.max(min, Math.min(max, total));
  state.viewYear = Math.floor(total / 12);
  state.viewMonth = total % 12;
  state.selectedKey = firstEventDateInMonth(state.viewYear, state.viewMonth);
  renderAll();
}
function localToIcsUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function icsEscape(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function downloadCalendarFile(event) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Stellafolk//Sky Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@stellafolk`,
    `DTSTAMP:${localToIcsUtc(new Date())}`,
    `SUMMARY:${icsEscape(event.title)}`,
    `DESCRIPTION:${icsEscape(`${event.summary}\n\n${event.how}\n\nSource: ${event.source}`)}`,
    'LOCATION:Sky Calendar · Stellafolk'
  ];
  if (event.allDay) {
    const start = eventDateKey(event).replace(/-/g, '');
    const end = addDaysKey(eventDateKey(event), event.calendarDays || 1).replace(/-/g, '');
    lines.push(`DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`);
  } else {
    const start = new Date(event.startUTC);
    const end = new Date(start.getTime() + (event.durationMinutes || 60) * 60000);
    lines.push(`DTSTART:${localToIcsUtc(start)}`, `DTEND:${localToIcsUtc(end)}`);
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `stellafolk-${event.id}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openEventDialog(eventId) {
  if (!dialog || !dialogContent || !eventById.has(eventId)) return;
  const event = eventById.get(eventId);
  dialogContent.replaceChildren();

  const labelRow = makeElement('div', 'sky-event-label-row');
  labelRow.append(makeCategoryBadge(event));
  if (eventIsActiveOn(event, dateKey(new Date()))) labelRow.append(makeElement('span', 'sky-active-tag', 'Active now'));

  const title = makeElement('h2', '', event.title);
  title.id = 'sky-event-title';
  const when = makeElement('p', 'sky-dialog__when', eventTimeLabel(event));
  const summary = makeElement('p', 'sky-dialog__summary', event.summary);

  const facts = makeElement('div', 'sky-dialog__facts');
  const factItems = [
    ['Visibility', event.visibility],
    ['Equipment', event.equipment],
    ['Related Star Map', event.related],
    ['Source', event.source]
  ];
  if (event.activeStart && event.activeEnd) factItems.push(['Active window', eventRangeLabel(event)]);
  for (const [label, value] of factItems) {
    const fact = makeElement('div', 'sky-dialog__fact');
    fact.append(makeElement('span', '', label), makeElement('strong', '', value));
    facts.append(fact);
  }

  const howSection = makeElement('section', 'sky-dialog__section');
  howSection.append(makeElement('h3', '', 'How to observe'), makeElement('p', '', event.how));
  const safetySection = makeElement('section', 'sky-dialog__section sky-dialog__safety');
  safetySection.append(makeElement('h3', '', 'Safety'), makeElement('p', '', event.safety));
  const cloudySection = makeElement('section', 'sky-dialog__section');
  cloudySection.append(makeElement('h3', '', 'Cloudy or poor skies?'), makeElement('p', '', event.cloudy));

  const actions = makeElement('div', 'sky-dialog__actions');
  const addButton = makeElement('button', 'sky-btn sky-btn--blue', 'Add to Calendar (.ics)');
  addButton.type = 'button';
  addButton.dataset.downloadIcs = event.id;
  const closeButton = makeElement('button', 'sky-btn', 'Close');
  closeButton.type = 'button';
  closeButton.dataset.closeDialog = 'true';
  actions.append(addButton, closeButton);

  dialogContent.append(labelRow, title, when, summary, facts, howSection, safetySection, cloudySection, actions);
  if (!dialog.open) dialog.showModal();
}

function closeDialog() {
  if (dialog?.open) dialog.close();
}

function syncVisibility() {
  if (!page) return;
  const visible = location.hash.slice(1).split('?')[0] === 'sky-calendar';
  page.hidden = !visible;
  if (visible) {
    renderAll();
    if (dialog?.open) closeDialog();
  }
}

function initialize() {
  if (!page) return;
  if (!Astronomy) {
    console.error('Sky Calendar requires the Astronomy Engine library.');
    return;
  }
  try {
    events = buildAllEvents();
  } catch (error) {
    console.warn('Sky Calendar using backup events:', error);
    events = [...buildMeteorEvents(), ...buildEclipseEvents(), ...buildMissionEvents()].sort((a, b) => eventSortTime(a) - eventSortTime(b));
  }
  buildIndexes();

  const now = new Date();
  const today = dateKey(now);
  const currentTotal = now.getFullYear() * 12 + now.getMonth();
  const minTotal = MIN_MONTH.year * 12 + MIN_MONTH.month;
  const maxTotal = MAX_MONTH.year * 12 + MAX_MONTH.month;
  const initialTotal = Math.max(minTotal, Math.min(maxTotal, currentTotal));
  state = {
    viewYear: Math.floor(initialTotal / 12),
    viewMonth: initialTotal % 12,
    selectedKey: today
  };
  if (currentTotal < minTotal || currentTotal > maxTotal || now.getMonth() !== state.viewMonth || now.getFullYear() !== state.viewYear) {
    state.selectedKey = firstEventDateInMonth(state.viewYear, state.viewMonth);
  }

  prevButton?.addEventListener('click', () => navigateMonth(-1));
  nextButton?.addEventListener('click', () => navigateMonth(1));
  todayButton?.addEventListener('click', () => {
    const key = dateKey(new Date());
    const rangeStart = `${MIN_MONTH.year}-${pad2(MIN_MONTH.month + 1)}-01`;
    const rangeEnd = `${MAX_MONTH.year}-${pad2(MAX_MONTH.month + 1)}-31`;
    if (key < rangeStart) setSelectedDate(firstEventDateInMonth(MIN_MONTH.year, MIN_MONTH.month));
    else if (key > rangeEnd) setSelectedDate(firstEventDateInMonth(MAX_MONTH.year, MAX_MONTH.month));
    else setSelectedDate(key);
  });

  page.addEventListener('click', (event) => {
    const dayButton = event.target.closest('button.sky-day[data-date]');
    if (dayButton) {
      setSelectedDate(dayButton.dataset.date);
      return;
    }
    const jumpButton = event.target.closest('[data-jump-date]');
    if (jumpButton) {
      setSelectedDate(jumpButton.dataset.jumpDate);
      return;
    }
    const eventButton = event.target.closest('[data-event-id]');
    if (eventButton) {
      openEventDialog(eventButton.dataset.eventId);
      return;
    }
    const downloadButton = event.target.closest('[data-download-ics]');
    if (downloadButton) {
      const item = eventById.get(downloadButton.dataset.downloadIcs);
      if (item) downloadCalendarFile(item);
      downloadButton.textContent = 'Downloaded ✓';
      setTimeout(() => { downloadButton.textContent = 'Add to Calendar (.ics)'; }, 1600);
      return;
    }
    if (event.target.closest('[data-close-dialog]')) closeDialog();
  });

  dialogClose?.addEventListener('click', closeDialog);
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog();
  });

  renderAll();
  syncVisibility();
  window.addEventListener('hashchange', syncVisibility);
}

initialize();
