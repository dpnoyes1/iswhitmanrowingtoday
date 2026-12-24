// Shared by the practice page (index.html) and the season calendar
// (calendar/index.html): reads the Google Sheet and works out the practice
// status for a date, so both pages always agree.

// ----- CONFIG: fill these in from your Google Sheet -----
// SHEET_ID comes from the sheet's URL: .../d/SHEET_ID/edit
const SHEET_ID = '1c_h72UnGtO8P7U2iy6oPifMRiUG_rVsxAQlHhlyRCZ0';
const SEASONS_GID = '0';
const OVERRIDES_GID = '884628836';
const CALENDAR_GID = '20270301';   // "Calendar" tab: regattas, school days, milestones
// ----------------------------------------------------------

const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

// ----- WINTER SHIFTS: edit the times here if they change -----
// Winter practices run in two shifts, Girls and Boys on opposite ones.
//   Mon / Wed ............ Girls early, Boys late
//   Tue / Thu ............ Girls late,  Boys early
//   Fri (even date) ...... Girls early, Boys late
//   Fri (odd date) ....... Girls late,  Boys early
const WINTER_SHIFTS = {
  early: '3:30PM-5:30PM',
  late:  '5:00PM-7:00PM'
};

// Returns the two-line "Early: ... / Late: ..." shift text for a winter practice
// day, or null if the weekday has no shift pattern (Sat/Sun).
function winterShiftText(date) {
  const day = date.getDay();
  let girlsEarly;
  if (day === 1 || day === 3) girlsEarly = true;
  else if (day === 2 || day === 4) girlsEarly = false;
  else if (day === 5) girlsEarly = date.getDate() % 2 === 0;
  else return null;

  const early = girlsEarly ? 'Girls' : 'Boys';
  const late  = girlsEarly ? 'Boys'  : 'Girls';
  return 'Early: ' + early + '\nLate: ' + late;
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

// An override for the date wins, and its Reason (if given) is shown
// as-is. Otherwise, use the season's weekly pattern, with the reason
// shown as "Standard Schedule" (or the Early/Late squads on a
// winter YES day). If neither applies, default to NO.
function detailsFor(date, seasons, overrides) {
  const season = seasons.find(s => {
    const start = parseDate(s['Start Date']);
    const end = parseDate(s['End Date']);
    return start && end && date >= start && date <= end;
  });
  const isWinter = !!season &&
    (season['Season'] || '').trim().toLowerCase() === 'winter';

  // Default text for a YES day: shift times in winter, otherwise standard.
  const shiftText = isWinter ? winterShiftText(date) : null;
  function yesText() {
    return shiftText || 'Standard Schedule';
  }
  // Flags Early/Late text so the card can style it and show the shift key.
  function result(status, reason) {
    return { status, reason, inSeason: !!season, shifts: !!shiftText && reason === shiftText };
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
    return { ...result(status, reason), isOverride: true, fromForm: !!reasonRaw };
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
