// app.js
// The "glue": decides which screen to show, and holds the shared pop-up helper.
//
// The app uses the part of the address after "#" to know which screen you're on:
//   #/day              -> today's planner
//   #/day/2026-12-18   -> the planner for that date
//   #/focus            -> focus areas

function render() {
  const parts = (location.hash || '#/day').replace(/^#\/?/, '').split('/');
  const page = parts[0] || 'day';
  const app = document.getElementById('app');

  if (page === 'focus') {
    renderFocusPage(app);
  } else {
    const dateKey = isValidKey(parts[1] || '') ? parts[1] : todayKey();
    renderDayPage(app, dateKey);
  }

  // Highlight the current tab in the bottom bar.
  const activeTab = page === 'focus' ? 'focus' : 'day';
  document.querySelectorAll('.tabbar a').forEach((link) => {
    link.classList.toggle('active', link.dataset.tab === activeTab);
  });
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
render();
