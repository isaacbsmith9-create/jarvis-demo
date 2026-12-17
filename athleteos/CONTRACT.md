# Athlete suite data contract

All apps in the bundle (Athlete OS, Gameplan / Life OS, MacroLens, and the Basketball Training Center when it joins) are
pages of **one artifact**, so they share one database: this device's `localStorage` (keys prefixed `ml:`) and the Claude
account collection `data/users/<user id>`.

## Rules

1. **Each app writes only its own records.** It reads other apps' records read-only.
2. **To change another app's data, link to that app** (like "Edit in Gameplan ›"). Never edit it in place.
3. **Save before leaving.** The suite switcher calls the page's save (`flush`) before navigating.
4. **Hypothetical data never goes into real records.** (Lab simulations live in `aos-sim` only.)

## Who owns what

| App | Owns (writes) | Reads |
| --- | --- | --- |
| Athlete OS | `aos`, `aos-*` (tests, shots, games, body, coach, plan, goals, mind, intel, sim, signals) and **workouts** in `day-*` | Gameplan blocks, MacroLens meals, signals |
| MacroLens | `core`, meals / water / feel in `day-*` (and game-day workouts it logs) | workouts in `day-*` |
| Student Lens | `sl-data` { updatedAt, state } (its whole backup minus uploaded file bodies). Publishes `life-school` (read-only for everyone else) { sl:true, gpa {unweighted,weighted}, classes [{id,name,teacher,period,level,core,color,active,slPct,letter}], items [{id,title,cls,type: hw/quiz/test/exam/project/essay/other,due,time,mins,done}], grades [{id,cls,cat: test/quiz/hw,title,score,max,date}], snaps {date: gpa} } | calendar, signals |
| Gameplan / Life OS | `gp-*` (`gp-core`, `gp-d-YYYY-MM-DD`, `gp-sig`); later `life-*` | `aos-plan` calendar events, signals |
| Recovery Lens (`recovery.html`) | `rl`, `rl-*` (sleep, check-ins, body map, protocols, readiness, baselines, AI, games, injuries); also `feel.sleepH/energy/sore/fatigue` and sessions (`source: 'recovery-lens'`) in `day-*` | meals, water, targets, workouts, calendar |
| Basketball Training Center | `btc-app` (its whole state: drills, workouts, plan, sessions, journal…), `btc-sync` (which sessions were exported), `btc-sig`, and **finished sessions as workouts** in `day-*` | `aos-signals` (load ratio, readiness), `aos-plan` (games, practices), `aos`, `core` |

## Workout format (how a finished session counts in load, analytics and the Lab)

Append one entry to `day-YYYY-MM-DD` → `exercise[]` (create the day doc if missing with
`{ breakfast: [], lunch: [], dinner: [], snacks: [], water: 0 }`):

```json
{
  "id": "btc-<unique>",
  "type": "shooting | handles | finishing | skill | lift | conditioning | practice | game | recovery",
  "name": "Elite guard shooting block",
  "mins": 60,
  "int": "light | moderate | hard",
  "rpe": 7,
  "time": "16:30",
  "kcal": 0,
  "addedAt": 1700000000000,
  "source": "training-center",
  "btc": { "workoutId": "...", "drills": [{ "id": "...", "name": "...", "made": 42, "att": 60 }] }
}
```

- `type` decides the load category. `rpe` (1–10) is preferred; without it `int` maps to 3 / 5 / 7.
- Session load = `mins × rpe`.
- Use a stable `id` and replace your own entry on re-save, so a session is never counted twice.

## Signals (one small weekly summary per app, read by the others)

| Doc | Written by | Fields |
| --- | --- | --- |
| `aos-signals` | Athlete OS | `week` (Monday), `acuteLoad`, `chronicLoad`, `acwr`, `readiness`, `trainDays`, `trainMins`, `plannedByDay`, `nextGame` |
| `gp-sig` | Gameplan | `week`, `busyMinsByDay`, `schoolMinsByDay`, `openTasks`, `top3Today`, `bed`, `wake` |
| `btc-sig` | Training Center | `week`, `sessionsDone`, `minsByArea7d`, `nextPlanned` |

Signals are rewritten only when something changed.

## App switcher

Every page mounts the same switcher in place of its brand:
`Suite.mount(el, '<app id>', () => save())`. App ids: `aos`, `gp`, `school`, `btc`, `ml`. App id `school` is Student Lens (`student.html` with `app.css`, `js/`, `vendor/` beside it; source `vendor/student-lens`, bridge `src/suite/sl-bridge.js`). `school.html` forwards to `student.html`. Its data stays in IndexedDB `student-lens` on the device and syncs through `sl-data`; when `life-school.sl` is set, the Athlete OS School tab is read-only and uses `slPct` and `gpa`.
Theme: one setting for all pages, stored under `macrolens-theme`.

## How the Training Center is bundled

The real Training Center (artifact E5RvEW7dwnn5kDwoRuYmQw) is vendored unchanged in `vendor/training-center`
(index.html, styles.css, pro.css, js/*.js) and built to `btc.html` plus `tc/` (its files sit under `tc/` because
Student Lens owns `js/app.js` and friends at the bundle root). The build only renames its storage: account doc
`tc-app` (`{ state, savedAt }`), backups `tc-backup-*` with daily backups in 14 rotating slots (`tcSlot()`), device key
`tc:local-v3`; both brand blocks become the switcher. `src/suite/tc-bridge.js` wraps `commitSession` (last) and exports
each finished session once to `day-*.exercise` (id `btc-<session id>`, source `training-center`, type from the main
area, intensity from the session RPE, `btc: { attempts, makes, pct, area, completionPct }`), records exports in `tc-sync`,
and writes `btc-sig`. Film videos stay in the device's IndexedDB `btc-film`. `js/log.js` (log a workout done outside the app) is included; logged rows without makes count as `btc.shots` volume. To pick up a new version, replace
`vendor/training-center` and rebuild; the build stops if a storage anchor changed or an un-renamed backup doc is left.
The old `btc-app`/`btc-sync` docs from the earlier Training Center are left in place, unused.

## Event stream (ecosystem phase 1)

`src/events.js` turns every app's own records into one stream of events, so no app has to change to appear in it.
Each event: `{ id, app: aos|gp|school|btc|ml, type: '<kind>.<verb>', date: 'YYYY-MM-DD', time: 'HH:MM' | null, title, detail }`.
Ids are stable (built from the record's own id or date), so re-reading never duplicates an event.

| App | Events read from its records |
| --- | --- |
| MacroLens | `meal.logged` (per meal), `water.logged`, `weight.logged` |
| Training Center | `workout.finished` (exported sessions, `source: 'training-center'`) |
| Athlete OS | `workout.finished`, `recovery.checkin`, `mind.checkin`, `test.result`, `record.set`, `shooting.session`, `game.played`, `goal.milestone` |
| Gameplan | `block.done`, `night.done` |
| School | `grade.posted`; upcoming `due.<type>` items for "Coming up" |

For something an app's records can't show, the app appends to **its own** `ev-<app>` doc
(`{ events: [{ id, type, date, time, title, detail }] }`, newest 300 kept). In Athlete OS: `Ecosystem.emit(type, title, detail)`.
Read the stream with `Ecosystem.events(from, to)` and `Ecosystem.upcoming(days)`. Shown in Intel › Timeline and the
Home card "Across your apps". Later phases (inbox, automations, assistant) build on this stream.

## Hub (index.html, the artifact's front page; Athlete OS is athlete.html)

The ecosystem app: the Athlete OS bundle in `APP_MODE = 'hub'`, switcher id `hub`. It owns no data. It reads every
app's records and the event stream to show one launcher (a live number per app), one agenda (calendar + Gameplan),
"Needs attention" from every app, cross-app graphs (life balance, app pulse, activity, training, nutrition, sleep,
mind, planning, school) and the Timeline. Code: `src/ecohub.js`.

## Recovery Lens (recovery.html)

`vendor/recovery.html` is its published page. The build only changes its app list (adds Hub, Athlete OS → `athlete.html`).
It detects the bundle itself (`macrolens.html` exists) and then reads the shared records. Hub shows its stored readiness
(`rl-ready`), pain flags (`rl-body`) and protocols (`rl-proto`), and the event stream attributes its records to app `rl`.

## Day-record safety (src/suite/daymerge.js)
Every page loads a merge layer under its database before its own scripts. Saving a `day-YYYY-MM-DD` doc reads the account
copy first and merges three ways against what that page last loaded: fields and id'd list items the page changed win;
everything it did not touch keeps the account's value (including items other apps or devices added). Apps keep saving
whole docs as before. Lists inside day docs should give each item an `id` so they merge item by item.

## Readiness owner (src/unify.js)
Recovery Lens owns readiness. When `rl-ready.days[date].score` exists it is both `readiness(date).score` and
`recoveryScore(date).score` everywhere in the bundle; Athlete OS adjustments (load spike, fatigue, injury) become notes.
Days without it use Athlete OS's own calculation.

## Quick capture (src/capture.js)
Hub › Today box. Student Lens items go to doc `sl-inbox` { items [{id, kind: assignment|exam, classId, title, type, date,
time, at, done}] } and to `life-school.items` (pending:true) right away; Student Lens adds them when it opens and sets
`done`. Training goes to `aos-plan` events, tasks to `gp-core.tasks`, food opens MacroLens with the text copied.

## Hub 2.0 Phase A (src/phasea.js)
- **One summary format:** `Ecosystem.signals()` returns, for every app, `{ app, name, color, href, updated, stale,
  metrics: [{k, label, v, unit}], flags: [text] }`, built from what each app already publishes. New code reads apps
  through it, not their raw docs.
- **One check-in:** Recovery Lens owns the morning check-in. Athlete OS's check-in buttons open `recovery.html#morning`,
  which goes straight to it.
- **One goals list:** `aos-goals` is the shared list. Extra auto sources: `school:gpa`, `school:wgpa`,
  `school:cls:<class id>`, `rl:ready7`, `nut:pdays7`. Hub › Goals shows it. GPA and class-grade goals are mirrored into
  Student Lens's goals as `hub-<goal id>` (read-only copies; edit them in the Hub or Athlete OS).

## Hub 2.0 Phase B: intelligence engine (src/engine.js)
`Ecosystem.insights()` returns one list from every app and saves it to doc `hub-insights` { v, date, at, items }.
Item: `{ id, kind: alert|trend|pattern|win|unlock, lvl: act|watch|good|info, apps, title, evidence: [text],
confidence: high|medium|low, action, href }`. Sources: Hub alerts and conflicts, Student Lens grades and GPA trend,
14-day vs previous 14-day trends (sleep, readiness, protein, shooting %, training, plan kept; needs 4+ days in each),
cross-app patterns (60 days, 10+ paired days, |r| ≥ 0.4), goals (reached, behind), and wins (check-in streak, protein
days). When data is short it returns an `unlock` item saying what's missing. Shown in Hub › Insights.

## Hub 2.0 Phase C (src/phasec.js)
- **Action Center** (Hub › Today, top): `Ecosystem.actions()` ranks candidates from Student Lens deadlines and tests
  (no-late classes first), engine insights and Gameplan's Top 3; the top 3 not yet done/skipped are shown. Doc
  `hub-actions` { v, days: { date: { shown: [ids], s: { id: { s: done|skip, at, title } } } } }, kept 60 days.
- **Morning text**: doc `hub-brief` { v, at, days: { today, tomorrow: { date, readiness, lines, text } } }, rebuilt on
  every page load of the bundle. A scheduled Claude task reads it at 8:15 AM ET and sends `text` (updating the readiness
  line from `rl-ready` when a newer score exists).
- Athlete OS's Command Center and "Start your day" are replaced by a "Today" card linking to the Hub.

## Hub 2.0 Phase D: Insights tab (src/phased.js)
Hub › Insights adds, under the engine's list: Week in review (Mon–Sun vs the week before: better, slipped, best and
toughest day), Compare (last 7 / 30 / 365 days vs the same length before, 12 metrics across apps), Habits (28-day grid
for check-in, 8+ h sleep, trained, logged food, hit protein, kept the plan, with % and streak) and Long-term (vertical,
GPA, weekly shooting %, weekly readiness and sleep). On Sundays the morning text gets a "📈 Week:" line.
`Ecosystem.compare(n)`, `.habits()`, `.weekReview(date)`.

## Ask AI and Records (Hub 2.0 phases E + F)

`src/phasee.js` adds two Hub tabs. **Ask AI** sends one question plus `hubContext()` (Coach snapshot, app summaries,
morning brief, readiness, 7-day schedule, Student Lens classes and work due in 14 days, Gameplan tasks, `btc-sig`,
goals, top insights) through the `sample` capability; the last 30 Q&As are kept in doc `hub-ask` `{ v, items: [{ q, a, at }] }`.
The per-app coaches are unchanged. **Records** computes personal records and achievements from day docs (Training
Center makes/attempts, training streaks and weekly minutes, Recovery Lens readiness and sleep, MacroLens protein streak,
Student Lens GPA), searches events (365 days), classes, assignments, Gameplan tasks, goals and Ask history, and
exports a text summary or a JSON backup of every doc (except `tc-backup-*`) through the downloads capability.

## Sync status

`src/syncstat.js` adds a card under the Morning briefing on Hub Today: per app, the last day it sent data (from
`appSignals()` plus day-doc activity), warning after 3 quiet days. The old standalone Training Center and Student Lens
artifacts show a banner pointing here, since separate artifacts can't share this database.

## Quick add, voice and plan my day (Round 1)

`src/round1.js` extends the Hub Today capture box (capture.js). New destinations: **food** (written straight into
`day-*.<meal>` in MacroLens's entry shape, `source: 'hub'`; macros typed or filled in by Claude), **done** (a finished
workout via `addWorkout`, `source: 'hub'`; shooting adds `btc: { attempts, makes, shots, pct }`, which `btcOn` counts),
and **plan** (a whole day in words becomes `gp-d-<date>.blocks`, `src: 'Hub'`, skipping same title + start). Several
items separated by new lines or ";" preview one at a time. Voice uses the `dictation` capability, else browser speech.

## Day templates and daily score (Round 2)

`src/round2.js`. **Templates**: four built-ins (School + practice, Game day, Off day, Weekend) plus your own in doc
`hub-templates` `{ v, list: [{ id, name, icon, train, blocks: [{ title, start (minutes), mins, type }] }] }`; a saved
copy of a built-in replaces it (same id) until reset. Loading one fills the Round 1 plan preview (today, or tomorrow
after 8 PM). **Daily score** 0–100: trained 25 (or a rest day when readiness < 45), protein 25 (share of target),
schoolwork due today 20, check-in 15, sleep 15 (8 h+ full). Streak = days at 70+. Today's score is saved in
`hub-score` `{ v, days: { date: { score, parts, at } } }` (90 days kept) for the recaps.

## Right now, night shutdown, evening recap (Round 3)

`src/round3.js`. **Right now** card (under the quick-add box): rule-based next action from the clock, today's
`tdItems`, due work, tests tomorrow, protein gap, check-in, workout and bedtime; "Ask Claude" sends it to Ask AI.
**Night shutdown** (from 8:30 PM, or on tap) uses Gameplan's own data: bedtime `gp-core.routine.bed`, Top 3 =
`gp-core.tasks[].top === <tomorrow>`, routine checks in `gp-d-<night>.night.done` (+ `completedAt`). `briefFor` adds
"⭐ Top 3: …" so it reaches the morning text. **Recap**: doc `hub-recap` `{ date, at, lines, text }` is rewritten each
time Hub Today renders; the "Hub evening recap" scheduled task sends it (or builds it from raw docs if it's stale).

## Customize Hub Today (Round 4)

`src/round4.js` runs last on Hub Today. Each top-level card gets a key (known classes, "apps", or `h:<heading slug>`);
doc `hub-layout` `{ v, order: [key], hidden: [key] }` sets the order and hides cards. Cards not in `order` keep their
default position. "⚙︎ Customize" in the page header opens the list (move up/down, show/hide, reset).

## Sunday Weekly Plan

`src/weekplan.js` adds the "Plan week" Hub tab and, Saturday to Monday noon, a "Plan the week" card on Hub Today until
that week is approved. `wpBuild(monday)` reads tdItems (calendar + Gameplan) for games/practices, `scDue` for tests and
work, and the 7-day `rl-ready` average. Rules: game days and the day before are light, the day after a game is light
(rest on a weekend), practice days are moderate (practice is the session), otherwise hard under a cap of 2, never
back to back (none if readiness < 55), and at least one rest day. Study: 30 min two days before a test, 45 min review
the day before, and a work block the day before an assignment. Days you change are locked and the rest rebalance.
Approve writes each day's template (round2) into `gp-d-<date>` (`src: 'Weekly plan'`), skipping blocks the schedule
already has and titles already on that day, and saves doc `hub-week` `{ v, week, days, readiness, built, approvedAt }`.
`briefFor` adds "📅 Plan: <level> · <focus>" to the morning brief.

### Weekly plan, Round A
Each day has taps: Practice / Game / Sit / Off / ? (locks that day; the rest rebalance). `sit` = sitting with varsity
(also auto-detected from event titles with "sitting" or "varsity only"): never hard, adds an evening note. `unsure`
= flexible plan (light next to a game). Holidays (Thanksgiving, Dec 24/25/31, Jan 1, Jul 4) with no team event default
to rest. Approving saves the week's day kinds in doc `hub-week-hist` `{ v, weeks: { monday: { dow: kind } } }` (last 12);
an empty weekday takes the kind seen 2+ times in the last 6 weeks, tagged "your usual".

## Day-of changes and soreness adjust (Round B)

`src/roundb.js`. Right now card gets "Today changed?": Practice canceled / Practice added / Game added / Day off, with
Undo. Doc `hub-today` `{ v, date, change, at, undo }`. Canceled: today's practice events get `skip: [today]` (aos-plan
and gp-core.repeats), one-day Gameplan practice blocks are removed, and "Workout (practice canceled)" is added at that
time; Undo reverses exactly those. Added: an aos-plan event (`notes: 'Added in the Hub'`). Day off: a rest day.
Soreness reads Recovery Lens `rl-body.records` (0–10 soreness/tightness, today + yesterday, latest per area) and the
check-in: pain/injury → rest; legs 7+ → light upper body; legs 5+ → no lower lift/sprints/conditioning; upper 5+ on a
lift day → shooting; check-in sore 4–5 → no hard day; practice/game days keep the session with a note.
`wpDay(date)` combines the approved plan, today's change and soreness; Right now, the brief and the score use it
(a rest day, planned or chosen, earns the 25 "Trained" points).

## Habit Builder

`src/habits.js`: Habits tab + "Habits" card on Hub Today (after the score). Doc `hub-habits` `{ v, list: [{ id, name,
icon, auto }], log: { date: { id: true } } }`; `log` holds manual checks only (120 days kept). Auto habits read existing
data: makes100/shots200 (`exercise[].btc`), train (any workout, or a planned rest day), protein, water, sleep8,
checkin, night (Gameplan night routine done), homework (all due that day done), score70. The evening recap adds
"✅ Habits x/y · left: …".

## Auto-logged practices, shortcut bar, voice-only (Round C)

`src/roundc.js`. When a calendar (aos-plan) practice/lift/game with a start time has ended, it's added to
`day-*.exercise` (`source: 'auto-calendar'`, `autoFrom: '<event id>|<date>'`; practice/lift moderate, game hard); a lift
inside a practice merges into it; 3-day look-back. Not added when the event is skipped that day, the day already has
that type logged another way, or it was declined ("Didn't go" → doc `hub-autolog` `{ declined: [key] }`). The Right now
card shows each auto-logged workout with an effort picker. Shortcut bar (class `hsc-bar`; `.sc-bar` is taken):
4 buttons from doc `hub-shortcuts` `{ list }` (default food, shots, voice, check-in). Voice-only: "Tell me your day"
dictates into quick add and splits it into items (Claude JSON split, else by sentence / then / also / plus).

## Morning routine + defense habit (Round D)

`src/roundd.js`. Morning card (before noon until done, or via the "Morning" shortcut): 1) check-in → `rl-check.days[d]`
`{ energy, sore, mood, at, source: 'hub' }`, `rl-sleep.nights[d].asleepH`, `day-*.feel { sleepH, energy, sore }`;
2) today (wpDay, tdItems, due); 3) Top 3 for today (`gp-core.tasks[].top = today`). Defense: a habit with `def: true`
("Defense with Owen") in `hub-habits`; done when a workout named /defen|owen/ is logged or tapped. Right now suggests it
13:00–21:00 except game days, rest days and pain, with a 6-drill list. Quick add "defense with Owen 40 min" logs it.
The brief adds "🛡️ Defense with Owen: ~35 min" on non-game, non-rest days.

## Forecast, trends, why, best-day recipe (Round E)

`src/rounde.js`, read-only. **Forecast** (night shutdown): tomorrow's readiness for bedtimes at, +30 and +60 min past
`gp-core.routine.bed` = 14-day readiness average + (sleep hours − 8) × slope (your own sleep→readiness regression with
8+ pairs, else 5/hour) − today's load (hard −4, game −6); wake = routine wake or 45 min before tomorrow's first event.
**Trends** (Hub Today top 3, all in Insights): protein under target ≥ half of logged days, <7 h sleep ≥3 of 7 nights,
short sleep before games (30 days), training ±40%/−50% vs the prior 3-week average, check-ins ≤3/7, score ±8 vs last
week, shooting % 3 weeks in one direction, defense days. **Why** (Hub Today: yesterday before noon, today after 7 PM):
for scores ≥80 / ≤55, the top 3 factors vs your 14-day average. **Recipe** (Insights): averages of 80+ days vs the rest
(unlocks at 3 such days).

### Time-of-day layout
`hub-layout` gains `auto` (default true) and `orders: { morning, afternoon, evening }`. Periods: morning 4:00–11:59,
afternoon 12:00–19:59, evening 20:00–3:59. With auto on, the order is your saved `orders[period]` or the built-in
`R4_TIME[period]`; moving a card saves it for the current period only. With auto off, the single `order` is used.
Hidden cards are hidden all day. Reset clears everything back to auto.

### Weekly plan: no-school days
`wpBlocks` treats a day as no-school when it's a weekend, a holiday, has a team practice/scrimmage starting before
1 PM (break week), or sits between two such days. No-school practice/off/sit/unsure days use the Weekend template;
School blocks are dropped; a template Practice block is skipped whenever the team schedule has a practice or game.

### Command Center (src/cmdcenter.js)
Hub → Command tab. **Brain dump**: type or talk everything at once; Claude (or a rule-based fallback) sorts it into
events (→ `aos-plan`, notes "From brain dump"), time blocks (→ `gp-d-<date>`, src "Brain dump"), class work
(→ `sl-inbox` + pending `life-school` item) and tasks (→ `gp-core.tasks` with `est`). Preview groups by day, flags
items already on the calendar/task list (unchecked) and overlaps with existing events. **Deadline radar**: `life-school`
items + dated `gp-core` tasks bucketed overdue / today / next 48h / this week / later. Done marks a Gameplan task done;
Student Lens items are hidden only (doc `hub-radar {done, dismissed}`). "📡 Due soon" card on Hub Today (layout key
`radar`); overdue line in the morning brief; shortcuts "Brain dump" and "Deadlines".

### Command Center round 2 (src/cmdplan.js)
"🗓 Plan my work" proposes Gameplan blocks for unscheduled radar items (overdue → this week): open gaps around
`tdItems` with a 10-min buffer, weekdays from 3:30 PM, weekends/holidays from 9 AM, until 30 min before `gp-core.routine.bed`,
≤60-min chunks (split across days), ≤2 h/day, never past the due date. Saved as `gp-d-<date>` blocks
`{type:'focus', src:'Work plan', for:'<radar key>'}`; an item is "scheduled" when a not-done block matches its key or title.
Radar rows show "🗓 <time>" or "Not planned". Doc `hub-nudge {date, at, text, items}` (overdue / due today / due tomorrow
with planned times) is written alongside `hub-brief` and read by the afternoon "Hub due-tomorrow nudge" scheduled task.

### Command Center round 3 (src/cmdfocus.js)
Focus Mode: full-screen clock-based timer (survives reload), pause/resume/+5, "Finished it?" at the end; Done marks the radar
item done. Doc `hub-focus {running, log:[{date,key,title,cls,mins,at}]}` (last 400); class = Student Lens class or guessed from
the title. Command tab: "⏱ I have… 15/30/45/60 min" → 3 most urgent radar items that fit (chunks of bigger jobs; falls back
to undone habits, then shooting), each ▶ Start; ▶ on every radar row; "📚 Study time" minutes per class over 7 days.
Shortcut `focus` ("I have time").

### Hub app bar + direct links (src/apptabs.js)
App bar (every app with a live number) on top of every Hub screen. `index.html#gameplan|school|recovery|macros|training|athlete`
redirects to that app before anything runs; `#command|today|week|habits|apps` open that Hub tab. Hub → Apps tab: copyable
link per app + home-screen steps + last used. "💤 Falling through the cracks" card on Today (layout key `quiet`): apps with no
activity for 3+ days (event stream, or `localStorage['suite-opened']` written by Suite.mount); ✕ snoozes 3 days (`hub-apps-quiet`).

### Season Tracker (src/season.js)
Hub → Season tab (`#season`). Schedule = calendar events of type game, "sitting/varsity only" titles and "Scout …" events
(opponent parsed after vs / at / @ / scout). Box scores in `aos-games` (shared with Athlete OS Hoops) plus `level`
jv|var|scrim, `us`/`them`, `potAst`, `review {worked, fix, effort, at}`. Scouting notes: doc `hub-scout {teams:{key:{name,
players, sets, notes, at}}}` (key = first word of opponent). Hub Today card `sn-today` (layout key `game`): game today/tomorrow
with scouting + last review's fix; after a game, log prompt (prefilled) → 3-question review. Brief line "🏀 vs X time · focus".

### Hub Calendar (src/hubcal.js)
Hub → Calendar (`#calendar`): month / week (Mon–Sun, all 7 days on a phone) / day. Shows aos-plan events (with repeats),
Gameplan blocks (one-day + gp-core.repeats, sleep hidden) and deadlines (ccRadar, all-day 📌). Tap empty time → add
(event types → aos-plan with optional weekly repeat days; "Homework / focus block" → gp-d-<date>.blocks src 'Calendar');
tap an item → edit / delete / (repeating) skip this day or delete all. Press-and-hold (touch) or drag (mouse) moves a
one-off event or block, 15-min snap, across days. `openSheet` now drops listeners a form added to the shared dialog
before mounting the next form (fixes double-firing after reopening a sheet).

### Recovery in the Hub (src/recovery2.js)
Morning check-in: soreness ≥ 3 shows area chips → rl-body.records (kind soreness, L+R, source 'hub'). "💚 Recovery" card on
Hub Today (layout key `recovery`, after the morning card): hpReady readiness + training call (sore ≥4 or knees ≥3 → easy),
sleep vs rl.settings.sleepGoal (default 9) + 7-night avg, sore areas with a 5-min fix, lights-out = tomorrow's wake
(gp-core.routine.wake → rl.settings.wakeTarget → 07:00) − sleep goal, check-in streak. After noon with no check-in: a
"20-second check-in" button that opens the morning check-in. Brief line "💤 Lights out …".

### Busy-day mode (src/busyday.js, loads after round4)
Busy = game / varsity sit on the calendar, or ≥ 4.5 h of non-school, non-sleep items; override per day in `hub-busy.days`
('on'|'off'), check-offs in `hub-busy.done[date]`. Busy days: "🔥 Busy day" card at the top of Hub Today with must-dos
(check-in, up to 3 overdue/due-today + "more", Top 3, game prep: meal 3 h and snack 75 min before tip (JV ≈ 90 min before
varsity), bag, scouting, log + review, lights out), hides nice-to-have cards until "Show everything", and "Push N
non-urgent things to tomorrow" (not-done focus blocks not due by tomorrow + non-urgent Top 3). Brief line; shortcut `busy`.

### Water strip · block check-offs · voice end of day (src/eod.js, after round4, before busyday)
💧 strip on Hub Today: day-<date>.water vs target (targets().water → core.targets.waterOz → 97), +8/+16/+32/−8, pace from
gp-core.routine wake→bed. ✅ "Did you do these?": today's passed Gameplan blocks (not school/meal/sleep) → ✓ block.done /
rdone[id] for repeats, ✗ gp-d.skipped[id]. 🎙 End of day (7 PM–4 AM or shortcut `eod`): talk/type → Claude JSON (fallback:
quick-add parser) → food (macros) into day meals, water, training via addWorkout (shooting with btc makes), done items
(today's blocks / open tasks / manual habits), tomorrow's Top 3 (gp-core tasks top = tomorrow). One checklist, Save all.

### Workflows round 1 (src/workflows.js)
Sunday reset (Sundays from noon until goals are set or "Later"; shortcut `reset`): last week's numbers → Brain dump →
Plan my work → 3 goals in `hub-weekgoals {weeks:{<monday>:[{t,done}]}, later:[monday]}`; "🎯 This week" card all week.
`hub-weekreview {week, at, text}` (week = Monday of the week ending Sunday) feeds the Sunday 7 PM "Hub week in review" push.
After-practice: today's auto-logged practice → focus chips + effort 1–10 → workout.focus/rpe/int (all of today's auto
practices marked reviewed). School-night check (Sun–Thu from 8 PM, not before holidays): due tomorrow/late with ▶ / Done,
bag / clothes / chargers (doc `hub-night {days:{date:{key:true}}}`), lights out.

### Messages inside the Hub (src/inbox.js, loads last)
"📬 For you" at the very top of Hub Today: "👉 Do now" (top r3Now pick) + the push messages once their time has come, built
live: morning brief (4 AM), due-soon nudge (3:37 PM, only when something is due), evening recap (8:44 PM), Sunday week in
review (6:52 PM). Newest unread open; "Got it" → doc `hub-inbox {read:{date:[id]}}` (today only kept).

### Saved foods in the Hub (src/savedfood.js)
MacroLens saved meals (core.meals, totals of items × servings) and custom foods (core.custom) match by name in Hub quick
add / voice (capGuess wrapper): 2+ name words (4+ letters, minus generic words) or one 6+ letter word; "2 …s"/"double" = 2
servings. End of day's Claude prompt lists them with exact macros.

### Workflows round 2 (src/workflows2.js, after inbox.js)
🎯 Makes this week card (Hub Today, after water): makes Mon–Sun from day-*.exercise btc vs `hub-shots.goal` (default 1,000),
pace per remaining day, shots + makes form → shooting workout. 🛡️ Defense with Owen (Season tab + shortcut `defense`):
minutes, stops / possessions, slide time → workout "Defense with Owen" (type skill, def {stops, poss, slide}); stop % and best
slide. 🔥 "Don't break it" in 📬 For you from 7 PM: check-in, habit and shooting streaks of 2+ days not done today.
🎬 Film check (Season tab): last 2 reviews' fix items, "Watched my film" in `hub-film.weeks[monday]`; Sunday-noon message.

### At a glance + practice sync (src/glance.js)
Hub writes day-<date>.practice {start, mins, type practice|game, int, title, from:'calendar'} for today + 6 days from the
first timed practice/game/scrimmage on the calendar (MacroLens plans meals from it); hand-set practices (no from) are kept,
stale calendar ones removed. "👀 At a glance" under 📬 For you: Gameplan (now/next, done count, Top 3, due), Calendar (next 3
today/tomorrow), MacroLens (cal/protein/carbs/fat/water vs targets + eat-next: meal 3 h before, snack 75 min before,
protein meal within 1 h after, otherwise core.sched meal times / protein snack / before-bed protein).

### Tell the Hub (src/tellhub.js)
One box under 📬 For you (+ shortcut `tell`): talk/type anything → Claude JSON (food, water, training, check-in, done,
new events with optional weekly repeat, changes to existing events by id — repeating events change/cancel just that
day via skip + one-off copy — tasks/deadlines, tomorrow's Top 3) → one checklist → Save all. Saves through eodSave
(food/water/training/done/tomorrow) and ccSave (events/tasks/blocks); check-in → rl-check / rl-sleep / day.feel.
No Claude: eodParse + ccParse rule-based fallbacks.

### MacroLens reliability + Simple view (src/simple.js; MacroLens bridge in build.mjs)
MacroLens bridge: persist() keys tracked; on a failed save (setSync 'error') day docs are copied to localStorage
"mlpend:<id>" and a "Food not saved · Retry" banner shows; cleared on the next successful sync. Hub (after the account
copy loads) merges mlpend day docs into the account copy (new meal items by id, higher water) and clears them.
Usual foods row under At a glance (core.meals, core.custom, frequent recents; 6) adds to the time-of-day meal, Undo;
💧 +16 oz chip. 🍽 "Eat more tonight" in For you from 7 PM on training days under 80% of calories.
Simple view (doc `hub-view {simple}`, default on; switch in ⚙︎ Customize): Hub Today shows only hub-head, For you,
Tell the Hub, At a glance (+usuals), check-offs, shortcuts and time-relevant cards (morning, busy day, game day, end of
day, Sunday reset, practice review, school-night); "Show everything (N more)" / "Always show everything".

### Hub 2.0 (src/hub2.js + "Hub 2.0 look" in look.css)
New look: dark athletic theme (orange → pink accent, Barlow Condensed display type, glass cards) for the whole Hub.
Hero on Hub Today: greeting, readiness ring (tap → check-in), tiles for calories, protein, water (hydration-plan
checkpoint + "+16") and sleep debt (7 nights vs goal; tonight's earlier lights-out), swipeable rest-of-today timeline,
usual-foods chips. Morning launch v2 (`ml-launch`, replaces the 3-step morning card: sleep, feel → energy+mood,
soreness + areas, Today's 3). Smart swap (`h2-swap`, doc `hub-swap.dismissed`): sore area ≥3 or overall ≥4 + the
earliest lift/plyo/jump/sprint ahead → 20-min mobility for those areas. For you: free-time pick (gap 10–90 min → best
task, ▶ focus) and weekday patterns (2+ of the last 3 same weekdays). Wins (`hub-wins.list`) from Sunday reset, shown
on Season and game day. Day recap sheet (Calendar day "📋 Recap"; Tell the Hub "what did I do …"). School week card on
Command. Focus sessions finished without pausing are `clean`; daily streak + best on Study time.

### The Hub — design system v3 (src/hub3.js + "design system v3" in look.css; audit in REDESIGN.md)
Presentation only; every feature and data doc unchanged. Dark-first tokens on `html.h3` (deep black / midnight,
purple→blue→cyan→teal gradient, Sora + Inter). Navigation: desktop ≥1100 px collapsible sidebar (`.h3-side`, groups
Overview / Plan / Performance / Assist / Apps, collapsed state in localStorage "h3-side"); iPhone bottom bar (`.h3-tab`:
Today, Calendar, Command, Insights, More sheet). The old pill subnav and app bar are hidden. Desktop Today: hero + three
columns (actions · analytics `h3-an` · schedule rail `h3-sched` with deadlines and goals); desktop shows all cards except
ones hidden in Customize / busy day; "Your day" is replaced by the rail. Analytics (real data, empty states otherwise):
goal rings, calories / protein / sleep / daily score lines (14 days), training minutes + makes by week (8), 12-week
consistency heatmap (check-in, training, food, blocks), upcoming exams and games. iPhone: compact "This week" (3 sparkline
tiles + 8-week heatmap). Motion: card entrance, line draw, bar grow, ring fill; off with prefers-reduced-motion.

### The Hub skin for the suite apps (src/suite/hub-skin.css, added by build.mjs)
MacroLens, Gameplan, Training Center, Recovery Lens and Student Lens get one stylesheet (+ Sora/Inter) appended last
(`HUB_SKIN` / `skinned()`): `:root:root:root` maps every app's color/font variables to The Hub palette (dark only),
plus glass cards/panels, gradient primary buttons, glass bottom bars and dialogs. App code is unchanged. Athlete OS
shares the Hub bundle (design system v3 tokens); Hub-only navigation rules are scoped to `.h3.mode-hub`.

### v3.2: Calendar / Week polish + suite brand colors
Calendar: `HC_PX` is 1.1 px/min on desktop (0.8 phone), hour lines follow `--hpx`; gradient event chips with times,
glowing NOW line, gradient today pill and month-cell ring. Week tab: glass day columns, gradient-ring today, taller on
desktop. Training Center: build-time `TC_RECOLOR` maps its orange/gold hexes, rgba glows and Barlow/Figtree fonts in
tc/*.css, tc/js/*.js and btc.html to the Hub palette (vendor files unchanged). Skin: --brand/--hi → indigo/cyan.

## Hub v4 — feel + power tools (`src/hub4.js`, look.css "v4" section)
- New docs: `hub-theme` `{ v, accent }` (electric | ocean | aurora | crimson | gold | mono); `hub-tpl` `{ v, date, kind, at, undo: { blocks[], removed[], skipEv[], skipRep[], busy } }`.
- New Hub tabs: `report` (Monthly report: KPIs, month heatmap, training/makes by week, highlights, wins, vs previous month) and `widget` (one-screen rings, next block, +16 water; nav hidden). Hashes `#report`, `#widget` map to `#hub-report`, `#hub-widget`.
- Today: quick-template card (Game / Sick / Exam / Rest day; undo restores every change); readiness forecast chip in the hero after 2 PM (same model as Night shutdown's `reForecast`, labeled estimate); desktop column 2 and Insights get "This week vs last" (same weekdays).
- Sleep mode 22:00–05:00: `html[data-night]` warm palette; Today shows only the sleep-mode card (lights out = routine bed, forecast, tomorrow's Top 3), Night shutdown and End of day until "Show everything".
- `html[data-tod]` morning/afternoon/evening/night backgrounds; `html.h4-game` gold glow on game days. Hero numbers count up and rings fill when you navigate to Today (reduced-motion respected).
- Tap feedback (pop + `navigator.vibrate`) on check-off controls; confetti once per weekly makes goal, daily protein target, all weekly goals (localStorage `h4cf:*`).
- Command bar: ⌘K / Ctrl-K, sidebar Search, More sheet. Navigation, apps, actions, templates, themes; free text goes to Tell the Hub.

## Hub v5 — spaces + focused Today (`src/hub5.js`, loads after directors.js)
- New Hub tabs (space home pages): `body`, `plan`, `game`, `insights` (hashes `#body` `#plan` `#game` `#insights`). Each = live summary cards from existing data + tiles into its tabs and apps. Child tabs get a "‹ Space" chip; `graphs` is labeled "Charts".
- Navigation: phone bottom bar Today · Body · Plan · Game · More (More sheet: Search, then grouped tabs, then apps); desktop sidebar groups Spaces · Plan · Game · Insights · Assist.
- Today, Simple view on (default): visible = hero, For you, Tell the Hub, check-offs + situational cards (launch, busy day, game day, after practice, end of day, Sunday reset, sleep mode). Desktop also keeps Performance, week comparison, schedule rail. Rest behind "More for today · N" (uses smAll). Simple view off = everything, as before. No data or docs changed.

## Hub v6 — Body v1 (`src/hub6.js`)
- New doc `hub-pulse` `{ v, days: { date: { rhr, at } } }` (kept 180 days). Baseline = median of up to 14 earlier mornings in 30 days (needs 4); +5 bpm = high, +3 = watch.
- Strain 0–21 = 21·(1 − e^(−load/190)); load = logged workouts (mins × EX_INT) + calendar practice ×1.1 / game ×1.4 (as it happens; skipped if a practice/game workout is logged).
- Strain target from readiness (75+: 14–18, 55–74: 10–14, <55: 5–10, none: 10–14).
- `h2Debt` wrapped: bedtime also moves 15 min (strain 14+) or 30 min (17+) earlier; returns `extra`. Sleep need = goal + extra + payback.
- Today hero: Recovery · Strain · Sleep dials replace the readiness ring; "❤️ 30-second morning pulse" chip before noon until taken. Body space: Strain, Morning pulse, Sleep need cards. Command bar: "Morning pulse".

## Hub v7 — Body v2 (`src/hub7.js`)
- New doc `hub-journal` `{ v, days: { date: { late, screens, ontime, water, protein, stretch, caffeine, nap, stress: bool } } }` (date = day the behavior happened; water/protein pre-filled from logs). Impact = next-morning readiness (and pulse, sleep) on yes vs no days, needs 3+ each.
- Body tests use Athlete OS `aos-tests` results (same PRs) and `core.weights`; "Test day is due" after 28 days without a result.
- Soreness map writes `rl-body` soreness records (L+R, source "hub-map"), same as the check-in; flags an area sore 4+ of 14 days.
- Training load = 7-day load ÷ (28-day load ÷ 4) using v6 load; needs 8 training days in 28. >1.5 also posts "Training load spike" in For you.
- Today: "📓 Log yesterday · 9 taps" chip before noon until logged. Insights space shows "What moves your numbers". Command bar: journal, body test, body weight.

## Athlete OS v2 + Recovery Lens bridge
- `src/aos2.js` (Athlete OS mode only): Home = Performance Lab (player card from core.profile, PRs from aos-tests, season line from snStats, makes/training this week, today's strain/recovery), Train today with log buttons (existing actions log-workout, add-test, add-game; shooting → btc.html), 8 doors into deep tools. Old hero hidden; widgets stay. Follows the Hub theme (hub-theme). Floating tab bar.
- `src/suite/rl-bridge.js` (appended to recovery.html, vendor code unchanged): "Today" strip on Recovery Lens Home with Recovery/Strain/Sleep dials, sleep need, morning pulse (writes hub-pulse), training load. Same formulas as hub6/hub7.

## Hub 2.0 Phase 1a (`src/hub8.js`, design system at the end of look.css)
- Design tokens: bg #070914, surface #101426, elevated #151C32, border #252F50, text #F1F3FF, muted #8993B2; accents blue #4F7DFF, indigo #6366F1, violet #8B5CF6, teal #14B8A6, cyan #22D3EE. Card types: major (gradient border: briefing, priorities), metric (hx-m), AI (hx-brief), list (hx-pl, hx-ul), life category (hx-life).
- Navigation: Today · Life · Plan · Insights · More (H3_MOBILE today/life/plan/insights). Life (new tab `life`, `#life`) holds Body, Game, Season. Ask AI renamed Hub Intelligence.
- Today: hx-hero, hx-metrics, hx-brief (briefFor lines + free-time pick + other ibMsgs; ib-card hidden), hx-prio (ccRadar + Top 3 ranked by urgency; check-off = ccMark done), hx-up (phone), situational cards, hx-phys (the h2-hero dials/tiles/usuals moved in), hx-act (collapsible, localStorage "hx-act"). Desktop: hero + metrics on top, columns c1 briefing/priorities/actions, c2 physical/performance, c3 schedule/activity.
- One bedtime: briefing "Lights out" and the Recovery card use h6Need (goal + strain + debt).
- Phase 1b app directory (`src/hub9.js`): new doc `hub-apps` `{ v, pins: [id], hidden: [id], order: [id] }` (ids "tab:<sub>" / "app:<AP_LIST id>"). Sections Pinned, Recent (apLast), Core, Intelligence, Your applications; search; Edit = reorder within a section + hide/show; ⧉ copies the home-screen link.

## Hub 2.0 Phase 2 — Tasks, Projects, Notes (`src/hub10.js`)
- Tasks = gp-core.tasks (one system). Optional new fields: desc, cat (school|basketball|health|project|personal), est, recur (daily|weekdays|weekly), proj, doneAt. Priority = Gameplan's u/i (High u+i, Medium i, Low none). Completing a repeating task (here, Today or Command via ccMark) stamps doneAt and adds the next copy. Student Lens assignments appear read-only; checking one off = hub-radar done (Student Lens owns them). Verified Gameplan loads tasks with the extra fields unchanged.
- Views Today/Upcoming/Overdue/Completed/All + category and priority filters. Tabs `tasks`, `projects`, `notes` under Plan (`#tasks` `#projects` `#notes`).
- `hub-projects` { list: [{ id, name, desc, cat, status active|paused|done, deadline, milestones: [{ id, title, done }], at }] }; progress = (done milestones + done linked tasks) / all.
- `hub-notes` { list: [{ id, title, body, cat note|idea|plan|decision|reference, proj, goal, pin, at, upd }] }; search + type filter.
- Connections: Calendar day view lists what's due; Plan week shows task load by day; Goals shows active projects; Today priority categories use task cat; Recent activity shows finished tasks; ⌘K New task / note / project; app directory Core lists Tasks, Projects, Notes.

## Hub 2.0 Phase 3 — Intelligence (`src/hub11.js`)
- Hub Intelligence (tab `ask`, `#intelligence`): real Claude via askAI/sample. Context = hubContext() + open tasks (unified), overdue, done last 14 days, projects, Body (strain, target, pulse, sleep need, load ratio, habit impact), this/last week (wrStats), this/last month, recent note titles. Claude returns {answer, actions}; actions (task | block | top3) are applied only when tapped (gp-core task with src "Hub Intelligence", gp-d-<date> block type focus, Top 3). History in hub-ask (items gain actions with state).
- Weekly review (tab `review` under Insights, `#review`): wrStats(monday) computed from logs (tasks done by doneAt, missed by due, h4Stats, school items, games, habits %, week goals, strain/readiness/sleep/pulse by day). Rule-based wins/improvements shown until "Write my review" asks Claude (numbers only) → saved in `hub-reviews` { weeks: { monday: { at, summary, wins, improve, priorities } } }. 12 weeks back. Sunday 5 PM For you message.
- Briefing "Suggested next": rule-based from real data (labeled), or Claude's 3 recommendations cached per day in `hub-recs` { date, at, recs: [{ text, why }] }.
- Outside Claude: AI buttons disabled with "Needs Claude"; all computed parts still work.

## Hub 2.0 Phase 4 — Insights center (`src/hub12.js`)
- Insights tab rebuilt: range 4 / 12 weeks (inWeeks → wrStats per Monday + training days and on-time rate). Tabs: Overview (active days, training, week vs last, month vs last, best week, habit impact, consistency heatmap), Productivity (tasks done, on-time rate, study, blocks, week table), Basketball (hours, training days, makes vs goal, shooting %, latest tests), Physical (sleep, readiness, strain, protein, pulse, food-logging days, load card), Academic (items due vs done, study, Student Lens grades), Goals & projects (week goals, habits %, project progress, long-term goals), Connections.
- Connections: Pearson r on daily pairs (60 days) or weekly pairs (12 weeks): sleep→readiness, strain→next readiness, strain→that night's sleep, sleep→shooting % (20+ shots), training vs tasks done, school load vs study. Shown only with n ≥ 10, labeled weak/moderate/strong, with a scatter and a "pattern, not proof" note.
- build.mjs now compiles every inline script of index.html and athlete.html and fails the build on a syntax error (a duplicate top-level name had blanked the app in testing).

## Hub 2.0 Phase 5 — desktop (`src/hub13.js`, ≥1100 px only)
- Side panel `.h13-drawer`: tkForm / pjForm / ntForm render into a right panel (openSheet routed while h13Route); page shifts left; closes on save/delete, ✕ or Esc. Today priorities (Gameplan tasks) open there.
- Tasks: List / Board. Board columns overdue · today · week · later · nodate · done (done = last 7 days). Drag a Gameplan task: today → due today, week → tomorrow, later → +8 days, nodate → clears due (and today's Top 3), done → tkToggle. Overdue isn't a drop target. Student Lens items aren't draggable.
- Projects: List / Board (active · paused · done), drag changes status, click opens it in the list.
- Calendar week view: "Due this week" strip. Insights: inPanel wraps charts in `.chart` so the existing hover tooltip shows values; 3 columns at ≥1600 px.
- Entrance animation plays only when a screen is opened (go/hashchange), not on refresh after taps.

## Hub 3.0 — context, intelligence 2.0, ecosystem, activity, automations, commands, voice (`src/hub14.js`, `src/hub15.js`)
- Audit facts: all apps are pages of one artifact sharing `data/users/<id>`. Shared docs: gp-core (tasks, all apps), life-school (published by Student Lens, read-only for the Hub), day-* (MacroLens food/water, Training Center sessions as exercise.btc, Athlete OS workouts), rl-* (Recovery Lens; Hub writes rl-body soreness and hub-pulse), aos-* (Athlete OS = same bundle). Nothing runs in the background while all apps are closed; cloud scheduled tasks (hub-brief/nudge/recap/weekreview) are the only exception.
- `hiContext()` is the single Claude context: + sources (app, docs, latest data date), typed signals, free time today/tomorrow, legend. `hxFree(date, min)` = free gaps from school end (12:15 weekdays / 9:00) to bedtime−30.
- `hxSignals()` rules (typed fact/metric/pattern/recommendation, each with why lines and source app): load+short sleep, deadline crunch during practices, fuel vs training, food-logging gaps, stalled (7+ days overdue) and postponed tasks (gp task `moves` counter, incremented when a due date moves later via edit/board), game today/tomorrow, recovery before extra workout, exam soon with little study, load spike, pulse, overdue count, weekly review due. Dismiss per day in `hub-sig` { dismissed: { date: [ids] } }. Actions run only from a tap (hxDo: block, task, reschedule, reminder, open).
- Intelligence page: daily report (computed), recommendations, observations, coming up 7 days, cross-app (+ strong Connections), recent changes, then Ask (Claude).
- Ecosystem page (`ecosystem`): account sync state, unsynced MacroLens saves, per app: latest data date, what's available, summary (computed), reads/writes/limits, optional ✦ AI summary.
- Activity (`activity`, bell in the header): `hub-activity` { items: [{ id, at, kind approval|reminder|automation|deadline|report|info, title, body, src, status new|read|saved|dismissed|done, action, key }] } (30 days, saved kept). Approvals execute via auExec only on tap.
- Automations (`automations`): `hub-auto` { rules: [{ id, on, name, desc, tpl, trigger: { type, days?, at? }, cond: { cat?, pri?, noCheckin? }, acts: [{ type, mode, title?, project? }] }], log, snap, fired, hl }. Triggers: task.created/completed, event.added, goal.updated, workout.logged, checkin.recorded (snapshot diffs); deadline.soon, task.overdue (high), game.tomorrow, review.due (Sunday ≥ time), time.daily (time..+4 h) (state, once per key). Actions auto: notify, highlight (briefing), briefing, report; ask: create_task, suggest_block (distinct free slots), raise_priority, reschedule, milestone, ai_review (max 2 suggestions per rule per run). Runs on render (≥50 s apart) and every 60 s while a Hub page is open. Starter rules: Game tomorrow, Upcoming assignment, Weekly review, Missed priority, Morning check-in reminder.
- ⌘K natural language (nlParse): add task (due phrases: today/tomorrow/weekday/next weekday/M/D/Mon D/in N days, trailing or after due/by/on/for) → confirmation card → gp-core task (verified after write); create project / new note → their forms; show/open X → tab; questions → Hub Intelligence (Claude). Recent commands in localStorage "nl-recent".
- Voice: input = dictation capability (🎙 in ⌘K); output = speechSynthesis "Read aloud" on the briefing when the device has it. `Ecosystem.voice = { listen, speak, can }`.

## Hub 3.0 — Today layouts + personal history (`src/hub16.js`)
- `hub-dash` { v, layouts: { default|school|practice|game|weekend|exam: { order: [module], hidden: [], size: { id: full|half }, pinned: [], extra } } }. No doc = the designed Today unchanged. Modules: hero, metrics, brief, prio, up, phys, act, tell, checks + add-ons signals, compare, goals, projects, notes (pinned notes), habits, due, strain. Rendered as `.dz-grid` (phone 1 col; desktop 2 cols, full spans both); greeting first, then pinned, then order. Situational cards go to `.dz-rest`.
- Context (dzContext): game (bdGame) > exam (exam/test ≤ 3 days) > practice (day.practice or practice item) > weekend > school. A context layout is used only if it exists; otherwise default layout; otherwise the designed Today. The ⚙︎ Customize button opens the new editor (theme, layout tabs, show/hide, pin, width, order, add modules, reset; classic Customize still reachable).
- History tab (`history`, Insights): finished tasks (doneAt), projects started (at), decision notes, test PRs (computed in date order), games, 200+ make sessions, Student Lens grades ≥ 90 % (life-school.grades), weekly reviews, wins, plus `hub-history` { items, seen } events recorded going forward (milestone done, project finished, goal reached). Filters: category, 30 d / 90 d / 1 yr / all, search.

## Visual polish pass (`src/hub17.js`, end of look.css)
- One icon language: card-title tiles (.h3-emo), briefing line chips (.h3-li), Life tiles, comparison rows, activity/history icons and space kickers swap known emoji for line SVGs (HV_I) with a tone (HV_TONE); unknown emoji stay.
- Today: header row hidden while the greeting (with its ⚙︎ Customize) is visible; day-progress bar (scheduled items done or past) + readiness pill in the greeting; briefing shows "Suggested next" first, drops lines Priorities already shows (overdue / do-now), folds after 4; actions are one row (Listen · ✦ Ask · Plan work); empty metrics say "Not set"; Top 3 / week goals get progress bars; Upcoming is a light timeline.

## Directors 2.0 (`src/directors2.js`, inserted into `src/directors.js` at `/*@@DX2@@*/` by build.mjs, same scope)
- 12 directors (TPL): strength, basketball, nutrition, recovery, academic, college, personal, financial, research (promoted from extras), mental, technology, business (new). Responsibilities/philosophy/data/collab per spec. Migration (xMigrate on Directors pages): adds missing template directors unless you deleted them (`removedTpl`), upgrades resp/data only where they still equal the old template, adds philosophy if empty, adds collab links. Memory, sessions, plans etc. untouched.
- New fields in `aos-directors`: `objectives` [{ id, dir, title, kind metric|manual, metric, target, base, cur, due, status proposed|active|done|archived, hist: [{ d, v }] }], `proposals` [{ id, dir, title, desc, priority, due, est, objective, why, state new|ok|no|dup }], `removedTpl`, knowledge items gain `kind` (note|research|report|college|opportunity|project|decision), `stage`, `deadline`. Metric objectives (X_MET) read real Hub data (makes, training, shooting %, test PRs, sleep, readiness, pulse, protein, check-ins, focus, tasks, overdue, GPA, habits); progress snapshot per day.
- Data permissions (CATS + school, schedule, projects, apps, finance). dxData adds those sections only when the director has them. sysPrompt adds philosophy, truth labels (CONFIRMED / USER SAID / ASSUMPTION / RECOMMENDATION / UNKNOWN), objectives with current values, active plans, assignments given, knowledge titles, recent council decisions.
- Assignments for you: proposals (from ✦ Ask for assignments, reports, or chat when you ask for a plan/assignment) → Approve creates a gp-core task with `dir`, `obj`, `objBase` (one task system). Duplicate check by title, warning above 10 open, conflicts (3+ due same day, due on busy/game day, overdue). Center: tab `dxassign`.
- Workspace tabs: Overview (identity, philosophy, KPIs, objectives, plans, assignments, report), Conversation, Objectives, Plans, Assignments, Knowledge (typed, searchable), Performance (objectives reached, assignments done/on time, advice taken, before/after per objective), Profile, Deliverables (the original director-run assignments), History.
- Council: 5 preset types (Weekly, Athletic Performance, Academic & Future, Business & Technology, Personal Strategy Review), ✦ Let JARVIS choose; question and selection survive refreshes. Cross-director: Hub signals mapped to owning directors → Convene (2+) or Ask (1).
- HQ = JARVIS command center: ask JARVIS, KPIs, priorities, waiting for you, cross-director + conflicts, assignment deadlines, objective progress, recent councils, department cards with objectives/assignments/plans.

## JARVIS 3.0 — autonomy, briefing, projects, personal intelligence (`src/directors3.js`, inserted into directors.js after directors2.js)

**Scheduling (honest):** no background process exists. Director reviews run when a Hub page opens, every 30 min while one is open (60 s tick, skipped if nothing changed), immediately after a data change (signature of tasks, projects, sleep, pulse, tests, objectives, knowledge), and on "Run reviews now". `jrun.last/sig/trig` and `director.lastReview` are stored. Ready for real scheduling later: `jMonitor(force, dirId, trigger)` is the single entry point.

**Doc `aos-directors` additions:** `recs[]`, `autoLog[]`, `briefs{date:{reviewed, ai}}`, `weeklyRev[{wk, at, text}]`, `strategy{at,text}`, `jrun{}`, `pdraft`; `director.autonomy` 1 Advisory | 2 Proactive (default) | 3 Managed; `objective.pri`.

**Recommendation:** `{ id, dir, key, kind: data|opportunity|ai, title, desc, why, ev[], pri, act{type: task|ask|council|open|dirtab|project|ms}, obj, proj, at, status: new|reviewed|accepted|dismissed|completed, hist[{at,s,by,note}], task }`.
- Dedupe: same key never re-posted while open/accepted or within 30 days; a dismissed title (numbers ignored) isn't re-posted by that director for 60 days. Declined/accepted titles go to every AI prompt as `alreadyDeclined/alreadyAccepted`.
- Accepted recs with a task auto-complete when the task is done. Level 3 also closes its own data recs when the condition clears and ticks project milestones whose linked tasks are all done (logged). Nothing external, ever.
- Rules (real data only): common (stalled objective 14 d, objective due ≤14 d under 70%, overdue director assignments, draft plans >7 d, lead projects at risk / milestone tasks done / milestone overdue) + per director (strength tests, basketball shooting trend + volume, recovery sleep/pulse/ACWR, nutrition protein/logging, academic exams/late/clusters, college deadlines, personal overdue/conflicts, financial setup, mental pre/post game, technology stale apps, business stale ideas). "✦ Deep review" adds AI-labeled recs.

**Hub subs:** `jbrief` (8-section daily briefing + weekly intelligence review), `jdirs` (autonomy), `jprojects`, `jrecs`, `jintel`, `jactivity`; shared `.j-nav` also on directors/dxassign/meetings/decisions. Hash routes: `#jarvis #briefing #recommendations #jprojects #intel`.

**Projects (still `hub-projects`, one system):** added `objective, priority, start, owner, dirs[{id, role Lead|Support|Advisor}], objId, log[], decisions[{at,text,src,mt}], meetings[ids], report{at, facts{ms,tasks,days,onTime,decisions,meetings}, text}, completedAt`; milestone `due, dir, doneAt`; task `ms`. Progress = `pjProg` (finished milestones + tasks only). AI planning (`TASK:project-plan`) is a draft until approved.

## Hub 4.0 · Phase 1 — Cross-App Intelligence (`src/hub18.js`, upgrades sub `ecosystem`; hash `#crossapp`)
- Connector registry `XC_CONN` `{ id, name, owns, keys(docKey) }` + `xcStatus(c)` → status (connected / nodata / error / local), freshness (newest record date: ≤1 d fresh, ≤7 stale, older out of date), last sync, last new data, errors, summary (`HX_SUM`).
- Doc `hub-xc` `{ lastSync, apps: { id: { sig, firstAt, changedAt, checkedAt } } }`. The signature is the record count plus size of the app's docs (day docs: last 21 days). It changes → "last new data".
- Sync = the Hub's database read on open (`connectStore` wrapped to stamp `XC.loadedAt`) + `xcResync()` (re-reads the account collection, skipping keys with unsaved local changes). Real errors only.
- `xcWeek()` 7-day load map (games, training minutes, exams/school items, tasks, open time); `xcInsights()` time budget, demanding days, exam near game, readiness vs training, load spike, protein on training days, sleep before demanding days + existing cross-area patterns. Each lists its source apps.
- `window.Ecosystem.xc` exposes connectors/status/insights/week/resync.

## Hub 4.0 · Phase 2 — Universal Capture Inbox (`src/hub19.js`, sub `inbox`; hash `#inbox`)
- Doc `hub-capture` `{ items: [{ id, at, text, title, cat, due, time, pri, proj, notes, status: inbox|done|archived, sug{cat,title,due,time,pri,proj,why,src: ai|rules}, out{type,label,at} }] }`. Processed/archived items are kept up to 300.
- Capture: the "＋ Capture" button in the Hub top bar (with an unprocessed count), the Inbox quick box, and ⌘K. "✦ Split & organize" (`TASK:capture`) or rules (`cqSplit`/`cqGuess`) propose items. You edit or untick them, then "Add to inbox" or "Approve & file now". Goals, projects, opportunities and undated reminders always wait for confirmation.
- Filing (`cqFile`) reuses the existing stores: task/reminder/task-in-project → gp-core (`src: 'Inbox'`, reminder `remind: true`); new project → hub-projects; new goal → aos-goals (milestone goal); step toward a goal → milestone on a milestone goal, otherwise a task with `goal`, or a director-objective task (`dir`, `obj`); note/idea/research/info → hub-notes; opportunity → Business Director knowledge (stage idea); schedule → `gp-d-<date>` block (type focus).
- Quick capture in `capture.js` (files instantly) is unchanged. `data-cq` / `cq*` names avoid the command planner's `data-cp` / `cp*`.

## Hub 4.0 · Phase 3 — Adaptive Daily Planner (`src/hub20.js`, sub `planner`; hashes `#planner`, `#replan`)
- Reads the same day the Calendar shows (`itemsOn` events + `gpBlocks`, repeating blocks included). It writes only Gameplan day blocks (`gp-d-<date>`). No second calendar.
- Fixed = calendar events, repeating routine blocks, block types school/practice/sleep, or `fixed: true`. Everything else is flexible. Blocks may carry `for` (task key, same link as "Plan my work"), `fixed`, `auto`, `early`.
- `dpAuto(d)`: unscheduled tasks (Top 3 → due today, high first → overdue → high priority due within 3 days) placed into open time (weekday day starts 15:00, weekend 09:00, ends 30 min before the sleep-need bedtime) with 10-min buffers. It reports how many didn't fit.
- `dpIssues(d)`: missed (flexible, ended, not done), conflicts (flexible overlapping a fixed item or an earlier block), past bedtime.
- `dpReplan(d, {until, lost, pull})`: proposes move / tomorrow / unschedule for flexible blocks only. The block in progress is never moved. Proposals are applied only by "Apply selected" (`dpApply`) and logged in `hub-planner.log`.
- Running long (+15–60 min) extends the current block, then proposes a fix. If it now overlaps a fixed commitment, the planner warns instead of moving the block. Finishing early shortens the block and offers to pull later work earlier. Completing a linked block completes its task.

## Hub 4.0 · Phase 4 — Weekly Life Review (`src/hub21.js`, extends sub `review`; hash `#weekly`)
- Keeps the hub11 weekly review (numbers, wins/improve, AI write-up, charts, vs previous week, next week). Adds `lrWeek(mon)`:
  - Accomplishments: high-priority tasks done, project milestones (`doneAt`), projects completed, goal steps and goals reached, objectives reached, new test PRs, games with points.
  - Goal progress: aos-goals via `goalState`, director objectives with the week's start → end value.
  - Unfinished tasks (due by Sunday, open, last 3 weeks) with carry-over: next Monday, pick a date, or let go (removes the due date, keeps the task). Student Lens items are read-only.
  - Planning stats: time blocks planned/done/auto, replans from `hub-planner`, inbox captured/processed.
- `hub-reviews.weeks[mon]` gains `reflect { well, block, learn, change, energy 1–5, rating 1–5 }`, `focus[]`, `done`, `upd`. "Write my review" now merges into the record instead of replacing it, and the AI card only shows when `wins` exists.
- Completing the review writes the focus (up to 3) into `hub-weekgoals.weeks[nextMonday]` as `{ t, done:false }`. Past completed reviews are listed.

## Hub 4.0 · Phase 5 — Personal Projects Workspace (`src/hub22.js`)
- Still one project system (`hub-projects`). Plan → Projects cards get a health badge and "Open workspace"; the workspace links back with "Open in Plan → Projects". `Ecosystem.jprojects { open(id, tab), form(pre), current() }` is exposed from directors3.
- `pwHealth(p)` → done / paused / stalled (no activity 14 d: log, task done/created, milestone doneAt) / at risk (past the deadline, or ≤ 7 d left under 80%, or ≥ 25 points behind the time elapsed with 3+ items) / on track.
- `pwTime(p)`: minutes of time blocks linked to the project's tasks (`for`) or with `proj`, planned vs done vs done this week.
- Workspace strip: health, next action (earliest open project task), time spent, "Plan time this week" (`pwPlanWeek`: unscheduled project tasks placed across the next 7 days before each due date, via the Day Planner approval sheet), "Capture to project" (inbox with the project preselected).
- JARVIS projects dashboard: "Needs attention" list, health on cards, 5 templates (business launch, skill, exam prep, app build, content channel) that prefill the project form with weekly-dated milestones.

## Hub navigation tree (`src/hub23.js`)
- `NV_SEC` sections → pages: Today (today, activity) · Life (life, body, game, season, records) · Plan (planner, tasks, weekplan, calendar, plan, week, command, projects, notes, goals, inbox) · Habits (habits) · Directors (directors, jbrief, jrecs, dxassign, jprojects, meetings, decisions, jintel, jactivity, jdirs, create) · Insights (insights, review, graphs, report, timeline, history, ecosystem, ask) · More (automations, apps, widget + any page not listed anywhere, automatically).
- On phone, a section bar sits at the top of every Hub page. Tapping a multi-page section opens a panel of its pages, each with a live status line (`nvInfo`). Single-page sections (Habits) navigate directly. Every page shows a sibling-page row; on desktop the sidebar replaces the section bar.
- The same tree rebuilds `H3_GROUPS` (sidebar), the More sheet ("Everything") and the bottom bar (`H3_MOBILE` = today, planner, habits, directors + More, labelled Today/Plan/Habits/Directors). The old `.h5-crumb` and `.j-nav` are replaced. Tapping a Directors-section page resets any open director, meeting or project workspace (`Ecosystem.jprojects.reset`).

## Vibrant Hub (`src/hub24.js`)
- Calendar types get bright distinct colors (`VB_EV`). New types: `school` (#3b82f6) and `social` (#ec4899), added to `EV_TYPES` / `EV_PICK` before `personal` (now teal). Gameplan block colors brightened (`GP_TYPES`).
- Section colors (`VB_SEC`): today amber, life green, plan blue, habits green, directors purple, insights pink, more gray. They are applied as `--sc` to section-bar buttons, panels, tiles, the sibling row, bottom-bar icons and sidebar groups; `--sec` colors page kickers.
- Today gets 4 large quick-action buttons: Habits (done/total), Capture (inbox count), Day Planner (to replan), Briefing.
- Bigger, bolder `.btn` sizes in the Hub; primary buttons use a blue → purple → pink gradient; calendar events and chips are saturated with bold text.

## Right now prompts (`src/hub25.js`)
- A card at the top of Hub pages (all of them on Today, otherwise 2 + "more"), built from real data while the Hub is open:
  - Morning: sleep → Recovery Lens, morning pulse.
  - Meals at check-in times (school days: breakfast 08:25), if that meal is empty: one-tap usual foods (`usAdd`), "Describe it" (Claude estimates macros, marked `est`), or MacroLens.
  - Water behind pace for `targets().waterOz` at check times (`addWater`).
  - A Gameplan block that ended within 3 h and isn't done: Done / Not yet → Replan.
  - Open time ≥ 20 min: the best-fitting task / unchecked habit / stretch, with "Start now" (adds a linked block).
  - Evening: habits left (`hbToggle`), plan tomorrow if it has no blocks.
- Doc `hub-now { cfg { on, meals { m: [schoolDay, otherDay] }, water[] }, done { date: { id: at } }, seen }`. "Start your day" header on the first morning open. ⚙ edits times and toggles.

## Week template + sync cues (`src/hub26.js`)
- The week template = `gp-core.repeats` (shared by Gameplan, Calendar, Day Planner, Today). The editor suggests rows from the last planned school day (school/meal blocks), breakfast 08:15 on weekdays, and wind-down (night-routine bed − wind). Only ticked rows are saved. Saving adds `skip` dates where a one-day block of the same type already overlaps (no doubles).
- The Day Planner shows a setup prompt until a template exists (and when a day has < 3 items), plus a "🔁 Week template" button. Task rows show "🗓 Day time" when a Gameplan block is linked (`cpScheduled`).

## Post-practice check-in + Night shutdown (`src/hub27.js`)
- Post-practice: a calendar practice / game / lift that ended within 4 h, with no check-in yet, shows "How was <event>?" with a 1–10 rating (5 faces), shots made and a note. Saved as `day-<date>.post[eventKey] = { title, type, rating, makes, note, at }`.
- Night shutdown: from wind-down (`gp-core.routine.bed − wind`, default 21:30) until 2 AM. The sheet shows done today, "Move all to tomorrow" (gp tasks due ≤ today → tomorrow; unfinished flexible blocks unscheduled), tomorrow's Top 3 (sets `gp-core.tasks[].top = tomorrow`), tomorrow's first block and lights-out. "Done for the day" writes `hub-now.shut[date]` and `hub-shutdown { date, at, text }`, which the 10:41 PM phone message reads.
- Phone messages (scheduled tasks, Claude app push): breakfast check 8:26 AM weekdays, post-practice check-in 6:07 PM daily, night shutdown 10:41 PM daily — alongside the existing 8:15 AM brief, 3:37 PM due nudge, 8:44 PM recap and Sunday review.

## Hub 4.0 · Phases 7–9 (`src/hub29.js`)
- 7 Decision Center (sub `decide`, Plan section, hash `#decisions`): `hub-decisions { list: [{ id, title, area, options [{t,pros,cons}], by, chosen, why, status open|decided, reviewAt, outcome, ai, at, decidedAt }] }`. ✦ pros/cons from Claude never chooses. Reviews due → Right now. Also lists pending director approvals, project decisions and decision notes.
- 8 Life Timeline (sub `lifeline`, Insights section, hash `#timeline`): built from tasks done, school done, milestones and projects, goal steps, test results, games, training and post-practice check-ins, decisions, completed weekly reviews, plus `hub-moments { list: [{ id, d, t, area }] }`. Week/Month/Year range and area filters.
- 9 Activity "Everything" tab: Activity items, director reviews and recommendation history, planner changes, inbox capture and filing, project logs and the night shutdown, newest first.

## Hub 4.0 · Phase 6 — Routines 2.0 (`src/hub30.js`, sub `routines`, Habits section)
- One page for Athlete OS routines (`aos-plan.routines`, `rlog`, `runPlayer`, `ACTIONS.routine` / `run-routine`) and Gameplan's night routine (`gp-core.routine`, `gp-d-<night>.night.done` via `r3Step`, the same checklist as Night shutdown). Night run mode uses `hub-routines.nightMins` (defaults: yoga 20, stretch n min, shower 10, else 3).
- Templates (morning weekdays 07:50, pregame/postgame on game days, post-practice on training days, recovery Sundays) create editable routines. Streaks / 4-week % come from `routineStats`. Light-day hint on game days or readiness < 55. Right now prompts at a routine's start time (within 60 min) with ▶ Start.
- The Habits section bar button still goes straight to Habits; Routines sits in its page row and in a link card on Habits.
- Pinned checklists on Today (right under the section bar): morning routines (cat morning, scheduled today) 4 AM–noon, night routine (Gameplan) 8 PM–2 AM. Tapping a step toggles it (`setStep` / `r3Step`); the card stays, marked ✓ Done, until its window ends.

## Game Day · smarter morning · clean Today (`src/hub31.js`)
- Game day (calendar game today with a time): a card under the section bar with a countdown and a pregame timeline counted back from tip (meal −3.5 h, feet up −2.5 h, snack + water −75 min, visualize −60, arrive −45, warm-up −20; checked in `day-<date>.gd.done`), plus any Pregame routine. After the event ends: stat entry + 1–10 rating + lesson → `aos-games.games` (`from: 'hub-gd'`, Athlete OS fields), editable.
- The morning routine card gets a strip: readiness (+ sleep) or a "Log sleep" link, next item today, what's due today, and the game time.
- Clean Today: visible cards other than the section bar, game card, routines, quick actions, Right now, nudges, hero, priorities, upcoming and night cards fold into `details.td-more` ("More for today"; open state in localStorage `td-more`). Re-applied after layout re-sorts.

## Design system v5 + Mental Performance (hub32.js, directors3.js, look.css)
- One token set at the end of look.css (`--bg0 --s1 --s2 --s3 --ln --t1 --t2 --t3 --acc --r --rs`, Sora headings / Inter body). Flat surfaces: no gradients, glows or heavy shadows in Hub views. Section and event colors are muted in place (VB_SEC, GP_TYPES, HB_PAL, H3_C, TK_CATS, VB_QA), not duplicated.
- Desktop Today (≥1100 px): `.td-cols` = main (Right now, nudges, priorities) + side (quick actions, hero, schedule, game card). Phone keeps one column. The rest still folds into "More for today".
- Mental Performance director: reads `aos-mind` check-ins (category `mind`), metrics confidence/focus/stress/night routine/game rating, 5 new JARVIS rules. Game Day card links to it (`Ecosystem.dir.ask(tpl, q)`).

- Brand art (art/hub-icon.png, art/jarvis-avatar.png, generated with Higgsfield) is embedded as small webp data URIs in look.css (`--hub-icon`, `--jv-av`): sidebar + top-bar mark, JARVIS on the Command Center and Ask JARVIS.

## Design system v6: Midnight + Gold (bold)
- Appended after v5 in look.css; only tokens and color rules change. Navy surfaces (--bg0 #070b16, --s1 #0f1628), gold primary (--gold #e0b44c, dark text), vivid section colors in hub32.js DS_SEC/DS_EV. Cards tint by section (--sec) with a colored top edge and heading.

## Micro-interactions (hub33.js + end of look.css)
- On existing controls only: askAI wrapper = spinner then check on the pressed button; Remove/Delete/Clear/Archive in Hub views need a 0.65 s hold (keyboard still works); "Done for the day" becomes slide-to-confirm (hidden original button is clicked); error toasts shake; check-offs pop with a burst; sheets grow from the tap point; clipboard copies show "Copied"; tapping a disabled button explains why; top-bar + opens Capture / Task / Event / +16 oz water / Day Planner; .r4-auto and .au-sw checkboxes are bouncy switches; liquid-glass top bar, bottom bar, menus, toast. Reduced-motion respected.

## Dashboard look (hub34.js, JARVIS map in directors3.js)
- Today: 5 gradient stat tiles (makes, training min, sleep avg, habits %, tasks done; this week so far; trends compare completed days with the same days last week, none on Mondays) + week line chart (makes/training/sleep, last week dashed) + donut of today's planned time by type. Insights: glass grid (body radar, game points, makes 6 weeks, tasks 14 days, 4 numbers). Directors: JARVIS orb with animated lines to every active director; nodes show real open tasks / proposals / insights and open the director. Glow only on tiles, chart lines and the orb.

## Performance visuals (hub35.js)
- Upgrades only. Body: h7LoadCard → 4 speedometer gauges (readiness, last night sleep vs goal, strain vs target, h7Acwr load ratio with zones) + 28-day load bars. h7MapCard → muscle-region figure, same rl-body data and h7Sore tap cycle. Game: Athlete OS courtSvg/zoneAgg on aos-shots with 7D/30D/All; tapping a spot logs {spots:{zone:{m,a}}} as an aos-shots session (source hub-court).

## Training mix (hub36.js) + planner-driven arrive
- Weekly minutes per logged workout type (dayDoc exercise), category totals, +/- vs same days last week, white tick = full prior week, 8-week stacked history; on Body (after gauges) and Insights; week picker.
- Game Day arrive step uses a planner block titled "Arrive..." for that day when present.

## Pulse off + routine skips (hub37.js)
- Morning pulse prompts/card/quick action removed (data kept). Morning routine pin: per-step ✕ and "Didn't do it"; skips in day-<date>.rtSkip; done+skipped = handled (card closes, "Time for your routine" prompt hides).

## Energy curve (hub38.js)
- Today card: predicted energy 0-100 every 10 min. Circadian shape from wake time (rl-sleep wake → morning routine start → 7:45), +/- sleep vs goal and readiness, up during planned/logged training & games, dip after hard sessions and big meals, smoothed. "How do you feel" slider saves {m,v,model} in hub-energy.days[date]; same-day pull 0.30+0.20*min(days,30)/30 with 2.5 h falloff, plus a 14-day residual offset. Shows now/label/tip, peak window, dip, wake/bed tags, plan blocks, scrub tooltip, "Why this curve".

## Screenshot pack (hub39.js)
- Life: Athlete OS plCard reused (.hp-card). Records: testing dashboard (8 key tests: ring vs target/PR, change vs last, log + target via ACTIONS), 365-day progress with PR/target lines, single-leg L/R (custom tests slv_l/slv_r added to aos.customTests on first log) with asymmetry. Body: recovery hero (readiness ring, 14-day trend, sleep/strain/goal/debt tiles, 7-night debt bars). Caffeine log hub-caffeine (teen ~100 mg guidance, 5 h half-life) feeds the energy curve. Today: LIVE ticker strip. Not built: meds/nicotine trackers.

## Home bento (hub40.js)
- Sub "home" (Today section, not default). Numbered glow tiles with emoji + live nvInfo status; bottom-bar More and sidebar logo open it; "All pages" opens the Everything sheet. Right-now/nudges hidden there; near-black background.
- Home is the first screen (state.sub.hub defaults to home). Section landing pages (Life overview, Plan space, Insights overview, Directors command center) show the same numbered glow tiles for that section's pages (from nvTree + nvInfo); Right-now prompts hidden there (still on Today). Top-nav panel tiles restyled to match.

## Fuel (hub41.js)
- Life → Fuel page (also a Home tile): MacroLens data only (day-<date> meals, targets(), usList usuals, water). Calories left, macro bars, meal tabs with item list + remove, usuals → chosen meal, AI "describe it" estimate (same prompt as Right-now), water, MacroLens link, rule-based "Today's fuel" (game timeline, protein pacing, water pace, pre-practice carb snack), 7-day calories/protein chart, Ask Nutrition Director. MacroLens app code untouched.

## Suite apps in Midnight + Gold
- src/suite/hub-skin.css: v6 token/override block (navy surfaces, gold primary/chips/tabs, glass tab bar, gold FAB, leftover purple hero/badges) applied to MacroLens, Gameplan, Training Center, Recovery Lens, Student Lens copies at build (their code unchanged). Athlete OS (html.mode-aos) same look in look.css. Recovery Lens bridge card: morning pulse tile removed.

## Focused layout (hub42.js) — switchable
- html.hf (localStorage hub-layout: focused default | classic). Sidebar accordion (current section open, tap headers). Today tabs Now / Stats / More (data-tdt on #vbody hides the other groups via CSS). Right-now prompts only on Today. Home header switch Focused | Classic restores the previous layout.

## Apps inside the Hub (hub43.js)
- HAPPS jarvis / fuel: open via artifact link #jarvis / #fuel (ecohub saves window.__startHash before rewriting) or Home → Apps. App mode (html.app-on[data-app]): app header + page tabs, sidebar = app pages + Back to Hub, own bottom bar; leaving to a non-app page exits. Same page and DB. Fuel app pages: fuel, fuelweek (14-day trends), fuelplan (next game fuel timeline from GD_STEPS + grocery checklist doc hub-grocery, prefilled suggestions).

## Money app (hub44.js)
- #money app + Money section (Overview/Income/Spending/Goals) + Home tile. Doc hub-money {tx,jobs,goals,budgets,split,goal}, starts empty. Booked window jobs with a time → gp-d-<date> block mj-<id>. Marking a job paid / logging money in adds tx and auto-splits the save % into the main goal. Budgets by category, Financial Director tip + ask. Goal ETA only after 3+ payments in 60 days.

## Workout engine phase 1 (hub45.js)
- Log-a-workout sheet (multi-row type+min, effort, date, note) → dayDoc.exercise {type,mins,int,kcal,from}. Entry: ＋ menu, Today quick action "Log workout", Training mix "+ Log", Body "Logged today" card (remove). Right now prompt for ended/checked planner blocks whose title looks like a workout (wlGuess), until logged (from blk:<key>) or skipped.

## Workout engine phase 2 (hub46.js)
- Life → Workouts. hub-wlib {list (5 editable starter templates), run, stats}. Start = timer + drill checklist (persists; floating in-progress pill elsewhere); Finish logs via wlAdd (links a same-name planner block); + Planner adds a train block today/tomorrow; Log done; Edit/New (drills "name mins" per line). Right now no longer mounts on Home/section/app/log pages, and only on Today in Focused layout.

## Workout engine phase 3 (hub47.js)
- hub-wlib.targets {type: min/week} (suggested defaults, user saves). Card on Workouts + Body: logged (tmWeek) vs planned (open blocks this week, wb type or wlGuess) per type. Plan my week: proposal into dpGaps of dpBounds (after school weekdays) skipping busy items; game day only shooting/mobility ≤20 min and none within 3 h of tip; day before game no lift/plyos; ≤2 a day; no hard types back-to-back. Adds train blocks {wb, eng:true}; Remove clears unfinished eng blocks.

## Workout engine phase 4 (hub48.js + directors3 rule)
- Weekly check-in card on Workouts (last week vs targets, days trained, practice notes, games; suggestions only after targets exist 2 weeks, tap Apply). "Review with Basketball Director" sends facts to its chat; Done/ask marks hub-wlib.reviews[mon]. Right now nudge Mon–Wed. J_RULES.basketball adds a weekly rec (risk if any type < 80%).

## Workout extras (hub49.js)
- Training rings (Today, Stats tab) per target type; Workouts page: 8-week stacked minutes vs target line, 12-week heatmap with streak, link to Life → History (whistory: 4 months by month, type filters). Rest-day logic trRest (load ratio >1.3, very sore / 3+ sore areas, readiness <45): banner on targets card; wePropose drops hard types today (and tomorrow if load >1.5), caps sessions at 20 min, adds mobility.
- Training app (#training: Workouts · History · Body) + Home Training tile (#02) + compact 2×2 app cards on phone, Training first.

## Session targets (hub47–49)
- `hub-wlib.tUnit` 'n' = targets are sessions per week (any logged entry counts, however short); default/absent = minutes.
- `micro` type (Micro skill session) and target group: handles + finishing + skill + micro count toward `micro` unless they have their own target (`weKey`).
- `weBy(mon)` = logged per target key (sessions or minutes, practices/games excluded); used by targets card, rings, 8-week chart, check-in, Home tile.
- Engine in session mode: up to 3 per day, one per type per day, no back-to-back hard-day rule; game-day rules unchanged. Planner blocks carry `ty`.
- Training app hash is `#train` (`#training` belongs to the old Training Center tab).

## Check-off counts (hub45)
- Checking off a workout-looking planner block or calendar event (last 8 days) logs it to `day-<date>.exercise` (`from: blk:<key>`, `auto: true`); unchecking removes that auto entry. Per-day snapshot after first render so old checks are never backfilled.

## Makes (hub45)
- Every new shooting entry (wlAdd: sheet, run finish, check-off, Right now) opens "How many makes?" → `made` (+ optional `att`) on the exercise entry. "add makes" link on Logged today; shown in history.

## 2-meal rule (data.js)
- `mealCount(d)` = filled meal slots (breakfast, lunch, dinner, snacks). `hasFood(d)` is true only with 2+ (today: 1+), so 1-meal days are left out of every food average, protein-day count, chart and streak. Fuel Trends uses 2+ for today too.

## Activity: Already done (hub15)
- Assignment suggestions get "✓ Already done": finds the task (`tkey`, or the "Work on: <title>" text), marks it done with `tkToggle`, clears all suggestions for it. Suggestions are hidden from Needs you (and the bell) once the task is done or the suggested day has passed (`acStale`).

## JARVIS brief + Season (hub50)
- Home: `jbBrief()` card above the bento (today line, THE ONE THING: game plan > due-soon task > furthest-behind target > next item; Behind-on chips; Next up; after 8 pm a night recap with Log workout / Plan tomorrow). Rule-based, real data only.
- Season page `season` (Training app tab, Life section, Home tile): games played/total from aos-plan JV game events (Nov–Mar), hours trained, makes, active days, sessions, streaks, best week, weekly hours + makes bars, own-time mix, schedule with results from aos-games.

## Speed + quick log (hub50, store, charts, hub23, shell)
- No per-render scrollIntoView (tab centering only when the page changes); allDayKeys and chart widths memoized per tick; engInsights memoized by data version (persist bumps hubDV) + minute. Today render ~165 → ~115 ms.
- ＋ menu order: Workout, Add makes, Log meal, Check off, water, then the rest. Check off sheet ticks calendar events, planner blocks (counts workouts) and tasks due by tomorrow.

## Live play types (hub45/47)
- live1 1v1, live2 2v2, live3 3v3, live5 5v5, livest Structured live play: in WL_TYPES and EX_TYPES (hoops), guessed from titles (1v1, king of the court, pickup, scrimmage…). Targets sheet shows one "Live play" row (`live` group = all five).

## ShotCam import (hub50)
- ShotCam copies `SHOTCAM1:<base64 JSON>` (sessions: id, d, tm, mins, m, a, lm, la, b, lg, arc, z, dr) and opens THE HUB at `#shotcam`, which opens the import sheet. Each session becomes `day-<d>.exercise` {id: sc-<id>, type shooting, made, att, source shotcam, sc:{z,best,longest,arc,lm,la,drill}}; re-imports are skipped by id. ShotCam card on Training (this week FG
## ShotCam import (hub50)
- ShotCam copies `SHOTCAM1:<base64 JSON>` (sessions: id, d, tm, mins, m, a, lm, la, b, lg, arc, z, dr) and opens THE HUB at `#shotcam`, which opens the import sheet. Each session becomes a `day-<d>.exercise` entry {id: sc-<id>, type shooting, made, att, source shotcam, sc:{z,best,longest,arc,lm,la,drill}}; re-imports are skipped by id. ShotCam card on Training; ＋ menu "ShotCam import".
- THE HUB → ShotCam: "Send to ShotCam" on the ShotCam card copies `HUB2SC1:<base64 JSON [{id:"hub-<date>-<entryId>", d, m, a|null, t, n}]>` (last 60 days, entries with made>0, source shotcam excluded) and links to ShotCam `#hub`.

## Season stats + box scores (hub50)
- Season page: "Season stats" card from aos-games (PPG, FG%, 3P%, FT%, RPG, APG, TOV, AST/TO, points per game bars, game log table). Tapping a schedule row or a table row opens a box-score sheet (GD_STATS fields + rating + note) that upserts aos-games by date (from 'hub-gl'); future games refuse.

## hub51: fuel reminders · protein ring · plan next week · load warning · lift log
- Game day: Right now prompt for each fuel step at its time (pregame GD_STEPS + halftime Yellows, Blues at the buzzer, recovery meal +2 h); Done sets day.gd.done[k]. Postgame card lists the after-game fuel with data-gdk ticks.
- Home: protein ring (totalsOf today vs targets().protein, pace hint).
- wePropose(monArg)/wePlanSheet(monArg): plan any week; "📅 Plan next week" on the targets card Fri–Sun; Sunday 4 pm+ prompt if next week is empty.
- lwWarnings(): hard work planned the day before a game, or 3 hard days in a row into a game → targets card + rings.
- Lift entries can carry sets [{ex, sets, reps, wt}]; Strength card (best Epley e1RM per lift, last set), Log lift sheet (+ menu), PR toast.

## AI Coach phase 1 (hub52)
- Page `aicoach` (Training app first tab, Life section, Home tile, JARVIS brief button). cchCtx() bundles 14 days training, targets/done, lift bests, ShotCam, games, food 7d, sleep/energy, next 8 days schedule, school due, director memory, load warnings (~5 KB). askAI(messages, false) streams the reply; history in hub-coach.msgs (last 40). Uses Claude only when a question is sent.

## AI Coach phase 2 + 3 (hub53)
- Weekly game plan card on the Coach page (and a Sunday 3 pm+ Right now prompt): askAI JSON {grade, summary, wins, fix, sessions[{d,start,mins,type,title,why}]} with free windows (dpGaps) and game rules in the prompt; weekend plans next week. hub-coach.plans[mon]. Sessions are re-checked (inside dpBounds, no overlap) before ticking; "Add ticked to planner" writes gp-d blocks {type train, ty, eng, coach}.
- Game-day card: "Get my 3 focus points" before/during (day.gd.focus); after the box score is saved, "Coach review of this game" (day.gd.review {good, fix, drill}).

## MIND OS (hub54 logic, hub55 screens, directors3 doorway)
- App "mind" (#mind, Home tile, sidebar section): Roadmap · Lab · Focus · Learn · Mindset · Reflect. Muted sage design scoped to `.mz` (prefix mz-, MZLAB).
- Data reuses aos-mind: `os` {lab {lv, res[{g,lv,score,d,at,…}]}, learn {decks[{id,name,subject,cards[{q,a,ef,iv,reps,due,lapses}]}], log[{at,ok}]}, paths, decisions, drills, evidence, routine}; reflections are aos-mind.journal (type daily/weekly, os:true; wins/lessons filled) and check-ins aos-mind.checks.
- Lab: digit span, n-back, sequences, order logic, colour–word, serial 7s; level up ≥80% (colour–word ≥90%), down <50%.
- Deep work = Focus Mode (cfStart/cfLog) with running.deep/distr; log entries get deep, distr, q (1–5). Distracted button is body-level (#mz-distr), centred without transform.
- Learn: SM-2 grading (Again/Hard/Good/Easy), due forecast, recall rate 30 d, learning paths.
- Directors: `Ecosystem.dirx` (met, rules, wrapData, data, dirs, objectives, addObjective, pct, cur, wk) added inside the directors scope. MIND OS adds X_MET mind_level / mind_deep / mind_retention / mind_reflect, wraps dxData('mind') with `mindos`, extends J_RULES.mental; objectives go to the Mental director. Coach cchCtx gets `mindos`.

## Command app: Mission Control, Knowledge OS, Life Intelligence (hub56–58)
- **Mission Control** (`#mission`, pages mission/mcp) extends the `hub-projects` records with optional fields `obj`, `pri`, `start`, `horizon` (project|ambition), `mets`, `res`, `risks`, `decs` and `milestone.due`. These are the same records JARVIS Projects uses; tasks remain gp-core with `proj`. Signals: overdue, stalled (14 d), behind schedule, no next step, due soon, and weeks with game/test conflicts.
- **Knowledge OS** (`#know`) extends `hub-notes` with `tags`, `col`, `path`, `src` and `pin`. Adds templates, `[[Title]]` links, backlinks and related notes. Search covers title, tags, collection and body, with prefix and one-typo matching. Quick capture goes to the Inbox. Coach and Directors get matched notes.
- **Life Intelligence** (`#lifeintel`) is read-only and built from existing logs. It compares W/M/Q periods with the previous period, shows time allocation and Pearson correlations (only when n ≥ 8, labelled as not causal), plus goal progress and a review card that is also injected into the existing Weekly review. The coach context gets `projects`, `lifeTrends`, `knowledge` and `decisionsLogged`.

## Ecosystem expansion: Command Center 2.0, Skills, Time, Operations, Network (hub59–63)
Status: built and tested (35 end-to-end checks on phone and desktop). Deep links: `#center`, `#skills`, `#time`, `#ops`, `#people`. The existing `#command` page (brain dump / deadline radar) is unchanged.
- **hub59 Skills** — doc `hub-skills` {skills, asm, prac, paths}. Self-reported level = latest self assessment; demonstrated level = latest test/project/practice/feedback/Director-review assessment. Practice is read from workout logs (skill.ex types), MIND OS deck reviews (learn.log now records `deck`) and manual entries. Prerequisites count as met at level 6. Pathways are AI-drafted, editable, and flagged `stale` when new evidence arrives. Signals go to Directors via `Ecosystem.dirx.addRec`.
- **hub60 Time + priority engine** — doc `hub-time` {manual, asm, applied}. Actual time = workouts + Focus Mode + manual. Planned = dpItems. Capacity = dpBounds window. `pxRank` score = importance + urgency + impact + consequence + dependency − time fit, with every component shown. The optimizer proposes blocks (`for` = task key); they are applied only after approval.
- **hub61 Operations** — doc `hub-ops` {perm.level 1–4, allow, runs, log}. Workflows: weekly, recovery, goal, monthly, opportunity. Extends hub15 automations (new triggers, `run_workflow` action) and Directors (`dirx.recs/approvals/plans/addRec/setRec/jarvis`). `hub15 auActLabel` changed from const to let.
- **hub62 Network** — doc `hub-people` {people, ix, opps}. User-entered only, no scoring. Follow-ups come from follow.d, the user-chosen `every` cadence, and logged commitments.
- **hub63 Command Center** — doc `hub-cc` (layout prefs, dismissed feed keys). Includes the life-status domains, intelligence feed, KPIs, customization, and the Command app nav (7 tabs).
Limits: no background process. Automations and workflows run while a Hub page is open.
- **hub64 gap pass** — Custom workflow builder: stored in `hub-ops.custom`; each one registers as `OP_WF['cw_'+id]`. Steps (task/block/reminder/note/milestone/run workflow) become proposals; `dep` blocks out-of-order apply. Completion criteria: applied/tasks/manual, with run status `active` until met. A trigger mirrors into a hub-auto rule (`tpl: 'cw_'+id`). Proposals keep `oid`; task actions record `_tid`. Time: `hub-time.map` remaps workout types and task categories to areas; `asm.peak` is the focus window used by the optimizer for high-score work; new findings for project time overrun and routines with no active goal in their area. Network: interaction kinds `offer` and `response` create follow-ups until a later interaction is logged.

## Voice JARVIS (hub65)
Built on the hub15 voice foundation (`vxListen` dictation, `vxSpeak`), plus `nlParse`/`nlDate`, Tell the Hub (`thGo`), Focus Mode, `pxRank`, `cchCtx` and `opLog`. Doc `hub-voice` {talk, convo, hist}. Local regex intents (no AI): makes (`made X of Y`), water, workouts (`wlAdd`), check-in (`setFeel`), focus start/stop, tasks/reminders, mark done, what's next, schedule, makes/water questions, brief, priorities, next game, navigation, undo, help. Food/logging sentences go to Tell the Hub; anything else gets a spoken AI answer from `cchCtx`. Every change has Undo and goes to the Operations log. Global orb `#vj-orb`, Ctrl/Cmd+Shift+J, entries in ⌘K and Command Center. No wake word (no background listening in an artifact).

## Basketball IQ Lab inside THE HUB (hub66 + iqlab)
`iqlab/` builds to `iqlab/dist/index.html`; the Hub build copies it to `dist/iqlab.html`, which is published as a file of the Hub artifact (same account collection). IQ Lab store namespaces its docs as `iq-*` when its path contains "iqlab" or the collection holds Hub docs; standalone IQ Lab is unchanged. Hub page `iqhub` (Training app tab "IQ", deep link `#iq`) reads iq-results / iq-defense / iq-cv. Skills link via `skill.link.iq` (auto-guessed for Guard-tree names): reps count as ~1-min practice, and "Record evidence" saves the last-20 average ÷ 10 as a `test` assessment only on tap. Also feeds Coach (`iqLab`), Directors (`iqLab` data + a Basketball Director rec for a weak category), Command Center basketball status, and Voice ("how's my IQ", "open IQ lab"). The top-bar "Guard Lab" external link is now "IQ Lab" → `iqlab.html`. Publish with files {"athlete.html", "iqlab.html"}.
- **IQ round 2 (hub67)** — The daily IQ workout (weakest category with ≥5 reps and avg <75, else the least-trained core read; 6 reps on game days, otherwise 10) is written to `iq-plan`. The IQ Lab shows it as a live banner (`hubPlanBanner`). Also: weekly reps goal (`hub-iq.goal`), habit `HB_AUTO.iq10` (and `shots200` now reads every shot format), IQ sessions in Time Intelligence (reps ≤10 min apart = one session), Defense IQ level-change history, a game-day read card and a Command Center feed item, a weekly review card, and a Home tile with today's progress. Deep links `iqlab.html#defense|pnr|iq|cv|challenges`. `#iq` added to the startup redirect plus a hashchange handler for short links. IQ Lab ignores unknown mistake codes.

## Game Lab (hub68)
The Training app tab "Games" (page `gamelab`, deep link `#games`) writes to the shared season log `aos-games` (same fields as Season / Athlete OS, plus `defl` and `notes`). Film: the video is picked from the device each time (object URL, never uploaded). Tags go in `hub-film.games[gameId].tags` [{t, k, x, y, note}], with shot locations on a 50×47 half court. Includes: tag totals → box score (on confirm), zone splits, a decisions %, a JARVIS review (`review`), Decision-making evidence (good ÷ (good + bad) × 10, on tap), Coach `games`, Directors `gameLab`, and Voice ("open game lab", "my season stats"). Keyboard tagging while film is loaded: M/N 2pt, T/Y 3pt, F/G FT, A ast, R reb, O tov, D defl, S stl, P stop, B beat, +/- reads.

## Unslop pass (design system, whole Hub)
- Direction: the high-school gym at 6 AM. Warm graphite neutrals, gold #e0b44c as the only accent (primary action, selection, key number); green/red stay for good/bad.
- Shared CSS (os.css, suite.css, look.css) rewritten once: decorative gradients and glows removed (conic rings, fades and court drawings kept), uppercase + wide tracking → sentence case, weights capped at 600, looping decoration stopped (loading/listening indicators kept), saturated colors mapped to accent/neutral/semantic.
- Final token block at the end of look.css wins over every accent theme. Key numbers use JetBrains Mono tabular figures (`--f-num`). Inter for everything else.
- hub69.js: interface icons (Home tiles, section tiles, apps, sidebar sections) use one line icon set (H3_I + US_I); emoji typed by the user are untouched.
- Greeting headlines replaced by the date / "Today".
- Credit: unslop by Damir Sokolovsky (@heydamir), CC BY 4.0.

## Seven apps (hub70.js)
- HAPPS is rebuilt as 7 apps covering every page: today, train, fuel, plan, jarvis (Command Center, directors, missions, skills, time, ops, network, insights), money, mind. The old `cmd` app folded into `jarvis` (#cmd still works).
- The app always follows the page: before each render, if the page is not in the current app, happOn becomes the app that owns it (`ap7Of`). Unknown pages fall back to Today.
- Home (`home`) is a launcher: 7 colored tiles only. "Apps" (tab bar + header) returns to it; the desktop sidebar ends with an app switcher.
- Links: #today #train #fuel #plan #jarvis #money #mind (plus the older deep links). All apps share one database.

## Rebuild, phase 1: one app, 16 apps inside (hub70.js replaces the 7-app split)
- AP7 now lists 16 apps: today, checkin, calendar, tasks, workouts, shooting, gamelab, iq, fuel, body, habits, jarvis, review, goals, money, mind. Each owns its pages; the app follows the page (ap7Of).
- Home = phone-style home screen: date, week scoreboard (makes vs goal, workout days, protein days), today's 3 things, 16 bright icons with badges (tasks due, check-ins, 3 things left, new JARVIS ideas).
- Phone: the tab bar is a dock (Home · Log · Voice · Search); the floating voice orb is hidden under 880px. Computer: the sidebar is the app rail (icons, badges, the open app's pages).
- Log sheet (dock or key L): makes (vjLogShots), water (addWater), workout (vjLogWorkout), food (Tell the Hub), shortcuts to Game Lab and check-ins.
- New pages: `shoot` (Shooting scoreboard, 8-week chart, goal in hub-shots) and `nightly` (4 questions, doc hub-reflect.days[date]; "change" goes onto tomorrow's 3 things).
- New doc hub-three.days[date] = [{t, done}] (max 3), shown on Home and on top of Today.
- Not yet rebuilt inside: the other apps still use their existing pages; phases 2-3 rewrite them one by one onto the scoreboard layout.
