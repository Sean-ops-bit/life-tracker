// focus.js
// The "Focus areas" screen: add, edit and delete the things you're focusing on.
// Priority goes from 1 (nice to have) to 5 (most important).

const FOCUS_COLORS = ['#7c9cff', '#4fd1a5', '#f6ad55', '#f687b3', '#b794f4', '#63b3ed', '#fc8181', '#f6e05e'];

function getFocusArea(id) {
  return data.focusAreas.find((area) => area.id === id);
}

// Highest priority first, then alphabetical.
function sortedFocusAreas() {
  return [...data.focusAreas].sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));
}

function priorityDots(priority) {
  return '●'.repeat(priority) + '○'.repeat(5 - priority);
}

function renderFocusPage(container) {
  const areas = sortedFocusAreas();

  container.innerHTML = `
    <div class="page-head">
      <h2>Focus areas</h2>
      <button class="btn primary" id="add-focus">+ Add</button>
    </div>
    <p class="muted">The parts of life you're working on. Priority 5 = most important.</p>

    ${areas.length === 0 ? `
      <div class="empty">
        <p>No focus areas yet.</p>
        <button class="btn" id="add-examples">Add some examples to start</button>
      </div>` : ''}

    <ul class="card-list">${areas.map(focusCardHtml).join('')}</ul>

    ${yourDataHtml()}
  `;

  // Backup buttons
  container.querySelector('#backup-download').onclick = () => {
    downloadBackup();
    render();
  };
  const fileInput = container.querySelector('#backup-file');
  container.querySelector('#backup-restore').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    if (fileInput.files[0]) restoreBackup(fileInput.files[0]);
    fileInput.value = '';
  };
  container.querySelector('#erase-all').onclick = eraseAllData;
  bindAutoBackupButtons(container);

  // Wire up the buttons we just drew.
  container.querySelector('#add-focus').onclick = () => openFocusForm();
  const examplesBtn = container.querySelector('#add-examples');
  if (examplesBtn) examplesBtn.onclick = addExampleFocusAreas;

  container.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.onclick = () => openFocusForm(getFocusArea(btn.dataset.edit));
  });
  container.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.onclick = () => deleteFocusArea(btn.dataset.delete);
  });
}

// The "Your data" box: backup, restore, erase.
function yourDataHtml() {
  const last = data.settings.lastBackup;
  const daysUsed = Object.keys(data.days).length;
  const daysSinceBackup = last ? Math.round((keyToDate(todayKey()) - keyToDate(last)) / 86400000) : null;
  const autoOn = autoBackup.status === 'on';
  const needsBackup = !autoOn && daysUsed >= 7 && (daysSinceBackup === null || daysSinceBackup >= 14);

  return `
    <h3 class="section-title">Your data</h3>
    <div class="panel">
      <p class="small">Everything saves automatically in this browser, on this device.
        A backup is an extra copy in case the browser's data is ever cleared.</p>
      ${autoBackupHtml()}
      ${needsBackup ? `<div class="hint warn">${last ? `Last backup was ${daysSinceBackup} days ago.` : 'You haven\'t made a backup yet.'}</div>` : ''}
      ${last && !needsBackup ? `<p class="muted small">Last downloaded backup: ${formatLongDate(last)}</p>` : ''}
      <div class="button-row">
        <button class="btn" id="backup-download">⬇ Download backup</button>
        <button class="btn" id="backup-restore">⬆ Restore from backup</button>
        <input type="file" id="backup-file" accept=".json,application/json" hidden>
      </div>
      <p><button class="btn small ghost danger" id="erase-all">Erase all data</button></p>
    </div>`;
}

function focusCardHtml(area) {
  return `
    <li class="card" style="--accent:${esc(area.color)}">
      <div class="card-top">
        <div class="card-title">${esc(area.name)}</div>
        <div class="priority" title="Priority ${area.priority} of 5">${priorityDots(area.priority)}</div>
      </div>
      <div class="muted small">${area.goal ? esc(area.goal) : 'No goal written yet'}</div>
      <div class="card-actions">
        <button class="btn small ghost" data-edit="${area.id}">Edit</button>
        <button class="btn small ghost danger" data-delete="${area.id}">Delete</button>
      </div>
    </li>`;
}

// Opens the add/edit pop-up. If `area` is given we're editing, otherwise adding.
function openFocusForm(area) {
  const current = area ? area.priority : 3;
  const priorityButtons = [1, 2, 3, 4, 5].map((n) => `
    <label class="seg">
      <input type="radio" name="priority" value="${n}" ${n === current ? 'checked' : ''}>
      <span>${n}</span>
    </label>`).join('');

  openDialog(area ? 'Edit focus area' : 'New focus area', `
    <label class="field">Name
      <input name="name" required maxlength="40" placeholder="e.g. Fitness" value="${esc(area?.name)}">
    </label>
    <label class="field">Goal
      <textarea name="goal" rows="2" maxlength="160" placeholder="e.g. Work out 3 times a week">${esc(area?.goal)}</textarea>
    </label>
    <div class="field">Priority <span class="muted small">(5 = most important)</span>
      <div class="segmented">${priorityButtons}</div>
    </div>
  `, (form) => {
    const values = {
      name: form.get('name').trim(),
      goal: form.get('goal').trim(),
      priority: Number(form.get('priority')),
    };
    if (area) {
      Object.assign(area, values);
    } else {
      data.focusAreas.push({
        id: makeId(),
        color: FOCUS_COLORS[data.focusAreas.length % FOCUS_COLORS.length],
        ...values,
      });
    }
    saveData();
    render();
  });
}

function deleteFocusArea(id) {
  const area = getFocusArea(id);
  if (!area) return;
  if (!confirm(`Delete "${area.name}"? Tasks linked to it are kept, but lose their link.`)) return;
  data.focusAreas = data.focusAreas.filter((a) => a.id !== id);
  saveData();
  render();
}

function addExampleFocusAreas() {
  const examples = [
    { name: 'Sleep', goal: 'In bed by 11pm, about 7.5 hours a night', priority: 5 },
    { name: 'Fitness', goal: 'Work out 3 times a week', priority: 4 },
    { name: 'Money', goal: 'Spend less than I earn and save every month', priority: 4 },
    { name: 'Side projects', goal: 'Finish one small project a month', priority: 3 },
    { name: 'Social life', goal: 'See or call a friend at least once a week', priority: 2 },
  ];
  examples.forEach((ex, i) => {
    data.focusAreas.push({ id: makeId(), color: FOCUS_COLORS[i], ...ex });
  });
  saveData();
  render();
}
