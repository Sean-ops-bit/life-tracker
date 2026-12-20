// app.js
// The "glue": decides which screen to show, and holds the shared pop-up helper.
//
// The app uses the part of the address after "#" to know which screen you're on:
//   #/day              -> Today: your basics, gym, deadlines and tasks
//   #/day/2026-12-18   -> the same for another date
//   #/college          -> college deadlines
//   #/checkin          -> today's check-in (or #/checkin/2026-12-16 for another day)
//   #/plan             -> plan tomorrow
//   #/progress         -> charts and streaks
//   #/settings         -> times, gym split, links to the screens below
//   #/tips             -> suggestions (reached from Settings)
//   #/focus            -> focus areas + backups (reached from Settings)

function render() {
  const parts = (location.hash || '#/day').replace(/^#\/?/, '').split('/');
  const pages = ['day', 'college', 'checkin', 'plan', 'progress', 'settings', 'tips', 'focus'];
  const page = pages.includes(parts[0]) ? parts[0] : 'day';
  const dateKey = isValidKey(parts[1] || '') ? parts[1] : todayKey();
  const app = document.getElementById('app');

  if (page === 'focus') renderFocusPage(app);
  else if (page === 'college') renderCollegePage(app);
  else if (page === 'settings') renderSettingsPage(app);
  else if (page === 'plan') renderPlanPage(app);
  else if (page === 'progress') renderProgressPage(app);
  else if (page === 'tips') renderTipsPage(app);
  else if (page === 'checkin') renderCheckinPage(app, dateKey);
  else renderTodayPage(app, dateKey);

  renderBanner(); // the automatic-backup banner, if it needs your attention

  // Highlight the current tab in the bottom bar. Focus and Tips live under Settings.
  const activeTab = page === 'focus' || page === 'tips' ? 'settings' : page;
  document.querySelectorAll('.tabbar a').forEach((link) => {
    link.classList.toggle('active', link.dataset.tab === activeTab);
  });

  // A red dot on the College tab when something is due within 3 days.
  const collegeTab = document.querySelector('.tabbar a[data-tab="college"]');
  if (collegeTab) collegeTab.classList.toggle('alert', urgentDeadlineCount() > 0);
}

// Shows a pop-up form. `onSave` gets the form's values when you press Save.
function openDialog(title, fieldsHtml, onSave) {
  const dialog = document.getElementById('dialog');
  dialog.innerHTML = `
    <form method="dialog" class="dialog-form">
      <h2>${esc(title)}</h2>
      ${fieldsHtml}
      <div class="dialog-buttons">
        <button value="cancel" formnovalidate class="btn ghost">Cancel</button>
        <button value="save" class="btn primary">Save</button>
      </div>
    </form>`;

  const form = dialog.querySelector('form');
  form.addEventListener('submit', (event) => {
    if (event.submitter && event.submitter.value === 'save') {
      onSave(new FormData(form));
    }
  });

  dialog.showModal();
}

// Re-draw when the address changes (tab tap, next/previous day) and on first load.
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

// If the app was left open overnight, "Today" would be yesterday when you come
// back. So when the app is shown again on a new day, redraw it.
let renderedOn = todayKey();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && todayKey() !== renderedOn) {
    renderedOn = todayKey();
    render();
  }
});

// Lets the app work offline and be installed on a phone's home screen.
// (Only works when the app is served from a web address, not opened as a file.)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js');
}

render();
initAutoBackup(); // see autobackup.js
