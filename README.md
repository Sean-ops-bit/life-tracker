# Life Tracker

A personal app to keep your life on track: plan your days, check in each evening,
see how you're doing, and get suggestions where you're struggling.

It's plain HTML, CSS and JavaScript. There's nothing to install, no account and
no server. Your data is saved in your browser.

---

## How to run it

### On your laptop
Double-click **`index.html`**. It opens in your web browser and works straight away.

> If you change the code and don't see your change, press **Ctrl+F5**
> (Windows) or **Cmd+Shift+R** (Mac) to reload without the browser's old copies.

### On your phone
Your phone can't open a file that lives on your laptop, so the app needs to be on
the web. The two easiest free options:

**Option A: Netlify Drop (2 minutes, no git needed)**
1. Go to <https://app.netlify.com/drop> and sign up for a free account.
2. Drag this whole folder onto the page.
3. You get a web address such as `https://something.netlify.app`. Open it on your phone.

**Option B: GitHub Pages (best if you'll keep changing the code)**
1. Make a free GitHub account and create a new **empty** repository called `life-tracker`.
2. In this folder, run (GitHub shows you these same lines, with your username):
   ```
   git remote add origin https://github.com/YOUR-USERNAME/life-tracker.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Source: Deploy from a branch → main → / (root) → Save**.
4. After a minute the app is at `https://YOUR-USERNAME.github.io/life-tracker/`.
5. Whenever you change something: `git add -A`, `git commit -m "what I changed"`, `git push`.

**Add it to your home screen** so it opens like a normal app (and works offline):
- **iPhone (Safari):** Share button → *Add to Home Screen*.
- **Android (Chrome):** ⋮ menu → *Add to Home screen* / *Install app*.

> ⚠ **Privacy:** anyone who has the web address can open the *app*, but they
> can't see *your data*. That stays inside your own browser.

---

## Your data (please read)

- Data is saved **in the browser you use, on that device only**. Your phone and laptop
  each keep their own separate copy; they don't sync.
- Clearing your browser's data/history for the site **deletes it**.
- **Automatic backup (laptop, Edge or Chrome):** Focus tab → Your data → **Turn on automatic
  backup**, then pick a file (e.g. in OneDrive). From then on every change is copied there
  within a couple of seconds. After restarting, the browser may ask you to tap **Allow** once
  in the banner at the top.
- **Manual backup (any device):** **Download backup** saves a `.json` file;
  **Restore from backup** loads one back in. Use this to move your data from one device to another.
- Backup files are ignored by git (`*backup*.json` in `.gitignore`), so they're never
  uploaded with the code.

---

## How to use it (under a minute a day)

| When | Tab | What to do |
|---|---|---|
| Once, at the start | 🎯 **Focus** | Add the areas you're working on, each with a goal and a priority (5 = most important). |
| During the day | 📅 **Day** | Add tasks, and give them times if you want to block out your schedule. Tick them off. |
| Evening, step 1 | ✅ **Check-in** | Tick off what you did, rate each area 1–5, and add a note if you like. |
| Evening, step 2 | 🌙 **Plan** | Move unfinished tasks to tomorrow and make sure your top priorities get time. |
| Whenever | 📈 **Progress** | Charts for the last 7 or 30 days, plus streaks. |
| Whenever | 💡 **Tips** | Suggestions for areas where you're struggling. *+ Plan it* adds one to tomorrow. |

---

## How the code is organised

```
index.html            the page: header, the space screens are drawn in, bottom tabs
css/styles.css        all the styling (colours are variables at the top)
js/storage.js         saving/loading data, backups (the data layout is described at the top)
js/dates.js           date helpers: "today", "tomorrow", nice date formats
js/focus.js           🎯 Focus screen (+ the "Your data" box)
js/planner.js         📅 Day screen, plus the task list and add-task form other screens reuse
js/checkin.js         ✅ Check-in screen
js/plan.js            🌙 Plan tomorrow screen
js/stats.js           maths: completion %, average ratings, streaks (only reads data)
js/progress.js        📈 Progress screen and its charts (drawn as SVG, no library)
js/suggestions.js     the rules that spot problems + "suggestion providers"
js/tips.js            💡 Tips screen and the rule editor
js/autobackup.js      automatic backup to a file you choose
js/app.js             picks which screen to show, the shared pop-up, starts everything
sw.js                 lets the app open offline once installed
manifest.webmanifest  the app's name/icon for "Add to Home Screen"
icons/                app icons
```

Each screen works the same way: a `render...Page(container)` function builds the
HTML for that screen, then attaches what happens when you tap things. After any
change it calls `saveData()` and `render()` to redraw.

The scripts are loaded in order at the bottom of `index.html`, and `app.js` must stay last.

---

## Suggestions: changing the rules, and adding AI later

**Changing rules (no code):** Tips tab → *Customise the rules*. For each rule you can
turn it on or off, change its threshold, and rewrite its tips (`{area}` and `{goal}`
get filled in).

**Adding a new rule (code):** add an entry to `SUGGESTION_RULES` in `js/suggestions.js`.
Copy an existing one; its `check()` gets the area's numbers and returns a sentence
describing the problem, or `null` if there isn't one.

**Adding AI suggestions:** see the comment at the bottom of `js/suggestions.js`.
You write one `async` function that sends an area's report (its numbers, the
problems found and your recent check-in notes) to an AI service and returns a list of
tips, then add it to `suggestionProviders`. The Tips screen shows its tips
alongside the rule-based ones automatically.

> Important: an AI service needs a secret API key. **Never put it in these files**,
> because anyone could read it. Put it in a tiny server or "serverless function"
> (Netlify Functions, Cloudflare Workers, etc.) that the app calls instead.

---

## Undoing mistakes with git

Each stage of the build was saved as a "commit" (a snapshot). Useful commands, run
in a terminal in this folder:

```
git status                  what's changed since the last snapshot
git diff                    the exact lines that changed
git restore .               throw away ALL changes since the last snapshot (careful!)
git restore js/plan.js      throw away changes to one file
git add -A
git commit -m "message"     save a new snapshot
git log --oneline           list the snapshots
```

Snapshots are signed with the name "Life Tracker" and the email `you@example.com`.
To use your own name instead:
`git config user.name "Your Name"` and `git config user.email "you@example.com"`.
