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
//     }
//   },
//   settings: {
//     rules: { <ruleId>: { enabled, threshold, tips: [...] } }   (your edits on the Tips screen)
//   }
// }

const STORAGE_KEY = 'lifeTracker.v1';

function emptyData() {
  return { focusAreas: [], days: {}, settings: {} };
}

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return emptyData();
  try {
    const parsed = JSON.parse(saved);
    return {
      focusAreas: parsed.focusAreas || [],
      days: parsed.days || {},
      settings: parsed.settings || {},
    };
  } catch (error) {
    console.error('Saved data was unreadable, starting fresh.', error);
    return emptyData();
  }
}

// `data` is the single source of truth the whole app reads from.
let data = loadData();

// Call this after every change so it survives a page refresh.
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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

// Makes text safe to put inside HTML (stops "<b>" in a task name from becoming bold).
function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
