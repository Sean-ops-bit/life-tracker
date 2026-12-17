// dates.js
// Small helpers for working with days.
// Each day is stored under a "date key" like "2026-12-17" (year-month-day).

function toKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function todayKey() {
  return toKey(new Date());
}

function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// addDays("2026-12-17", 1) -> "2026-12-18"
function addDays(key, amount) {
  const date = keyToDate(key);
  date.setDate(date.getDate() + amount);
  return toKey(date);
}

function isValidKey(key) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && !isNaN(keyToDate(key));
}

// "Today", "Tomorrow", "Yesterday", or the weekday name.
function formatDayTitle(key) {
  const today = todayKey();
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  if (key === addDays(today, -1)) return 'Yesterday';
  return keyToDate(key).toLocaleDateString(undefined, { weekday: 'long' });
}

// e.g. "Thu, 17 December 2026" (the exact format follows your device's language)
function formatLongDate(key) {
  return keyToDate(key).toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
  });
}
