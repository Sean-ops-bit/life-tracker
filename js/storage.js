// storage.js
// Everything about saving and loading your data lives here.
// The data is kept in the browser's localStorage as one big JSON object:
//
// {
//   focusAreas: [ { id, name, goal, priority, color } ],
//   days: {
//     "2026-12-17": {
//       tasks: [ { id, title, focusId, start, end, done, movedTo? } ],
//       checkin: { ratings: { <focusId>: 1-5 }, note, completedAt }   (added by the check-in)
//       basics: { wake: true, gym: true, "meal:lunch": true, "stretch:<id>": true, ... }
//     }
//   },
//   routine: { wakeTime, bedTime, gymSplit, morning: [...], stretches: [...], night: [...] }
//   deadlines: [ { id, title, due: "2027-01-10", done } ]           (college)
//   settings: {
//     rules: { <ruleId>: { enabled, threshold, tips: [...] } }   (your edits on the Tips screen)
//   }
// }

const STORAGE_KEY = 'lifeTracker.v1';

// Fills in anything missing, so older saved data (from before a feature
// existed) keeps working. Nothing you entered is ever thrown away here.
function withDefaults(saved) {
  return {
    focusAreas: saved.focusAreas || [],
    days: saved.days || {},
    settings: saved.settings || {},
    routine: { ...defaultRoutine(), ...(saved.routine || {}) },
    deadlines: saved.deadlines || [],
  };
}

function emptyData() {
  return withDefaults({});
}

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return emptyData();
  let parsed;
  try {
    parsed = JSON.parse(saved);
  } catch (error) {
    // Keep a copy of the unreadable text, just in case, before starting fresh.
    localStorage.setItem(STORAGE_KEY + '.unreadable', saved);
    console.error('Saved data was unreadable, starting fresh (a copy was kept).', error);
    return emptyData();
  }
  return withDefaults(parsed);
}

// `data` is the single source of truth the whole app reads from.
let data = loadData();

// Call this after every change so it survives a page refresh.
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  if (typeof scheduleAutoBackup === 'function') scheduleAutoBackup(); // see autobackup.js
}

// Gives every focus area and task its own unique id.
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Returns the day's record, creating an empty one if it doesn't exist yet.
function getDay(dateKey) {
  if (!data.days[dateKey]) data.days[dateKey] = { tasks: [] };
  return data.days[dateKey];
}

// ---------- Backups ----------
// Your data only lives in this browser. Clearing browser data, or switching
// to another browser or device, would lose it, so back it up now and then.

// Saves everything to a .json file in your Downloads folder.
function downloadBackup() {
  data.settings.lastBackup = todayKey();
  saveData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `life-tracker-backup-${todayKey()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

// Replaces everything with the contents of a backup file.
function restoreBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let restored;
    try {
      restored = JSON.parse(reader.result);
    } catch (error) {
      alert('That file isn\'t a Life Tracker backup (it couldn\'t be read).');
      return;
    }
    if (!Array.isArray(restored.focusAreas) || typeof restored.days !== 'object') {
      alert('That file isn\'t a Life Tracker backup.');
      return;
    }
    if (!confirm('Replace ALL your current data with this backup?')) return;
    data = withDefaults(restored);
    saveData();
    render();
    alert('Backup restored.');
  };
  reader.readAsText(file);
}

function eraseAllData() {
  if (!confirm('Erase ALL your focus areas, plans, check-ins and settings? This can\'t be undone.')) return;
  if (!confirm('Last chance: really erase everything? (Download a backup first if you might want it.)')) return;
  // Stop automatic backup first, so your backup file keeps your last real data.
  if (typeof turnOffAutoBackup === 'function' && autoBackup.handle) turnOffAutoBackup();
  data = emptyData();
  saveData();
  render();
}

// Makes text safe to put inside HTML (stops "<b>" in a task name from becoming bold).
function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
