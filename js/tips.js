// tips.js
// The Tips screen:
//   - one card per focus area you're struggling with: what's wrong + 2-3 suggestions
//   - "+ Plan it" puts a suggestion on tomorrow's plan
//   - "Customise the rules" lets you change thresholds and rewrite the tips

let ruleEditorOpen = false; // keeps the editor open after you press Save

function renderTipsPage(container) {
  const { enoughData, reports } = findStrugglingAreas();

  let body;
  if (data.focusAreas.length === 0) {
    body = '<div class="empty"><p><a class="link" href="#/focus">Add your focus areas</a> first.</p></div>';
  } else if (!enoughData) {
    body = `<div class="empty"><p>Not enough to go on yet. Use the planner and check-ins for at least
      ${MIN_DAYS_OF_DATA} days, and suggestions will appear here.</p></div>`;
  } else if (reports.length === 0) {
    body = '<div class="hint good">✓ Nothing stands out this week. All your areas look on track.</div>';
  } else {
    body = reports.map(reportCardHtml).join('');
  }

  container.innerHTML = `
    <div class="page-head"><h2>Tips</h2></div>
    <p class="muted">Areas that need attention, based on your last ${ANALYSIS_DAYS} days.</p>
    ${body}
    <details class="rule-editor" ${ruleEditorOpen ? 'open' : ''}>
      <summary>Customise the rules</summary>
      ${ruleEditorHtml()}
    </details>
  `;

  // Fetch suggestions for each card (may take a moment if an AI provider is added).
  reports.forEach((report) => {
    getSuggestions(report).then((tips) => {
      const list = container.querySelector(`[data-tips-for="${report.area.id}"]`);
      if (list) fillTipList(list, report.area, tips);
    });
  });

  bindRuleEditor(container);
}

function reportCardHtml(report) {
  const { area, issues } = report;
  return `
    <div class="chart-card" style="--accent:${esc(area.color)}">
      <div class="area-head">
        <span class="dot"></span>
        <h3 class="chart-title">${esc(area.name)}</h3>
        <span class="priority">${priorityDots(area.priority)}</span>
      </div>
      <ul class="issues">
        ${issues.map((i) => `<li><span class="warn-text">⚠</span> ${esc(i.reason)}</li>`).join('')}
      </ul>
      <ul class="tip-list" data-tips-for="${area.id}"><li class="muted small">Finding suggestions…</li></ul>
    </div>`;
}

function fillTipList(list, area, tips) {
  if (tips.length === 0) {
    list.innerHTML = '<li class="muted small">No suggestions. Add some in "Customise the rules" below.</li>';
    return;
  }
  list.innerHTML = tips.map((tip, i) => `
    <li class="tip">
      <span class="tip-text">💡 ${esc(tip.text)}${tip.source !== 'rules' ? ` <span class="badge">${esc(tip.source)}</span>` : ''}</span>
      <button class="btn small ghost" data-plan-tip="${i}">+ Plan it</button>
    </li>`).join('');

  // "+ Plan it": add the suggestion as a task on tomorrow's plan.
  list.querySelectorAll('[data-plan-tip]').forEach((btn) => {
    btn.onclick = () => {
      const tomorrow = addDays(todayKey(), 1);
      getDay(tomorrow).tasks.push({
        id: makeId(),
        title: tips[Number(btn.dataset.planTip)].text,
        focusId: area.id,
        start: '',
        end: '',
        done: false,
      });
      saveData();
      btn.textContent = '✓ Added to tomorrow';
      btn.disabled = true;
    };
  });
}

// ---------- Rule editor ----------

function ruleEditorHtml() {
  return `
    <form id="rule-form">
      <p class="muted small">In tips, <code>{area}</code> becomes the area's name and <code>{goal}</code> its goal.
        Put one tip per line.</p>
      ${SUGGESTION_RULES.map((rule) => {
        const s = getRuleSettings(rule);
        return `
          <fieldset class="rule">
            <label class="rule-toggle">
              <input type="checkbox" name="${rule.id}.enabled" ${s.enabled ? 'checked' : ''}>
              <strong>${rule.name}</strong>
            </label>
            <label class="field">${rule.thresholdLabel}
              <span class="inline-input">
                <input type="number" name="${rule.id}.threshold" value="${s.threshold}"
                  min="${rule.min}" max="${rule.max}" step="${rule.step}" required>
                <span class="muted">${rule.unit}</span>
              </span>
            </label>
            <label class="field">Tips
              <textarea name="${rule.id}.tips" rows="5">${esc(s.tips.join('\n'))}</textarea>
            </label>
          </fieldset>`;
      }).join('')}
      <div class="dialog-buttons">
        <button type="button" class="btn ghost" id="reset-rules">Reset to defaults</button>
        <button class="btn primary">Save rules</button>
      </div>
    </form>`;
}

function bindRuleEditor(container) {
  const details = container.querySelector('.rule-editor');
  details.ontoggle = () => { ruleEditorOpen = details.open; };

  container.querySelector('#rule-form').onsubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    data.settings.rules = {};
    SUGGESTION_RULES.forEach((rule) => {
      data.settings.rules[rule.id] = {
        enabled: form.get(`${rule.id}.enabled`) === 'on',
        threshold: Number(form.get(`${rule.id}.threshold`)),
        tips: form.get(`${rule.id}.tips`).split('\n').map((t) => t.trim()).filter(Boolean),
      };
    });
    saveData();
    render();
  };

  container.querySelector('#reset-rules').onclick = () => {
    if (!confirm('Put all rules and tips back to how they started? Your edits will be lost.')) return;
    delete data.settings.rules;
    saveData();
    render();
  };
}
