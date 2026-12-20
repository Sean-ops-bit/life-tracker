// settings.js
// The Settings screen: wake/bed times, your gym split, and links to the
// older screens (Focus areas with backups, and Tips).
// Every change saves straight away.

// Show the week starting Saturday, like your split.
const SPLIT_ORDER = [6, 0, 1, 2, 3, 4, 5];

function weekdayName(dayNumber) {
  // 7 January 2024 was a Sunday, so adding dayNumber gives the right weekday.
  return new Date(2024, 0, 7 + dayNumber).toLocaleDateString(undefined, { weekday: 'long' });
}

function renderSettingsPage(container) {
  const r = data.routine;
  const todayNumber = keyToDate(todayKey()).getDay();

  const splitRows = SPLIT_ORDER.map((n) => `
    <label class="split-row ${n === todayNumber ? 'is-today' : ''}">
      <span>${weekdayName(n)}${n === todayNumber ? ' <span class="muted small">(today)</span>' : ''}</span>
      <select data-split-day="${n}">
        ${Object.entries(GYM_SESSIONS).map(([key, s]) =>
          `<option value="${key}" ${r.gymSplit[n] === key ? 'selected' : ''}>${s.icon} ${s.label}</option>`).join('')}
      </select>
    </label>`).join('');

  container.innerHTML = `
    <div class="page-head"><h2>Settings</h2></div>

    <h3 class="section-title">Sleep times</h3>
    <div class="panel">
      <div class="field-row">
        <label class="field">Wake up <input type="time" id="wake-time" value="${esc(r.wakeTime)}"></label>
        <label class="field">In bed by <input type="time" id="bed-time" value="${esc(r.bedTime)}"></label>
      </div>
    </div>

    <h3 class="section-title">Gym split</h3>
    <div class="panel split-list">${splitRows}</div>

    <h3 class="section-title">Routines</h3>
    <p class="muted small">Change your morning routine, stretches and night routine with the
      <strong>Edit</strong> button on each card on the <a class="link" href="#/day">Today</a> screen.</p>

    <h3 class="section-title">More</h3>
    <div class="panel link-list">
      <a href="#/focus">🎯 Focus areas &amp; your data (backups) <span>›</span></a>
      <a href="#/tips">💡 Tips <span>›</span></a>
    </div>
  `;

  container.querySelector('#wake-time').onchange = (e) => {
    if (e.target.value) { r.wakeTime = e.target.value; saveData(); }
  };
  container.querySelector('#bed-time').onchange = (e) => {
    if (e.target.value) { r.bedTime = e.target.value; saveData(); }
  };
  container.querySelectorAll('[data-split-day]').forEach((select) => {
    select.onchange = () => {
      r.gymSplit[select.dataset.splitDay] = select.value;
      saveData();
    };
  });
}
