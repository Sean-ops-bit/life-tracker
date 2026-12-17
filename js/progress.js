// progress.js
// The Progress screen: how you've been doing over the last 7 or 30 days.
//   - three headline numbers (tasks done, check-ins, check-in streak)
//   - a bar chart of how many of each day's tasks you finished
//   - one card per focus area with its ratings chart, tasks and streak
//   - a table with the same numbers (handy if a chart is hard to read)
//
// The charts are drawn as SVG (a picture format made of shapes) with plain
// JavaScript, so no chart library is needed.

let progressDays = 7; // which period is selected: 7 or 30

// Each chart on the page remembers how to draw itself, so we can redraw
// it at the right width when the window is resized.
let chartDrawers = {};

function renderProgressPage(container) {
  const keys = lastNDays(progressDays);
  const prevKeys = lastNDays(progressDays, addDays(todayKey(), -progressDays));
  const areas = sortedFocusAreas();
  const hasAnyData = Object.keys(data.days).length > 0;

  const tasks = taskCounts(keys);
  const checkins = keys.filter(hasCheckedIn).length;
  const streakNow = currentStreak(hasCheckedIn);
  const streakBest = bestStreak(hasCheckedIn);

  container.innerHTML = `
    <div class="page-head"><h2>Progress</h2></div>

    <div class="segmented period-picker" role="radiogroup" aria-label="Time period">
      ${[7, 30].map((n) => `
        <label class="seg">
          <input type="radio" name="period" value="${n}" ${n === progressDays ? 'checked' : ''}>
          <span>Last ${n} days</span>
        </label>`).join('')}
    </div>

    ${!hasAnyData ? `
      <div class="empty"><p>Nothing to show yet. Plan a few days and do your check-ins,
      and your charts will appear here.</p></div>` : `

    <div class="tiles">
      ${tileHtml('Tasks done', tasks.pct === null ? '–' : tasks.pct + '%', `${tasks.done} of ${tasks.planned} tasks`)}
      ${tileHtml('Check-ins', `${checkins}/${progressDays}`, 'days checked in')}
      ${tileHtml('Check-in streak', `${streakNow} ${streakNow === 1 ? 'day' : 'days'}`, `best: ${streakBest}`)}
    </div>

    <div class="chart-card">
      <h3 class="chart-title">Tasks finished each day</h3>
      <p class="muted small">Share of that day's planned tasks you ticked off. Tap a bar for details.</p>
      <div class="chart" data-chart="completion"></div>
    </div>

    <h3 class="section-title">Focus areas</h3>
    ${areas.length === 0
      ? '<p class="muted small"><a class="link" href="#/focus">Add focus areas</a> to see progress for each one.</p>'
      : areas.map((area) => areaCardHtml(area, keys, prevKeys)).join('')}

    <details class="table-view">
      <summary>Show the numbers as a table</summary>
      ${dataTableHtml(keys, areas)}
    </details>
    `}
  `;

  // Switching between 7 and 30 days
  container.querySelectorAll('input[name="period"]').forEach((radio) => {
    radio.onchange = () => {
      progressDays = Number(radio.value);
      render();
    };
  });

  // Tell each chart how to draw itself, then draw them all.
  chartDrawers = { completion: (width) => completionBarsSvg(keys, width) };
  areas.forEach((area) => {
    chartDrawers['area-' + area.id] = (width) => ratingLineSvg(keys, area, width);
  });
  drawCharts(container);
}

function drawCharts(container) {
  container.querySelectorAll('[data-chart]').forEach((el) => {
    const draw = chartDrawers[el.dataset.chart];
    if (draw) el.innerHTML = draw(el.clientWidth);
    bindChartTooltips(el);
  });
}

function tileHtml(label, value, sub) {
  return `
    <div class="tile">
      <div class="tile-label">${label}</div>
      <div class="tile-value">${value}</div>
      <div class="muted small">${sub}</div>
    </div>`;
}

function areaCardHtml(area, keys, prevKeys) {
  const avg = averageRating(keys, area.id);
  const prevAvg = averageRating(prevKeys, area.id);
  const tasks = taskCounts(keys, area.id);
  const streak = currentStreak((key) => didTaskInArea(key, area.id));

  let change = '';
  if (avg !== null && prevAvg !== null) {
    const diff = avg - prevAvg;
    const arrow = diff > 0.05 ? '↑' : diff < -0.05 ? '↓' : '→';
    change = `${arrow} ${Math.abs(diff).toFixed(1)} vs previous ${progressDays} days`;
  }

  const hasRatings = keys.some((key) => getRating(key, area.id));

  return `
    <div class="chart-card" style="--accent:${esc(area.color)}">
      <div class="area-head">
        <span class="dot"></span>
        <h3 class="chart-title">${esc(area.name)}</h3>
        <span class="priority">${priorityDots(area.priority)}</span>
      </div>
      <div class="area-stats">
        <div><div class="stat-value">${avg === null ? '–' : avg.toFixed(1)}<span class="muted small"> / 5</span></div>
             <div class="muted small">avg rating${change ? `<br>${change}` : ''}</div></div>
        <div><div class="stat-value">${tasks.planned ? `${tasks.done}/${tasks.planned}` : '–'}</div>
             <div class="muted small">tasks done</div></div>
        <div><div class="stat-value">${streak}</div>
             <div class="muted small">day streak<br>doing a task</div></div>
      </div>
      ${hasRatings
        ? `<div class="chart" data-chart="area-${area.id}"></div>`
        : '<p class="muted small">No ratings in this period yet. Rate this area in your check-in.</p>'}
    </div>`;
}

// ---------- Charts ----------

// Short labels for the x-axis and tooltips.
function shortDate(key) {
  return keyToDate(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
function shortWeekday(key) {
  return keyToDate(key).toLocaleDateString(undefined, { weekday: 'short' });
}

// The outline of a bar with rounded top corners and a flat bottom.
function roundedTopBar(x, yTop, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${yTop + h} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} `
    + `H${x + w - r} Q${x + w},${yTop} ${x + w},${yTop + r} V${yTop + h} Z`;
}

// Bar chart: % of each day's tasks completed.
function completionBarsSvg(keys, width) {
  const height = 150;
  const axisHeight = 22;
  const left = 38;
  const right = 4;
  const top = 8;
  const plotW = width - left - right;
  const plotH = height - top;
  const band = plotW / keys.length;
  const barW = Math.max(2, Math.min(28, band - 2)); // 2px gap between bars
  const y = (pct) => top + plotH * (1 - pct / 100);

  const grid = [0, 50, 100].map((p) => `
    <line x1="${left}" x2="${width - right}" y1="${y(p)}" y2="${y(p)}" class="${p === 0 ? 'axis-line' : 'grid-line'}"/>
    <text x="${left - 6}" y="${y(p) + 4}" class="tick" text-anchor="end">${p}%</text>`).join('');

  const columns = keys.map((key, i) => {
    const c = taskCounts([key]);
    const x = left + band * i;
    const cx = x + band / 2;
    const label = `${shortWeekday(key)} ${shortDate(key)}`;
    const tip = c.planned ? `${label}: ${c.done} of ${c.planned} done (${c.pct}%)` : `${label}: nothing planned`;

    let mark = '';
    if (c.planned && c.pct > 0) {
      mark = `<path d="${roundedTopBar(cx - barW / 2, y(c.pct), barW, y(0) - y(c.pct))}" class="bar"/>`;
    } else if (c.planned) {
      // 0% done: a small stub so it looks different from "nothing planned"
      mark = `<rect x="${cx - barW / 2}" y="${y(0) - 2}" width="${barW}" height="2" class="bar-zero"/>`;
    }

    // Label every day for 7 days; for 30 days, every 7th day (always including today).
    const showLabel = keys.length <= 7 || (keys.length - 1 - i) % 7 === 0;
    const xLabel = showLabel
      ? `<text x="${cx}" y="${height + 16}" class="tick" text-anchor="middle">${keys.length <= 7 ? shortWeekday(key) : shortDate(key)}</text>`
      : '';

    // An invisible column the full height of the chart: easy to hover or tap.
    const hit = `<rect x="${x}" y="${top}" width="${band}" height="${plotH}" class="hit" data-tip="${esc(tip)}"/>`;
    return mark + xLabel + hit;
  }).join('');

  return `<svg width="${width}" height="${height + axisHeight}" role="img"
    aria-label="Bar chart of the share of tasks completed each day">${grid}${columns}</svg>`;
}

// Line chart: an area's 1-5 rating each day. Days you didn't rate leave a gap.
function ratingLineSvg(keys, area, width) {
  const height = 100;
  const axisHeight = 20;
  const left = 22;
  const right = 8;
  const top = 8;
  const plotW = width - left - right;
  const plotH = height - top - 4;
  const band = plotW / keys.length;
  const x = (i) => left + band * i + band / 2;
  const y = (rating) => top + plotH * (5 - rating) / 4;

  const grid = [1, 3, 5].map((r) => `
    <line x1="${left}" x2="${width - right}" y1="${y(r)}" y2="${y(r)}" class="${r === 1 ? 'axis-line' : 'grid-line'}"/>
    <text x="${left - 6}" y="${y(r) + 4}" class="tick" text-anchor="end">${r}</text>`).join('');

  // Build the line, lifting the pen ("M") wherever a day wasn't rated.
  let path = '';
  let penDown = false;
  keys.forEach((key, i) => {
    const r = getRating(key, area.id);
    if (r) {
      path += `${penDown ? 'L' : 'M'}${x(i)},${y(r)} `;
      penDown = true;
    } else {
      penDown = false;
    }
  });

  const dots = keys.map((key, i) => {
    const r = getRating(key, area.id);
    return r ? `<circle cx="${x(i)}" cy="${y(r)}" r="4" class="line-dot"/>` : '';
  }).join('');

  const hits = keys.map((key, i) => {
    const r = getRating(key, area.id);
    const tip = `${shortWeekday(key)} ${shortDate(key)}: ${r ? `rated ${r} / 5` : 'not rated'}`;
    return `<rect x="${left + band * i}" y="${top}" width="${band}" height="${plotH}" class="hit" data-tip="${esc(tip)}"/>`;
  }).join('');

  const xLabels = `
    <text x="${left}" y="${height + 14}" class="tick" text-anchor="start">${shortDate(keys[0])}</text>
    <text x="${width - right}" y="${height + 14}" class="tick" text-anchor="end">Today</text>`;

  return `<svg width="${width}" height="${height + axisHeight}" role="img" style="--accent:${esc(area.color)}"
    aria-label="Line chart of daily ratings for ${esc(area.name)}">
    ${grid}<path d="${path}" class="line"/>${dots}${xLabels}${hits}</svg>`;
}

// Shows a small label when you hover over (or tap) a part of a chart.
function bindChartTooltips(chartEl) {
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  chartEl.appendChild(tip);

  const show = (target) => {
    chartEl.querySelectorAll('.hit.active').forEach((el) => el.classList.remove('active'));
    target.classList.add('active');
    tip.textContent = target.dataset.tip;
    tip.hidden = false;
    const box = target.getBoundingClientRect();
    const chartBox = chartEl.getBoundingClientRect();
    const centre = box.left + box.width / 2 - chartBox.left;
    // keep the label inside the chart's edges
    const half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(chartBox.width - half, centre)) + 'px';
  };
  const hide = () => {
    tip.hidden = true;
    chartEl.querySelectorAll('.hit.active').forEach((el) => el.classList.remove('active'));
  };

  chartEl.querySelectorAll('[data-tip]').forEach((el) => {
    el.addEventListener('pointerenter', () => show(el));
    el.addEventListener('click', () => show(el)); // phones: tap
  });
  chartEl.addEventListener('pointerleave', hide);
}

// The same numbers as the charts, as a table. Newest day first.
function dataTableHtml(keys, areas) {
  const rows = [...keys].reverse().map((key) => {
    const c = taskCounts([key]);
    const ratingCells = areas.map((a) => `<td>${getRating(key, a.id) || '–'}</td>`).join('');
    return `<tr><th scope="row">${shortWeekday(key)} ${shortDate(key)}</th>
      <td>${c.planned ? `${c.done}/${c.planned}` : '–'}</td>${ratingCells}</tr>`;
  }).join('');

  return `
    <div class="table-scroll">
      <table>
        <thead><tr><th scope="col">Day</th><th scope="col">Tasks done</th>
          ${areas.map((a) => `<th scope="col">${esc(a.name)}</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// Redraw charts at the new width when the window size changes (e.g. phone rotated).
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (location.hash.startsWith('#/progress')) drawCharts(document.getElementById('app'));
  }, 150);
});
