// Shared by the practice page (index.html) and the season calendar
// (calendar/index.html): reads the Google Sheet and works out the practice
// status for a date, so both pages always agree.

// ----- CONFIG: fill these in from your Google Sheet -----
// SHEET_ID comes from the sheet's URL: .../d/SHEET_ID/edit
const SHEET_ID = '1c_h72UnGtO8P7U2iy6oPifMRiUG_rVsxAQlHhlyRCZ0';
const SEASONS_GID = '0';
const OVERRIDES_GID = '884628836';
const CALENDAR_GID = '20270301';   // "Calendar" tab: regattas, school days, milestones
const SETTINGS_GID = '20270302';   // "Settings" tab: shift times, shift pattern, weekend note
// ----------------------------------------------------------

const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

// Values from the "Settings" tab, keyed by the Setting column. Schedule
// details belong there, not in this file.
const settings = {};

async function loadSettings() {
  try {
    (await fetchTab(SETTINGS_GID)).forEach(r => {
      settings[(r['Setting'] || '').trim().toLowerCase()] = (r['Value'] || '').trim();
    });
  } catch (err) {
    // The pages still work without it, just with no shift details.
    console.error(err);
  }
}

function setting(name) {
  return settings[name.toLowerCase()] || '';
}

// Returns the two-line "Early: ... / Late: ..." text for a date in the shift
// season, or null if the Settings tab lists no shifts for that day.
function shiftTextFor(date) {
  const day = WEEKDAYS[date.getDay()] + ' shifts';
  const parity = date.getDate() % 2 === 0 ? ', even dates' : ', odd dates';
  const [early, late] = (setting(day + parity) || setting(day)).split('/').map(s => s.trim());
  return early && late ? 'Early: ' + early + '\nLate: ' + late : null;
}

// Loads a sheet tab via a <script> tag instead of fetch(). Script tags
// aren't subject to CORS the way fetch requests are, which sidesteps
// the "Failed to fetch" error Google's export links were triggering.
function loadTab(gid) {
  return new Promise((resolve, reject) => {
    const callbackName = 'gvizCallback_' + gid + '_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out loading sheet data (gid ' + gid + ')'));
    }, 8000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = function (data) {
      cleanup();
      resolve(data);
    };

    script.onerror = function () {
      cleanup();
      reject(new Error('Failed to load sheet data (gid ' + gid + ')'));
    };

    script.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID +
      '/gviz/tq?gid=' + gid + '&headers=1&tqx=responseHandler:' + callbackName;
    document.body.appendChild(script);
  });
}

// Converts the gviz table response into the same shape our lookup
// logic expects: an array of objects keyed by column header.
function tableToObjects(data) {
  const cols = data.table.cols.map(c => c.label || c.id);
  return data.table.rows.map(r => {
    const obj = {};
    cols.forEach((label, i) => {
      const cell = r.c[i];
      if (!cell) { obj[label] = ''; return; }
      obj[label] = (cell.f != null) ? cell.f : (cell.v != null ? String(cell.v) : '');
    });
    return obj;
  });
}

async function fetchTab(gid) {
  const data = await loadTab(gid);
  return tableToObjects(data);
}

function parseDate(str) {
  if (!str) return null;
  const d = new Date(str);
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

function sameDay(a, b) {
  return a && b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function normalizeStatus(v) {
  const s = (v || '').trim().toUpperCase();
  if (s === 'YES') return 'YES';
  if (s === 'PARTIAL') return 'PARTIAL';
  if (s === 'CHANGE') return 'CHANGE';
  if (s === 'REGATTA') return 'REGATTA';
  return 'NO';
}

function isShiftSeason(season) {
  return !!season && !!setting('Shift season') &&
    (season['Season'] || '').trim().toLowerCase() === setting('Shift season').toLowerCase();
}

function isRegattaRow(row) {
  return (row['Type'] || '').trim().toLowerCase() === 'regatta';
}

// Turns the Calendar tab's regattas into the entries a race day needs: NO
// practice, plus REGATTA for the home page banner. They go ahead of the form
// rows, so a form entry for the same date still wins.
function withRegattas(calendarRows, formRows) {
  const entries = [];
  calendarRows.forEach(r => {
    const start = parseDate(r['Start Date']);
    const title = (r['Title'] || '').trim();
    if (!start || !title || !isRegattaRow(r)) return;
    const end = parseDate(r['End Date']) || start;
    let d = start;
    do {
      ['NO', 'REGATTA'].forEach(status =>
        entries.push({ 'Date': d, 'Status': status, 'Reason': title, fromCalendar: true }));
      d = addDays(d, 1);
    } while (d <= end);
  });
  return [...entries, ...formRows];
}

// An override for the date wins, and its Reason (if given) is shown
// as-is. Otherwise, use the season's weekly pattern, with the reason
// shown as "Standard Schedule" (or the Early/Late squads on a
// YES day in the shift season). If neither applies, default to NO.
function detailsFor(date, seasons, overrides) {
  const season = seasons.find(s => {
    const start = parseDate(s['Start Date']);
    const end = parseDate(s['End Date']);
    return start && end && date >= start && date <= end;
  });

  // Default text for a YES day: squads in the shift season, otherwise standard.
  const shiftText = isShiftSeason(season) ? shiftTextFor(date) : null;
  function yesText() {
    return shiftText || 'Standard Schedule';
  }
  // Flags Early/Late text so the card can style it and show the shift key.
  function result(status, reason) {
    return { status, reason, inSeason: !!season, shiftSeason: isShiftSeason(season),
      shifts: !!shiftText && reason === shiftText };
  }

  // Newest form submission wins if a date was entered more than once
  // (form rows are appended in the order they're submitted).
  const override = [...overrides].reverse().find(o =>
    sameDay(parseDate(o['Date']), date) && normalizeStatus(o['Status']) !== 'REGATTA'
  );
  if (override) {
    const status = normalizeStatus(override['Status']);
    const reasonRaw = (override['Reason'] || '').trim();
    let reason;
    if (reasonRaw) reason = reasonRaw;
    else if (status === 'PARTIAL') reason = 'Check Slack for Details';
    else if (status === 'CHANGE') reason = 'Practice Time Changed: Check Slack';
    else if (status === 'YES') reason = yesText();
    else reason = 'Standard Schedule';
    return { ...result(status, reason), isOverride: true, fromForm: !!reasonRaw,
      isRegatta: !!override.fromCalendar };
  }

  const status = season ? normalizeStatus(season[WEEKDAYS[date.getDay()]]) : 'NO';
  return result(status, status === 'YES' ? yesText() : 'Standard Schedule');
}

function statusClass(status) {
  if (status === 'YES') return 'is-yes';
  if (status === 'PARTIAL') return 'is-partial';
  if (status === 'CHANGE') return 'is-change';
  return 'is-no';
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function longDate(date) {
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

function shortDate(date) {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
