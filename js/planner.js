// planner.js
// The daily planner: one page per day with tasks.
// A task with a start time is a "time block" and shows in the Schedule section.
// A task without a time shows in the Tasks list.
//
// Some pieces here (the quick-add form, the task list, the button wiring) are
// shared with the Check-in and Plan tomorrow screens, so they live in their
// own small functions.

// Remembers the focus area you picked last, so adding several tasks is quicker.
let lastFocusId = '';

function renderDayPage(container, dateKey) {
  const day = data.days[dateKey] || { tasks: [] };
  const isToday = dateKey === todayKey();
  const isEvening = new Date().getHours() >= 17;

  container.innerHTML = `
    ${dayNavHtml('day', dateKey)}
    ${!isToday ? '<p class="center"><a class="link small" href="#/day">Back to today</a></p>' : ''}

    ${data.focusAreas.length === 0 ? `
      <div class="hint">Tip: <a class="link" href="#/focus">add your focus areas</a> first so you can link tasks to them.</div>` : ''}

    ${isToday && isEvening ? `
      <div class="hint">Evening routine:
        <a class="link" href="#/checkin">check in</a> on today, then
        <a class="link" href="#/plan">plan tomorrow</a>.</div>` : ''}

    ${quickAddHtml()}
    ${taskListsHtml(day)}
  `;

  bindTaskEvents(container, dateKey);
}

// The title bar with ‹ › arrows. `route` is the screen the arrows go to ("day" or "checkin").
function dayNavHtml(route, dateKey, subtitle = '') {
  return `
    <div class="day-nav">
      <a class="btn ghost" href="#/${route}/${addDays(dateKey, -1)}" aria-label="Previous day">‹</a>
      <div class="day-title">
        <h2>${formatDayTitle(dateKey)}</h2>
        <div class="muted small">${subtitle ? subtitle + ' · ' : ''}${formatLongDate(dateKey)}</div>
      </div>
      <a class="btn ghost" href="#/${route}/${addDays(dateKey, 1)}" aria-label="Next day">›</a>
    </div>`;
}

function quickAddHtml() {
  return `
    <form id="quick-add" class="quick-add">
      <input name="title" placeholder="Add a task…" required maxlength="80" autocomplete="off">
      <div class="quick-add-row">
        <select name="focusId" aria-label="Focus area">${focusOptions(lastFocusId)}</select>
        <input type="time" name="start" aria-label="Start time (optional)" title="Start time (optional)">
        <input type="time" name="end" aria-label="End time (optional)" title="End time (optional)">
        <button class="btn primary">Add</button>
      </div>
      <p class="muted small">Times are optional. Add them to block out time in your schedule.</p>
    </form>`;
}

// Progress bar + Schedule + Tasks for one day.
function taskListsHtml(day) {
  const timed = day.tasks.filter((t) => t.start).sort((a, b) => a.start.localeCompare(b.start));
  const untimed = day.tasks.filter((t) => !t.start);
  const doneCount = day.tasks.filter((t) => t.done).length;

  if (day.tasks.length === 0) {
    return '<div class="empty"><p>Nothing planned for this day yet.</p></div>';
  }
  return `
    <div class="progress-line">
      <div class="bar"><span style="width:${Math.round((doneCount / day.tasks.length) * 100)}%"></span></div>
      <span class="muted small">${doneCount} of ${day.tasks.length} done</span>
    </div>
    ${taskSection('Schedule', timed)}
    ${taskSection('Tasks', untimed)}`;
}

// Makes the quick-add form, tick boxes, edit and delete buttons work.
function bindTaskEvents(container, dateKey) {
  const quickAdd = container.querySelector('#quick-add');
  if (quickAdd) {
    quickAdd.onsubmit = (event) => {
      event.preventDefault(); // stop the browser reloading the page
      const form = new FormData(event.target);
      const task = cleanTask({
        id: makeId(),
        title: form.get('title'),
        focusId: form.get('focusId'),
        start: form.get('start'),
        end: form.get('end'),
        done: false,
      });
      if (!task) return;
      lastFocusId = task.focusId;
      getDay(dateKey).tasks.push(task);
      saveData();
      render();
      document.querySelector('#quick-add input[name="title"]').focus();
    };
  }

  // Tick / untick
  container.querySelectorAll('[data-toggle]').forEach((box) => {
    box.onchange = () => {
      const task = findTask(dateKey, box.dataset.toggle);
      task.done = box.checked;
      saveData();
      render();
    };
  });

  // Tap a task to edit it
  container.querySelectorAll('[data-edit-task]').forEach((btn) => {
    btn.onclick = () => openTaskForm(dateKey, findTask(dateKey, btn.dataset.editTask));
  });

  // Delete
  container.querySelectorAll('[data-delete-task]').forEach((btn) => {
    btn.onclick = () => {
      const task = findTask(dateKey, btn.dataset.deleteTask);
      if (!confirm(`Delete "${task.title}"?`)) return;
      const day = getDay(dateKey);
      day.tasks = day.tasks.filter((t) => t.id !== task.id);
      saveData();
      render();
    };
  });
}

function findTask(dateKey, id) {
  return getDay(dateKey).tasks.find((t) => t.id === id);
}

// Tidies up a task before saving. Returns null (and warns you) if something's wrong.
function cleanTask(task) {
  task.title = String(task.title || '').trim();
  task.focusId = task.focusId || '';
  task.start = task.start || '';
  task.end = task.start ? task.end || '' : ''; // an end time only makes sense with a start time
  if (!task.title) return null;
  if (task.end && task.end <= task.start) {
    alert('The end time needs to be after the start time.');
    return null;
  }
  return task;
}

// How many minutes a time block lasts (0 if it has no end time).
function taskMinutes(task) {
  if (!task.start || !task.end) return 0;
  const toMins = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return toMins(task.end) - toMins(task.start);
}

// 90 -> "1h 30m"
function formatMinutes(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h ? `${h}h` : '', m ? `${m}m` : ''].filter(Boolean).join(' ') || '0m';
}

// The <option>s for the focus area dropdown, highest priority first.
function focusOptions(selectedId) {
  const options = sortedFocusAreas().map((area) =>
    `<option value="${area.id}" ${area.id === selectedId ? 'selected' : ''}>${esc(area.name)}</option>`);
  return `<option value="">No focus area</option>${options.join('')}`;
}

function taskSection(title, tasks) {
  if (tasks.length === 0) return '';
  return `
    <h3 class="section-title">${title}</h3>
    <ul class="task-list">${tasks.map(taskHtml).join('')}</ul>`;
}

function taskHtml(task) {
  const area = getFocusArea(task.focusId);
  const time = task.start ? `${task.start}${task.end ? '–' + task.end : ''}` : '';
  const moved = task.movedTo ? `moved to ${formatDayTitle(task.movedTo).toLowerCase()}` : '';
  const meta = [time, area ? esc(area.name) : '', moved].filter(Boolean).join(' · ');

  return `
    <li class="task ${task.done ? 'done' : ''} ${task.movedTo ? 'moved' : ''}" style="--accent:${area ? esc(area.color) : 'var(--border)'}">
      <label class="check">
        <input type="checkbox" data-toggle="${task.id}" ${task.done ? 'checked' : ''} ${task.movedTo ? 'disabled' : ''} aria-label="Done">
        <span></span>
      </label>
      <button class="task-body" data-edit-task="${task.id}">
        <span class="task-title">${esc(task.title)}</span>
        ${meta ? `<span class="task-meta">${meta}</span>` : ''}
      </button>
      <button class="icon-btn" data-delete-task="${task.id}" aria-label="Delete task">✕</button>
    </li>`;
}

// Pop-up to edit a task. You can also move it to a different day.
function openTaskForm(dateKey, task) {
  openDialog('Edit task', `
    <label class="field">Task
      <input name="title" required maxlength="80" value="${esc(task.title)}">
    </label>
    <label class="field">Focus area
      <select name="focusId">${focusOptions(task.focusId)}</select>
    </label>
    <div class="field-row">
      <label class="field">Start <input type="time" name="start" value="${esc(task.start)}"></label>
      <label class="field">End <input type="time" name="end" value="${esc(task.end)}"></label>
    </div>
    <label class="field">Day
      <input type="date" name="date" required value="${dateKey}">
    </label>
  `, (form) => {
    const updated = cleanTask({
      ...task,
      title: form.get('title'),
      focusId: form.get('focusId'),
      start: form.get('start'),
      end: form.get('end'),
    });
    if (!updated) return;

    const newDate = form.get('date');
    const oldDay = getDay(dateKey);
    oldDay.tasks = oldDay.tasks.filter((t) => t.id !== task.id);
    getDay(isValidKey(newDate) ? newDate : dateKey).tasks.push(updated);
    saveData();
    render();
  });
}
