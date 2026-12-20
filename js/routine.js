// routine.js
// Your FIXED daily basics: the things that are the same every day.
//   - wake and bed times
//   - gym session (from your upper/lower split)
//   - a work block on your income projects
//   - meals (breakfast, lunch, dinner, snacks)
//   - morning routine, stretches & mobility, night routine (lists you can edit)
//
// The routine itself lives in data.routine. What you ticked on a given day
// lives in data.days["2026-12-20"].basics, e.g. { wake: true, "meal:lunch": true }.
//
// NOTE: this file is loaded BEFORE storage.js, because storage.js needs
// defaultRoutine() when it first loads your data.

const GYM_SESSIONS = {
  upper: { label: 'Upper body', icon: '🏋️' },
  lower: { label: 'Lower body', icon: '🦵' },
  rest: { label: 'Rest day', icon: '😌' },
};

const MEALS = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snacks', label: 'Snacks' },
];

// The three lists you can edit (add, remove, reorder, rename).
const ROUTINE_LISTS = {
  morning: { title: 'Morning routine', addPlaceholder: 'Add a morning step…' },
  stretches: { title: 'Stretches & mobility', addPlaceholder: 'Add a stretch…' },
  night: { title: 'Night routine', addPlaceholder: 'Add a night step…' },
};

// What a brand-new routine looks like. Change anything in the app.
function defaultRoutine() {
  const items = (labels) => labels.map((label) => ({ id: makeId(), label }));
  return {
    wakeTime: '07:00',
    bedTime: '22:00',
    // Keys are days of the week, numbered the way JavaScript does it: 0 = Sunday ... 6 = Saturday.
    // Sat upper, Sun lower, Mon upper, Tue lower, Wed upper, Thu lower, Fri rest.
    gymSplit: { 6: 'upper', 0: 'lower', 1: 'upper', 2: 'lower', 3: 'upper', 4: 'lower', 5: 'rest' },
    morning: items(['Skin care (cleanse, moisturise, SPF)', 'Brush teeth', 'Glass of water', 'Get dressed']),
    night: items(['Skin care (cleanse, moisturise)', 'Brush teeth', 'Read for 20 minutes', 'Phone away, lights off']),
    stretches: items([
      'Example: hip flexor stretch – 1 min each side',
      'Example: hamstring stretch – 1 min each side',
      'Example: shoulder circles – 15 each way',
    ]),
  };
}

// "upper", "lower" or "rest" for a given date.
function gymSessionFor(dateKey) {
  return data.routine.gymSplit[keyToDate(dateKey).getDay()] || 'rest';
}

// "07:00" -> "7:00 am" (in your device's format)
function formatTime(time) {
  const [h, m] = String(time || '00:00').split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// Every basic for a day, grouped the way the Today screen shows them.
// Each item is { key, label }; the key is what gets ticked in day.basics.
function basicsFor(dateKey) {
  const r = data.routine;
  const gym = gymSessionFor(dateKey);
  return {
    morning: [
      { key: 'wake', label: `Up by ${formatTime(r.wakeTime)}` },
      ...r.morning.map((i) => ({ key: 'morning:' + i.id, label: i.label })),
    ],
    gym: gym === 'rest' ? [] : [{ key: 'gym', label: `${GYM_SESSIONS[gym].label} session` }],
    work: [{ key: 'work', label: 'Work block on income projects' }],
    meals: MEALS.map((m) => ({ key: 'meal:' + m.key, label: m.label })),
    stretches: r.stretches.map((i) => ({ key: 'stretch:' + i.id, label: i.label })),
    night: [
      ...r.night.map((i) => ({ key: 'night:' + i.id, label: i.label })),
      { key: 'bed', label: `In bed by ${formatTime(r.bedTime)}` },
    ],
  };
}

function isBasicDone(dateKey, key) {
  return Boolean(data.days[dateKey]?.basics?.[key]);
}

function setBasic(dateKey, key, done) {
  const day = getDay(dateKey);
  if (!day.basics) day.basics = {};
  if (done) day.basics[key] = true;
  else delete day.basics[key];
  saveData();
}

// ---------- Editing your lists ----------

function addRoutineItem(list, label) {
  label = String(label || '').trim();
  if (!label) return;
  data.routine[list].push({ id: makeId(), label });
  saveData();
}

function removeRoutineItem(list, id) {
  data.routine[list] = data.routine[list].filter((i) => i.id !== id);
  saveData();
}

function renameRoutineItem(list, id, label) {
  const item = data.routine[list].find((i) => i.id === id);
  label = String(label || '').trim();
  if (item && label) item.label = label;
  saveData();
}

// direction: -1 = up, +1 = down
function moveRoutineItem(list, id, direction) {
  const items = data.routine[list];
  const from = items.findIndex((i) => i.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= items.length) return;
  [items[from], items[to]] = [items[to], items[from]];
  saveData();
}
