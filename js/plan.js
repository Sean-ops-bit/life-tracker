// plan.js
// The evening "Plan tomorrow" screen. From top to bottom:
//   1. Today in review: what you got done
//   2. Unfinished tasks: move them to tomorrow with one tap
//   3. Priority check: does every top-priority area (4 or 5) have time tomorrow?
//   4. Tomorrow's plan: add tasks and time blocks

const TOP_PRIORITY = 4; // areas with priority 4 or 5 count as "top priorities"

function renderPlanPage(container) {
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const todayDay = data.days[today] || { tasks: [] };
  const tomorrowDay = data.days[tomorrow] || { tasks: [] };

  const doneToday = todayDay.tasks.filter((t) => t.done);
  const unfinished = todayDay.tasks.filter((t) => !t.done && !t.movedTo);
  const areas = sortedFocusAreas();
  const topAreas = areas.filter((a) => a.priority >= TOP_PRIORITY);
  const missing = topAreas.filter((a) => tasksForArea(tomorrowDay, a.id).length === 0);

  container.innerHTML = `
    <div class="page-head">
      <div>
        <h2>Plan tomorrow</h2>
        <div class="muted small">${formatLongDate(tomorrow)}</div>
      </div>
    </div>

    <h3 class="section-title">Today</h3>
    <div class="panel">
      ${todayDay.tasks.length
        ? `<p>You finished <strong>${doneToday.length} of ${todayDay.tasks.length}</strong> tasks.</p>
           ${doneToday.length ? `<div class="chips">${doneToday.map((t) => chipHtml(t)).join('')}</div>` : ''}`
        : '<p class="muted">No tasks were planned today.</p>'}
      ${todayDay.checkin?.completedAt ? ''
        : '<p class="small"><a class="link" href="#/checkin">Do today\'s check-in</a> first if you haven\'t yet.</p>'}
    </div>

    ${unfinished.length ? `
      <div class="section-head">
        <h3 class="section-title">Unfinished today (${unfinished.length})</h3>
        <button class="btn small ghost" id="move-all">Move all →</button>
      </div>
      <ul class="task-list">${unfinished.map(unfinishedHtml).join('')}</ul>` : ''}

    ${strugglingHintHtml()}

    <h3 class="section-title">Priority check</h3>
    ${areas.length === 0
      ? '<p class="muted small"><a class="link" href="#/focus">Add focus areas</a> to see how tomorrow covers them.</p>'
      : `
        <div class="hint ${missing.length ? 'warn' : 'good'}">
          ${topAreas.length === 0 ? 'None of your areas are priority 4 or 5 yet.'
            : missing.length ? `${missing.length} top ${missing.length === 1 ? 'priority has' : 'priorities have'} no time planned yet.`
            : '✓ Every top priority has time planned.'}
        </div>
        <ul class="area-plan">${areas.map((a) => areaPlanHtml(a, tomorrowDay)).join('')}</ul>`}

    <h3 class="section-title">Tomorrow's plan</h3>
    ${quickAddHtml()}
    ${taskListsHtml(tomorrowDay)}
  `;

  // Adding, ticking, editing and deleting tomorrow's tasks.
  bindTaskEvents(container, tomorrow);

  // Move one unfinished task.
  container.querySelectorAll('[data-move]').forEach((btn) => {
    btn.onclick = () => {
      moveToTomorrow(today, tomorrow, [btn.dataset.move]);
    };
  });

  // Move them all.
  const moveAll = container.querySelector('#move-all');
  if (moveAll) moveAll.onclick = () => moveToTomorrow(today, tomorrow, unfinished.map((t) => t.id));

  // "+ Add" next to an area: pick that area in the form and jump to it.
  container.querySelectorAll('[data-plan-area]').forEach((btn) => {
    btn.onclick = () => {
      const form = container.querySelector('#quick-add');
      form.elements.focusId.value = btn.dataset.planArea;
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.elements.title.focus({ preventScroll: true });
    };
  });
}

// "💡 Fitness and Money need attention" with a link to the Tips screen.
function strugglingHintHtml() {
  const { reports } = findStrugglingAreas();
  if (reports.length === 0) return '';
  const names = reports.map((r) => esc(r.area.name));
  const list = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  return `<div class="hint warn">💡 ${list} ${names.length === 1 ? 'needs' : 'need'} attention.
    <a class="link" href="#/tips">See tips</a> you can add to tomorrow.</div>`;
}

function tasksForArea(day, areaId) {
  return day.tasks.filter((t) => t.focusId === areaId);
}

// Copies unfinished tasks to tomorrow. The original stays on today, marked
// "moved", so your progress charts still know it wasn't done today.
function moveToTomorrow(today, tomorrow, ids) {
  const tomorrowDay = getDay(tomorrow);
  getDay(today).tasks
    .filter((t) => ids.includes(t.id))
    .forEach((t) => {
      t.movedTo = tomorrow;
      const { movedTo, ...copy } = t; // the copy shouldn't be marked "moved"
      tomorrowDay.tasks.push({ ...copy, id: makeId(), done: false });
    });
  saveData();
  render();
}

function chipHtml(task) {
  const area = getFocusArea(task.focusId);
  return `<span class="chip" style="--accent:${area ? esc(area.color) : 'var(--border)'}">✓ ${esc(task.title)}</span>`;
}

function unfinishedHtml(task) {
  const area = getFocusArea(task.focusId);
  return `
    <li class="task" style="--accent:${area ? esc(area.color) : 'var(--border)'}">
      <div class="task-body static">
        <span class="task-title">${esc(task.title)}</span>
        ${area ? `<span class="task-meta">${esc(area.name)}</span>` : ''}
      </div>
      <button class="btn small ghost" data-move="${task.id}">Tomorrow →</button>
    </li>`;
}

// One row per focus area: how much is planned for it tomorrow.
function areaPlanHtml(area, tomorrowDay) {
  const tasks = tasksForArea(tomorrowDay, area.id);
  const minutes = tasks.reduce((sum, t) => sum + taskMinutes(t), 0);
  const isTop = area.priority >= TOP_PRIORITY;

  let status;
  if (tasks.length) {
    status = `${tasks.length} task${tasks.length === 1 ? '' : 's'}${minutes ? ' · ' + formatMinutes(minutes) : ''}`;
  } else {
    status = isTop ? '<span class="warn-text">⚠ Nothing planned</span>' : 'Nothing planned';
  }

  return `
    <li class="area-plan-row" style="--accent:${esc(area.color)}">
      <span class="dot"></span>
      <div class="area-plan-main">
        <div><strong>${esc(area.name)}</strong> <span class="priority">${priorityDots(area.priority)}</span></div>
        <div class="muted small">${status}</div>
      </div>
      <button class="btn small ghost" data-plan-area="${area.id}">+ Add</button>
    </li>`;
}
