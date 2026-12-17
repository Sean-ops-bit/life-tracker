// stats.js
// Number-crunching for the Progress screen (and, in Stage 4, the Suggestions).
// These functions only READ your data; they never change it.

// The last `n` date keys, oldest first, ending on `endKey` (today by default).
function lastNDays(n, endKey = todayKey()) {
  const keys = [];
  for (let i = n - 1; i >= 0; i--) keys.push(addDays(endKey, -i));
  return keys;
}

// How many tasks were planned and done across these days.
// Pass an areaId to count only that focus area's tasks.
// A task you moved to another day counts as planned but not done.
function taskCounts(keys, areaId) {
  let planned = 0;
  let done = 0;
  keys.forEach((key) => {
    const day = data.days[key];
    if (!day) return;
    day.tasks.forEach((task) => {
      if (areaId && task.focusId !== areaId) return;
      planned++;
      if (task.done) done++;
    });
  });
  return { planned, done, pct: planned ? Math.round((done / planned) * 100) : null };
}

// The 1-5 rating you gave an area on a day, or null if you didn't rate it.
function getRating(key, areaId) {
  return data.days[key]?.checkin?.ratings?.[areaId] || null;
}

// Average rating across these days (only days you rated count). null if none.
function averageRating(keys, areaId) {
  const values = keys.map((key) => getRating(key, areaId)).filter(Boolean);
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function hasCheckedIn(key) {
  const checkin = data.days[key]?.checkin;
  return Boolean(checkin && (checkin.completedAt || Object.keys(checkin.ratings || {}).length));
}

function didTaskInArea(key, areaId) {
  return Boolean(data.days[key]?.tasks.some((t) => t.focusId === areaId && t.done));
}

// ---------- Streaks ----------
// A streak is how many days in a row something was true.
// `test` is a function that takes a date key and returns true or false.

// Counts back from today. If today isn't done YET, we start from yesterday,
// so your streak doesn't look broken in the morning.
function currentStreak(test) {
  let key = todayKey();
  if (!test(key)) key = addDays(key, -1);
  let count = 0;
  while (test(key)) {
    count++;
    key = addDays(key, -1);
  }
  return count;
}

// The longest run ever, from your first day of data up to today.
function bestStreak(test) {
  const keys = Object.keys(data.days).sort();
  if (keys.length === 0) return 0;
  const today = todayKey();
  let best = 0;
  let run = 0;
  for (let key = keys[0]; key <= today; key = addDays(key, 1)) {
    run = test(key) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}
