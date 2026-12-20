// college.js
// Your college deadlines: add assignments with a due date, tick them off when done.
// The nearest one shows at the top of the Today screen, and gets more urgent
// (colour + icon + words) as it gets close:
//   more than 7 days  📚 later
//   4–7 days          📚 upcoming
//   2–3 days          ⚠️ soon      "start now"
//   today / tomorrow  🔥 urgent    "do it today"
//   past due date     🚨 overdue

const DEADLINE_ICONS = { later: '📚', upcoming: '📚', soon: '⚠️', urgent: '🔥', overdue: '🚨' };

// Works out how close a deadline is, compared with `fromKey` (today by default).
function deadlineInfo(deadline, fromKey = todayKey()) {
  const daysLeft = Math.round((keyToDate(deadline.due) - keyToDate(fromKey)) / 86400000);
  let level;
  let text;
  if (daysLeft < 0) {
    level = 'overdue';
    text = `Overdue by ${-daysLeft} day${daysLeft === -1 ? '' : 's'}`;
  } else if (daysLeft === 0) {
    level = 'urgent';
    text = 'Due today';
  } else if (daysLeft === 1) {
    level = 'urgent';
    text = 'Due tomorrow';
  } else if (daysLeft <= 3) {
    level = 'soon';
    text = `Due in ${daysLeft} days`;
  } else if (daysLeft <= 7) {
    level = 'upcoming';
    text = `Due in ${daysLeft} days`;
  } else {
    level = 'later';
    text = `Due in ${daysLeft} days`;
  }
  return { daysLeft, level, text, icon: DEADLINE_ICONS[level] };
}

// Not-done deadlines, nearest first.
function openDeadlines() {
  return data.deadlines
    .filter((d) => !d.done)
    .sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
}

// How many need attention now (due within 3 days, or overdue).
function urgentDeadlineCount() {
  return openDeadlines().filter((d) => deadlineInfo(d).daysLeft <= 3).length;
}

// The card at the top of the Today screen.
function deadlineAlertHtml(fromKey) {
  const open = openDeadlines();
  if (open.length === 0) return '';
  const next = open[0];
  const info = deadlineInfo(next, fromKey);
  const nudge = { overdue: ' – do it today', urgent: ' – do it today', soon: ' – start now' }[info.level] || '';
  const moreThisWeek = open.slice(1).filter((d) => deadlineInfo(d, fromKey).daysLeft <= 7).length;

  return `
    <a class="deadline-alert level-${info.level}" href="#/college">
      <span class="deadline-icon" aria-hidden="true">${info.icon}</span>
      <span class="deadline-main">
        <strong>${esc(next.title)}</strong>
        <span>${info.text}${nudge}</span>
      </span>
      ${moreThisWeek ? `<span class="deadline-more">+${moreThisWeek} more<br>this week</span>` : ''}
    </a>`;
}

// ---------- The College screen ----------

function renderCollegePage(container) {
  const open = openDeadlines();
  const done = data.deadlines.filter((d) => d.done).sort((a, b) => b.due.localeCompare(a.due));

  container.innerHTML = `
    <div class="page-head"><h2>College</h2></div>
    <p class="muted">Your assignments. The nearest one shows at the top of your day.</p>

    <form id="deadline-form" class="quick-add">
      <input name="title" placeholder="Assignment, e.g. Biology essay" required maxlength="80" autocomplete="off">
      <div class="deadline-add-row">
        <label class="field compact">Due date
          <input type="date" name="due" required value="${addDays(todayKey(), 7)}">
        </label>
        <button class="btn primary">Add</button>
      </div>
    </form>

    ${open.length
      ? `<ul class="task-list">${open.map(deadlineRowHtml).join('')}</ul>`
      : '<div class="empty"><p>No deadlines right now. Add one above when you get an assignment.</p></div>'}

    ${done.length ? `
      <details class="table-view">
        <summary>Completed (${done.length})</summary>
        <ul class="task-list">${done.map(deadlineRowHtml).join('')}</ul>
      </details>` : ''}
  `;

  container.querySelector('#deadline-form').onsubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const title = String(form.get('title')).trim();
    const due = form.get('due');
    if (!title || !isValidKey(due)) return;
    data.deadlines.push({ id: makeId(), title, due, done: false });
    saveData();
    render();
    document.querySelector('#deadline-form input[name="title"]').focus();
  };

  container.querySelectorAll('[data-deadline-toggle]').forEach((box) => {
    box.onchange = () => {
      const d = findDeadline(box.dataset.deadlineToggle);
      d.done = box.checked;
      saveData();
      render();
    };
  });

  container.querySelectorAll('[data-deadline-edit]').forEach((btn) => {
    btn.onclick = () => openDeadlineForm(findDeadline(btn.dataset.deadlineEdit));
  });

  container.querySelectorAll('[data-deadline-delete]').forEach((btn) => {
    btn.onclick = () => {
      const d = findDeadline(btn.dataset.deadlineDelete);
      if (!confirm(`Delete "${d.title}"?`)) return;
      data.deadlines = data.deadlines.filter((x) => x.id !== d.id);
      saveData();
      render();
    };
  });
}

function findDeadline(id) {
  return data.deadlines.find((d) => d.id === id);
}

function deadlineRowHtml(d) {
  const info = deadlineInfo(d);
  const dueDate = keyToDate(d.due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const meta = d.done ? `Was due ${dueDate}` : `${info.icon} ${info.text} · ${dueDate}`;
  return `
    <li class="task deadline level-${d.done ? 'done' : info.level} ${d.done ? 'done' : ''}">
      <label class="check">
        <input type="checkbox" data-deadline-toggle="${d.id}" ${d.done ? 'checked' : ''} aria-label="Done">
        <span></span>
      </label>
      <button class="task-body" data-deadline-edit="${d.id}">
        <span class="task-title">${esc(d.title)}</span>
        <span class="task-meta">${meta}</span>
      </button>
      <button class="icon-btn" data-deadline-delete="${d.id}" aria-label="Delete deadline">✕</button>
    </li>`;
}

function openDeadlineForm(d) {
  openDialog('Edit deadline', `
    <label class="field">Assignment
      <input name="title" required maxlength="80" value="${esc(d.title)}">
    </label>
    <label class="field">Due date
      <input type="date" name="due" required value="${esc(d.due)}">
    </label>
  `, (form) => {
    const title = String(form.get('title')).trim();
    const due = form.get('due');
    if (title) d.title = title;
    if (isValidKey(due)) d.due = due;
    saveData();
    render();
  });
}
