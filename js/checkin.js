// checkin.js
// The end-of-day check-in, in three quick steps:
//   1. tick off the tasks you did
//   2. rate each focus area from 1 (badly) to 5 (great)
//   3. an optional note
// Everything saves the moment you change it, so there's no Save button to forget.

// Returns the day's check-in record, creating an empty one if needed.
function getCheckin(dateKey) {
  const day = getDay(dateKey);
  if (!day.checkin) day.checkin = { ratings: {}, note: '', completedAt: null };
  return day.checkin;
}

function renderCheckinPage(container, dateKey) {
  const day = data.days[dateKey] || { tasks: [] };
  const checkin = day.checkin || { ratings: {}, note: '' };
  const areas = sortedFocusAreas();
  const isToday = dateKey === todayKey();

  // Timed tasks first (in time order), then the rest.
  const tasks = [
    ...day.tasks.filter((t) => t.start).sort((a, b) => a.start.localeCompare(b.start)),
    ...day.tasks.filter((t) => !t.start),
  ];

  container.innerHTML = `
    ${dayNavHtml('checkin', dateKey, 'Check-in')}
    ${checkin.completedAt ? '<div class="hint good">✓ Checked in. You can still change anything below.</div>' : ''}

    <h3 class="section-title">1. Tick off what you did</h3>
    ${tasks.length
      ? `<ul class="task-list">${tasks.map(taskHtml).join('')}</ul>`
      : `<p class="muted small">No tasks were planned for this day.</p>`}

    <h3 class="section-title">2. How did each area go?</h3>
    ${areas.length ? `
      <p class="muted small">1 = badly, 5 = great. Skip any that didn't come up. Tap a number again to clear it.</p>
      <div class="rating-list">${areas.map((area) => ratingRowHtml(area, checkin.ratings[area.id])).join('')}</div>`
      : `<p class="muted small"><a class="link" href="#/focus">Add focus areas</a> to rate them here.</p>`}

    <h3 class="section-title">3. Anything to note? <span class="muted">(optional)</span></h3>
    <textarea id="checkin-note" rows="3" maxlength="500"
      placeholder="What went well? What got in the way?">${esc(checkin.note)}</textarea>

    <button class="btn primary wide" id="finish-checkin">
      ${isToday ? 'Finish → Plan tomorrow' : 'Finish check-in'}
    </button>
  `;

  // Tick boxes, editing and deleting work the same as on the Day screen.
  bindTaskEvents(container, dateKey);

  // Ratings: save straight away. Tapping the chosen number again clears it.
  container.querySelectorAll('[data-rate]').forEach((radio) => {
    radio.onclick = () => {
      const ratings = getCheckin(dateKey).ratings;
      const areaId = radio.dataset.rate;
      const value = Number(radio.value);
      if (ratings[areaId] === value) {
        delete ratings[areaId];
        radio.checked = false;
      } else {
        ratings[areaId] = value;
      }
      saveData();
    };
  });

  // Note: save as you type.
  container.querySelector('#checkin-note').oninput = (event) => {
    getCheckin(dateKey).note = event.target.value;
    saveData();
  };

  container.querySelector('#finish-checkin').onclick = () => {
    getCheckin(dateKey).completedAt = new Date().toISOString();
    saveData();
    if (isToday) location.hash = '#/plan';
    else render();
  };
}

function ratingRowHtml(area, current) {
  const buttons = [1, 2, 3, 4, 5].map((n) => `
    <label class="seg">
      <input type="radio" name="rate-${area.id}" value="${n}" data-rate="${area.id}" ${n === current ? 'checked' : ''}>
      <span>${n}</span>
    </label>`).join('');

  return `
    <div class="rating-row" style="--accent:${esc(area.color)}">
      <div class="rating-label"><span class="dot"></span>${esc(area.name)}</div>
      <div class="segmented" role="radiogroup" aria-label="Rating for ${esc(area.name)}">${buttons}</div>
    </div>`;
}
