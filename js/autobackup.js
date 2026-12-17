// autobackup.js
// Automatic backup: after every change, the app quietly saves a copy of all your
// data into ONE file you choose (for example in your OneDrive folder, which is
// itself backed up online).
//
// How: Edge and Chrome on computers let a page write to a file, but only one
// that YOU picked, and only after you've said yes. Phones' browsers don't
// support this, so there the manual "Download backup" button is used instead.
//
// The browser remembers WHICH file you picked (stored in IndexedDB, a small
// database inside the browser). It may ask your permission again after you
// restart the app; if so, a banner at the top asks you to tap once to allow it.

const autoBackup = {
  supported: 'showSaveFilePicker' in window,
  handle: null,      // the file you picked
  status: 'off',     // 'off' | 'on' | 'paused' (needs your OK again) | 'error'
  timer: null,
};
const LAST_AUTO_KEY = 'lifeTracker.lastAutoBackup'; // when the last copy was written

// ----- Tiny helper to keep the file handle in IndexedDB -----
function handleStore(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('lifeTracker-autobackup', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('handles');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('handles', mode);
      const request = action(tx.objectStore('handles'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
    };
  });
}

// Runs once when the app starts: is there a file from before, and may we still write to it?
async function initAutoBackup() {
  if (!autoBackup.supported) return;
  try {
    autoBackup.handle = await handleStore('readonly', (s) => s.get('file'));
    if (!autoBackup.handle) return;
    const permission = await autoBackup.handle.queryPermission({ mode: 'readwrite' });
    autoBackup.status = permission === 'granted' ? 'on' : 'paused';
  } catch (error) {
    console.warn('Could not load automatic backup settings', error);
  }
  render();
}

// "Turn on automatic backup": you pick (or create) the file.
async function chooseAutoBackupFile() {
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: 'life-tracker-backup.json',
      startIn: 'documents',
      types: [{ description: 'Life Tracker backup', accept: { 'application/json': ['.json'] } }],
    });
    autoBackup.handle = handle;
    await handleStore('readwrite', (s) => s.put(handle, 'file'));
    autoBackup.status = 'on';
    await writeAutoBackup();
  } catch (error) {
    if (error.name !== 'AbortError') alert('Couldn\'t set up automatic backup: ' + error.message);
  }
  render();
}

// "Turn back on" (after a restart, the browser may need you to allow it again).
async function resumeAutoBackup() {
  if (!autoBackup.handle) return;
  try {
    const permission = await autoBackup.handle.requestPermission({ mode: 'readwrite' });
    autoBackup.status = permission === 'granted' ? 'on' : 'paused';
    if (autoBackup.status === 'on') await writeAutoBackup();
  } catch (error) {
    autoBackup.status = 'error';
  }
  render();
}

async function turnOffAutoBackup() {
  autoBackup.handle = null;
  autoBackup.status = 'off';
  await handleStore('readwrite', (s) => s.delete('file'));
  render();
}

// Writes all your data into the chosen file.
async function writeAutoBackup() {
  if (autoBackup.status !== 'on' || !autoBackup.handle) return;
  try {
    const writable = await autoBackup.handle.createWritable();
    await writable.write(JSON.stringify(data, null, 2));
    await writable.close();
    localStorage.setItem(LAST_AUTO_KEY, new Date().toISOString());
  } catch (error) {
    console.warn('Automatic backup failed', error);
    autoBackup.status = error.name === 'NotAllowedError' ? 'paused' : 'error';
    renderBanner();
  }
}

// Called by saveData(). Waits 2 seconds so lots of quick changes = one write.
function scheduleAutoBackup() {
  if (autoBackup.status !== 'on') return;
  clearTimeout(autoBackup.timer);
  autoBackup.timer = setTimeout(writeAutoBackup, 2000);
}

function lastAutoBackupText() {
  const iso = localStorage.getItem(LAST_AUTO_KEY);
  if (!iso) return '';
  const when = new Date(iso);
  const sameDay = toKey(when) === todayKey();
  return sameDay
    ? `today at ${when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
    : formatLongDate(toKey(when));
}

// The banner at the top of every screen when backup needs your attention.
function renderBanner() {
  const banner = document.getElementById('banner');
  if (!banner) return;
  if (autoBackup.status === 'paused' || autoBackup.status === 'error') {
    banner.innerHTML = `
      <div class="hint warn banner">
        ${autoBackup.status === 'paused'
          ? 'Automatic backup is paused until you allow it again.'
          : 'Automatic backup stopped working. Pick the file again.'}
        <button class="btn small" id="banner-resume">${autoBackup.status === 'paused' ? 'Allow' : 'Pick file'}</button>
      </div>`;
    banner.querySelector('#banner-resume').onclick =
      autoBackup.status === 'paused' ? resumeAutoBackup : chooseAutoBackupFile;
  } else {
    banner.innerHTML = '';
  }
}

// The automatic backup part of the "Your data" box on the Focus screen.
function autoBackupHtml() {
  if (!autoBackup.supported) {
    return '<p class="muted small">Automatic backup works in Edge or Chrome on a computer. Here, use Download backup.</p>';
  }
  if (autoBackup.status === 'on') {
    const last = lastAutoBackupText();
    return `
      <div class="hint good">✓ Automatic backup is on. Every change is copied to
        <strong>${esc(autoBackup.handle.name)}</strong>${last ? ` (last saved ${last})` : ''}.</div>
      <div class="button-row">
        <button class="btn small" id="auto-change">Change file</button>
        <button class="btn small ghost" id="auto-off">Turn off</button>
      </div>`;
  }
  if (autoBackup.status === 'paused' || autoBackup.status === 'error') {
    return `<p class="small">Automatic backup is paused. Use the button at the top of the screen.</p>`;
  }
  return `
    <p class="small"><strong>Automatic backup:</strong> pick a file once (your OneDrive
      folder is a good place) and every change will be copied there.</p>
    <div class="button-row"><button class="btn primary" id="auto-on">Turn on automatic backup</button></div>`;
}

function bindAutoBackupButtons(container) {
  const on = container.querySelector('#auto-on');
  const change = container.querySelector('#auto-change');
  const off = container.querySelector('#auto-off');
  if (on) on.onclick = chooseAutoBackupFile;
  if (change) change.onclick = chooseAutoBackupFile;
  if (off) off.onclick = turnOffAutoBackup;
}
