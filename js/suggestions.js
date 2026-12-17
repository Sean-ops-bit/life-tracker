// suggestions.js
// Finds the focus areas where you're struggling, and picks suggestions for them.
//
// HOW IT WORKS
// 1. We look at the last 7 days (ending today if you've checked in, otherwise yesterday).
// 2. Each RULE below checks one kind of problem for each focus area.
// 3. If any rule flags an area, that area gets a "report": what's wrong, plus its numbers.
// 4. Each report is handed to the SUGGESTION PROVIDERS, which return tips.
//    Today there's one provider (the rules' own tips). An AI provider can be
//    added later without changing anything else; see the bottom of this file.
//
// You can switch rules on/off, change their thresholds and rewrite their tips
// on the Tips screen. Your changes are saved in data.settings.rules.

const ANALYSIS_DAYS = 7;
const MIN_DAYS_OF_DATA = 3; // don't judge you until there's a few days to go on

const SUGGESTION_RULES = [
  {
    id: 'lowRating',
    name: 'Low ratings',
    thresholdLabel: 'Flag an area when its average rating is at or below',
    unit: '/ 5',
    min: 1, max: 5, step: 0.5,
    defaults: {
      enabled: true,
      threshold: 2.5,
      tips: [
        'Write down one thing that got in the way of {area} this week, and one small fix to try tomorrow.',
        'Shrink it: do a 10-minute version of your {area} goal for the next 3 days.',
        'Re-read your {area} goal ("{goal}"). If it no longer fits, rewrite it so it feels doable.',
      ],
    },
    // Returns a sentence describing the problem, or null if there isn't one.
    check(stats, threshold) {
      if (stats.ratingsCount < 2 || stats.avgRating > threshold) return null;
      return `Average rating ${stats.avgRating.toFixed(1)} / 5 from ${stats.ratingsCount} check-ins`;
    },
  },
  {
    id: 'missedTasks',
    name: 'Missed tasks',
    thresholdLabel: 'Flag an area when you finish less than this % of its tasks',
    unit: '%',
    min: 0, max: 100, step: 5,
    defaults: {
      enabled: true,
      threshold: 50,
      tips: [
        'Plan fewer {area} tasks: one or two a day that you\'ll definitely finish beats four you skip.',
        'Give your next {area} task a fixed time slot instead of leaving it as a loose to-do.',
        'Break the {area} task you keep putting off into a first step that takes under 15 minutes.',
      ],
    },
    check(stats, threshold) {
      if (stats.planned < 3 || stats.completion >= threshold) return null;
      return `Finished ${stats.done} of ${stats.planned} tasks (${stats.completion}%)`;
    },
  },
  {
    id: 'littleTime',
    name: 'Top priority getting little time',
    thresholdLabel: 'Flag a priority 4–5 area planned on fewer than this many of the last 7 days',
    unit: 'days',
    min: 1, max: 7, step: 1,
    defaults: {
      enabled: true,
      threshold: 3,
      tips: [
        'Block 30 minutes for {area} tomorrow, before lower-priority things fill the day.',
        'Attach {area} to something you already do every day, like straight after breakfast.',
        'If {area} keeps getting no time, ask whether it\'s really a top priority right now, and lower its priority if not.',
      ],
    },
    check(stats, threshold, area) {
      if (area.priority < 4 || stats.daysWithTasks >= threshold) return null;
      return stats.daysWithTasks === 0
        ? `Priority ${area.priority}, but no tasks planned in the last ${ANALYSIS_DAYS} days`
        : `Priority ${area.priority}, but planned on only ${stats.daysWithTasks} of the last ${ANALYSIS_DAYS} days`;
    },
  },
];

// A rule's settings: your saved changes on top of the defaults.
function getRuleSettings(rule) {
  const saved = data.settings?.rules?.[rule.id] || {};
  return { ...rule.defaults, ...saved };
}

function analysisDays() {
  const end = hasCheckedIn(todayKey()) ? todayKey() : addDays(todayKey(), -1);
  return lastNDays(ANALYSIS_DAYS, end);
}

// Is there enough data in the window to say anything useful?
function hasEnoughData(keys) {
  const daysWithData = keys.filter((key) => {
    const day = data.days[key];
    return day && (day.tasks.length > 0 || hasCheckedIn(key));
  }).length;
  return daysWithData >= MIN_DAYS_OF_DATA;
}

// The numbers the rules look at, for one area.
function areaStats(area, keys) {
  const tasks = taskCounts(keys, area.id);
  return {
    avgRating: averageRating(keys, area.id),
    ratingsCount: keys.filter((key) => getRating(key, area.id)).length,
    planned: tasks.planned,
    done: tasks.done,
    completion: tasks.pct,
    daysWithTasks: keys.filter((key) => data.days[key]?.tasks.some((t) => t.focusId === area.id)).length,
  };
}

// One report per struggling area, most important areas first.
// Each report: { area, stats, issues: [{ rule, reason }], recentNotes }
function findStrugglingAreas() {
  const keys = analysisDays();
  if (!hasEnoughData(keys)) return { enoughData: false, reports: [] };

  // Your check-in notes from the period. The rules don't use them,
  // but an AI provider could.
  const recentNotes = keys
    .map((key) => ({ date: key, note: data.days[key]?.checkin?.note || '' }))
    .filter((n) => n.note.trim());

  const reports = [];
  sortedFocusAreas().forEach((area) => {
    const stats = areaStats(area, keys);
    const issues = [];
    SUGGESTION_RULES.forEach((rule) => {
      const settings = getRuleSettings(rule);
      if (!settings.enabled) return;
      const reason = rule.check(stats, Number(settings.threshold), area);
      if (reason) issues.push({ rule, reason });
    });
    if (issues.length) reports.push({ area, stats, issues, recentNotes });
  });

  return { enoughData: true, reports };
}

// Fills in {area} and {goal}. Returns null if the tip needs a goal you haven't written.
function fillTip(template, area) {
  if (template.includes('{goal}') && !area.goal) return null;
  return template.split('{area}').join(area.name).split('{goal}').join(area.goal);
}

// ---------- Suggestion providers ----------

// The built-in provider: takes tips from each problem rule in turn
// (first tip of each, then second of each...) until it has 3.
function ruleBasedProvider(report) {
  const lists = report.issues.map(({ rule }) =>
    getRuleSettings(rule).tips.map((t) => fillTip(t, report.area)).filter(Boolean));
  const picked = [];
  for (let round = 0; picked.length < 3 && lists.some((l) => l[round]); round++) {
    lists.forEach((list) => {
      if (list[round] && picked.length < 3 && !picked.includes(list[round])) picked.push(list[round]);
    });
  }
  return picked;
}

// Every provider gets a report and returns a list of tip strings
// (or a Promise of one, so slow ones like AI are fine).
//
// TO ADD AI SUGGESTIONS LATER:
//   1. Write a function like this:
//        async function aiProvider(report) {
//          const response = await fetch('/api/suggestions', {      // your own small server
//            method: 'POST',
//            headers: { 'Content-Type': 'application/json' },
//            body: JSON.stringify(report),
//          });
//          return (await response.json()).tips;                   // e.g. ["...", "..."]
//        }
//   2. Add it to the list below: [ruleBasedProvider, aiProvider]
//   Keep the AI key on that server, never in this browser code, or anyone
//   who opens the page could see it.
const suggestionProviders = [
  { name: 'rules', run: ruleBasedProvider },
];

// Runs every provider for one report. Returns [{ text, source }].
// If a provider fails (e.g. you're offline), the others still show.
async function getSuggestions(report) {
  const results = await Promise.all(suggestionProviders.map(async (provider) => {
    try {
      const tips = await provider.run(report);
      return (tips || []).map((text) => ({ text, source: provider.name }));
    } catch (error) {
      console.warn(`Suggestion provider "${provider.name}" failed`, error);
      return [];
    }
  }));
  return results.flat();
}
