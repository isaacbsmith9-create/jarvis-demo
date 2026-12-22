# THE HUB 2.0: Personal Super App architecture

## Layers
| Layer | Where | What it does |
|---|---|---|
| Hub shell | `src/hub70.js`, `src/hub71.js` | 5 destinations (Home, Apps, JARVIS, Directors, Settings), phone nav bar, computer rail + right context panel (≥1400 px), app header with tabs / Full app / Log / Search, app switching that remembers each app's last section (`hub-apps2.last`) |
| Applications | `HubApps.register(manifest)` in `src/hub71.js` | Registry of manifests: id, name, icon, color, version, home, tabs, pages, full (standalone app file), owns, reads, directors, events, desc |
| JARVIS | `src/hub52.js` (coach), `src/hub65.js` (voice), `src/hub72.js` | `cchCtx()` now includes `hub` = current app/page, every app's purpose, owned data and Directors, and recent activity. Voice/JARVIS intents: "open <app>", "search for …", "show my training load" |
| Director HQ | existing `directors*.js`, `hub1x` | Unchanged conversations, memory, recs. Manifests list which Directors may read each app; events name the Director to notify |
| Shared data | `src/store.js` (one db collection per user) | Every app (including the standalone files in this artifact) reads and writes the same docs. Each doc has one owning app (see manifests) |
| Events | `HubEvents` in `src/hub72.js` | One log (`hub-events`, newest 400). Saves are compared with the previous copy to emit real events (meal.logged, workout.logged, shots.logged, water.logged, recovery.updated, task.completed, game.logged, director.recommendation, checkin.saved, iq.session, project.updated, school.updated). Stable ids → no duplicates. `HubEvents.on(type, fn)` for subscribers |
| Search | `hubSearch()` in `src/hub72.js` | Apps, pages, tasks, goals, projects, notes, games, Director ideas, skills, people, knowledge, workflows, money, check-ins, 60 days of meals and workouts, activity |

## Adding an application
1. Build its pages (`SUBS.hub.push([key, label]); HUB[key] = (el) => …`).
2. `HubApps.register({ id, name, icon, color, home, tabs, pages, owns, reads, directors, events, desc, full? })`.
3. Emit events with `HubEvents.emit(type, { id, app, page, title, notify })`, or let the save-diff detect them by adding the doc to `evSnap`.
It then appears on Home, in Apps, in the rail, in Search, in Settings → Permissions, and in JARVIS's context.

## Full standalone apps inside the shell
MacroLens, Recovery Lens, Student Lens, Training Center, Gameplan, Athlete OS and IQ Lab are published in this same artifact and share the database. Pages `frmacro`, `frrecovery`, `frstudent`, `frbtc`, `frlife`, `frathlete`, `friq` run them in a frame.
Docs are saved whole (last write wins), so the shell flushes before opening a frame and reloads from the database (`hubResync`) when you leave it. That way the Hub never writes an older copy over what you logged in the embedded app.

## Audit (Dec 2026)
| Area | Status |
|---|---|
| Life OS: today, planner, calendar, tasks (gp-core), habits, routines, goals, nightly check-in, 3 things | Implemented |
| Macro Lens (standalone + Fuel pages) | Implemented. Fixed: a day with voice-logged makes crashed its day view (missing kcal) |
| Athlete OS: workouts, history, body, records, training load | Implemented |
| Recovery Lens: standalone + new summary page (only measured check-in data, nothing estimated) | Implemented |
| Student Lens: classes, assignments, grades, exams, study (standalone) | Implemented. Runs inside the shell |
| Basketball IQ Lab: Court Vision, coverages, reads, daily IQ plan | Implemented |
| Training Center: shooting, Game Lab film tagging, Hudl mode, season, standalone BTC | Implemented |
| Projects OS: projects, missions, milestones, skills, time, operations, network | Implemented across pages; unified under one app |
| Life Intelligence: weekly/monthly review, insights, charts, timeline, life intelligence | Implemented across pages; unified under one app |
| JARVIS: coach chat, command center, briefings, recs, voice | Implemented. Now app-aware |
| Directors: HQ, team, meetings, decisions, coordination, recs | Implemented |
| Automations (hub-auto rules, approvals, history) | Implemented. Listed in Settings |
| Overlap | Several older dashboards (Command Center vs Home vs Life overview) cover the same ground; Home is now the single overview |
| Not built yet | Push notifications to the phone (needs a Claude scheduled task); Director permission *enforcement* inside Director prompts (manifests document access; Directors still read through `Ecosystem.dirx`); speed (all code still loads at once) |

## Wave 2 (hub73.js)
- **Ask the Directors:** `hubCouncil(q)` from Home, Reports, College or voice ("ask the directors …"). JARVIS picks 2–5 Directors (keyword fallback). It runs the existing Director HQ meeting: positions, then challenges, then the Chief Coordinator's synthesis. Each Director only receives its assigned data categories (`dxData(cats)`). "Ask my <name> director …" opens that Director's chat with the question. The shell reaches Directors only through `Ecosystem.dirx` (live, ai, startMeeting, openChat).
- **Reports (`jreport`, JARVIS):** weekly review and nutrition-vs-training table from real logs ("—" = not logged), a comparison with last week, and an optional JARVIS Keep/Stop/Improve written only from those numbers. Voice: "give me my weekly review", "compare my nutrition and training".
- **Automations (`flows`, Settings):** rules on HubEvents with trigger, condition, action, approval and history (`hub-flows`). Actions: a note to a Director (`hub-dirinbox`, shown on Director HQ) or a task proposal that waits for your OK before going into gp-core. Rules run once per event. Project milestones due within 3 days become JARVIS events.
- **Connections (`xapp`, Life Intelligence):** Pearson r over 90 days for six cross-app pairs. A pair shows only when 8+ days have both values; below |0.3| it reads "no clear link", and every result is labeled "a pattern, not proof".
- **Recovery Lens:** Athlete OS training load and acute:chronic ratio next to recovery.
- **Student Lens:** College planning (`college`, doc hub-college): school list plus sophomore, junior and senior checklists.
- **Not done:** per-app code splitting (speed), phone notifications (Claude scheduled task), Director permission editing in the UI (categories are edited in Director HQ).

## Speed pass
Measured at 4× CPU throttle, which approximates a phone. Startup went from 1.49 s to 1.14 s, and opening Today went from 509 ms to ~350 ms.
- The shell's sub-tab scroll ran synchronously after each page build and forced a full layout before ~34 render steps ran. Moved to requestAnimationFrame.
- The old section bar (`nvMount`) was built and then deleted by the new shell on every page change. Now skipped.
- Chart widths stay cached until the window is resized; they used to be cleared every tick.
- The right context panel uses matchMedia instead of reading innerWidth during render.
- Still left: ~600 ms is parsing 2.7 MB of JS. The next step is loading app page code on demand. Minifying was measured at only −16% and wasn't worth the risk.
