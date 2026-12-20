// today.js
// The Today screen: your whole day on one page, top to bottom.
//   1. Nearest college deadline (if any)
//   2. 🌅 Morning   – up on time + morning routine
//   3. 🏋️ Gym       – today's session from your split
//   4. 💼 Day       – work block + meals
//   5. 🧘 Stretches – your editable stretch list
//   6. 🌙 Night     – night routine + in bed on time
//   7. Tasks       – one-off things for this day (same as before)
//
// A section you've finished folds up into one line, so what's left stands out.
// Tap it to open it again.

let editingList = null;          // which list is in edit mode: 'morning' | 'stretches' | 'night' | null
let openSections = new Set();    // finished sections you've tapped to re-open
let todayShownFor = null;        // the date currently on screen

function renderTodayPage(container, dateKey) {
  if (todayShownFor !== dateKey) {
    openSections = new Set();
    editingList = null;
    todayShownFor = dateKey;
  }

  const basics = basicsFor(dateKey);
  const all = Object.values(basics).flat();
  const doneCount = all.filter((item) => isBasicDone(dateKey, item.key)).length;
  const day = data.days[dateKey] || { tasks: [] };
  const isToday = dateKey === todayKey();
  const isEvening = new Date().getHours() >= 17;

  container.innerHTML = `
    ${dayNavHtml('day', dateKey)}
    ${!isToday ? '<p class="center"><a class="link small" href="#/day">Back to today</a></p>' : ''}

    ${deadlineAlertHtml(dateKey)}

    <div class="progress-line">
      <div class="bar"><span style="width:${all.length ? Math.round((doneCount / all.length) * 100) : 0}%"></span></div>
      <span class="muted small">${doneCount} of ${all.length} basics</span>
    </div>

    ${isToday && isEvening ? `
      <div class="hint">Evening: <a class="link" href="#/checkin">check in</a>, then
        <a class="link" href="#/plan">plan tomorrow</a>.</div>` : ''}

    ${checklistSectionHtml('morning', '🌅 Morning', basics.morning, dateKey, 'morning')}
    ${gymCardHtml(dateKey)}
    ${dayCardHtml(dateKey, basics)}
    ${checklistSectionHtml('stretches', '🧘 Stretches & mobility', basics.stretches, dateKey, 'stretches')}
    ${checklistSectionHtml('night', '🌙 Night', basics.night, dateKey, 'night')}

    <h3 class="section-title">Tasks</h3>
    ${quickAddHtml()}
    ${taskListsHtml(day)}
  `;

  bindTodayEvents(container, dateKey);
  bindTaskEvents(container, dateKey); // the Tasks part (from planner.js)
}

// ---------- Pieces of the page ----------

function checkRowHtml(dateKey, item) {
  const done = isBasicDone(dateKey, item.key);
  return `
    <li class="basic ${done ? 'done' : ''}">
      <label class="check-row">
        <input type="checkbox" data-basic="${esc(item.key)}" ${done ? 'checked' : ''}>
        <span class="tick" aria-hidden="true"></span>
        <span class="basic-label">${esc(item.label)}</span>
      </label>
    </li>`;
}

function sectionCountHtml(dateKey, items) {
  const done = items.filter((i) => isBasicDone(dateKey, i.key)).length;
  return `<span class="count">${done}/${items.length}</span>`;
}

function isSectionDone(dateKey, items) {
  return items.length > 0 && items.every((i) => isBasicDone(dateKey, i.key));
}

// A finished section, folded into one tappable line.
function collapsedHtml(id, title, count) {
  return `
    <button class="section-card collapsed" data-open-section="${id}">
      <span>✓ ${title}</span><span class="muted small">all ${count} done</span>
    </button>`;
}

// A checklist card. `list` is set for the editable ones (morning, stretches, night).
function checklistSectionHtml(id, title, items, dateKey, list) {
  if (list && editingList === list) return editListHtml(list);

  if (isSectionDone(dateKey, items) && !openSections.has(id)) {
    return collapsedHtml(id, title, items.length);
  }

  const editButton = list ? `<button class="btn small ghost" data-edit-list="${list}">Edit</button>` : '';
  const emptyNote = list === 'stretches' && data.routine.stretches.length === 0
    ? '<p class="muted small">No stretches yet. Tap <strong>Edit</strong> to add your routine.</p>' : '';

  return `
    <section class="section-card">
      <div class="card-head">
        <h3>${title}</h3>
        ${sectionCountHtml(dateKey, items)}
        ${editButton}
      </div>
      ${emptyNote}
      <ul class="check-list">${items.map((item) => checkRowHtml(dateKey, item)).join('')}</ul>
    </section>`;
}

function gymCardHtml(dateKey) {
  const session = gymSessionFor(dateKey);
  if (session === 'rest') {
    const tomorrow = GYM_SESSIONS[gymSessionFor(addDays(dateKey, 1))];
    return `
      <section class="section-card gym-card rest">
        <div class="gym-title">${GYM_SESSIONS.rest.icon} Rest day</div>
        <div class="muted small">No gym today, so recover. Next: ${tomorrow.label}.</div>
      </section>`;
  }
  const s = GYM_SESSIONS[session];
  const done = isBasicDone(dateKey, 'gym');
  return `
    <section class="section-card gym-card ${done ? 'done' : ''}">
      <label class="check-row big">
        <input type="checkbox" data-basic="gym" ${done ? 'checked' : ''}>
        <span class="tick" aria-hidden="true"></span>
        <span>
          <span class="gym-title">${s.icon} ${s.label}</span>
          <span class="muted small">Today's gym session</span>
        </span>
      </label>
    </section>`;
}

// Work block + meals in one card.
function dayCardHtml(dateKey, basics) {
  const items = [...basics.work, ...basics.meals];
  if (isSectionDone(dateKey, items) && !openSections.has('day')) {
    return collapsedHtml('day', '💼 Day', items.length);
  }
  const chips = basics.meals.map((m) => {
    const on = isBasicDone(dateKey, m.key);
    return `<button class="chip-toggle ${on ? 'on' : ''}" data-basic-chip="${m.key}" aria-pressed="${on}">
      ${on ? '✓ ' : ''}${m.label}</button>`;
  }).join('');

  return `
    <section class="section-card">
      <div class="card-head"><h3>💼 Day</h3>${sectionCountHtml(dateKey, items)}</div>
      <ul class="check-list">${basics.work.map((item) => checkRowHtml(dateKey, item)).join('')}</ul>
      <div class="chips-label muted small">Meals</div>
      <div class="chips-row">${chips}</div>
    </section>`;
}

// Edit mode for a list: rename (tap the name), move up/down, remove, add.
function editListHtml(list) {
  const { title, addPlaceholder } = ROUTINE_LISTS[list];
  const items = data.routine[list];
  const rows = items.map((item, i) => `
    <li class="edit-row">
      <button class="edit-label" data-rename="${item.id}" title="Tap to rename">${esc(item.label)}</button>
      <button class="icon-btn" data-move="${item.id}" data-dir="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>▲</button>
      <button class="icon-btn" data-move="${item.id}" data-dir="1" aria-label="Move down" ${i === items.length - 1 ? 'disabled' : ''}>▼</button>
      <button class="icon-btn danger-icon" data-remove="${item.id}" aria-label="Remove">✕</button>
    </li>`).join('');

  return `
    <section class="section-card editing">
      <div class="card-head">
        <h3>Edit: ${title}</h3>
        <button class="btn small primary" data-edit-done>Done</button>
      </div>
      ${items.length ? `<ul class="edit-list">${rows}</ul>` : '<p class="muted small">Nothing here yet. Add your first one below.</p>'}
      <form class="add-row" data-add-to="${list}">
        <input name="label" placeholder="${esc(addPlaceholder)}" required maxlength="80" autocomplete="off">
        <button class="btn">Add</button>
      </form>
      <p class="muted small">Tap a name to rename it. Changes apply to every day.</p>
    </section>`;
}

// ---------- What happens when you tap things ----------

function bindTodayEvents(container, dateKey) {
  // Tick boxes
  container.querySelectorAll('[data-basic]').forEach((box) => {
    box.onchange = () => {
      setBasic(dateKey, box.dataset.basic, box.checked);
      render();
    };
  });

  // Meal chips
  container.querySelectorAll('[data-basic-chip]').forEach((chip) => {
    chip.onclick = () => {
      const key = chip.dataset.basicChip; // already looks like "meal:lunch"
      setBasic(dateKey, key, !isBasicDone(dateKey, key));
      render();
    };
  });

  // Re-open a folded section
  container.querySelectorAll('[data-open-section]').forEach((btn) => {
    btn.onclick = () => {
      openSections.add(btn.dataset.openSection);
      render();
    };
  });

  // Edit mode on / off
  container.querySelectorAll('[data-edit-list]').forEach((btn) => {
    btn.onclick = () => {
      editingList = btn.dataset.editList;
      render();
    };
  });
  const doneBtn = container.querySelector('[data-edit-done]');
  if (doneBtn) doneBtn.onclick = () => { editingList = null; render(); };

  if (!editingList) return;
  const list = editingList;

  container.querySelectorAll('[data-move]').forEach((btn) => {
    btn.onclick = () => {
      moveRoutineItem(list, btn.dataset.move, Number(btn.dataset.dir));
      render();
    };
  });

  container.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.onclick = () => {
      const item = data.routine[list].find((i) => i.id === btn.dataset.remove);
      if (!confirm(`Remove "${item.label}"?`)) return;
      removeRoutineItem(list, item.id);
      render();
    };
  });

  container.querySelectorAll('[data-rename]').forEach((btn) => {
    btn.onclick = () => {
      const item = data.routine[list].find((i) => i.id === btn.dataset.rename);
      openDialog('Rename', `
        <label class="field">Name
          <input name="label" required maxlength="80" value="${esc(item.label)}">
        </label>`, (form) => {
        renameRoutineItem(list, item.id, form.get('label'));
        render();
      });
    };
  });

  const addForm = container.querySelector('[data-add-to]');
  addForm.onsubmit = (event) => {
    event.preventDefault();
    addRoutineItem(list, new FormData(addForm).get('label'));
    render();
    document.querySelector('[data-add-to] input').focus();
  };
}
