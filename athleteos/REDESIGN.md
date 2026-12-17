# The Hub — redesign audit (Dec 2026)

## What the Hub is
One Claude artifact (`index.html`, `APP_MODE = "hub"`) built from `src/*.js` + `os.css` + `look.css` by `build.mjs`,
plus the suite pages in the same artifact (Athlete OS, Gameplan, Student Lens, Training Center, Recovery Lens, MacroLens).
All data lives in the artifact database collection `data/users/<id>` (Claude account), cached in localStorage.
**Phone and desktop already share the same data**, so the redesign changes presentation only.

## Screens (Hub tabs, `SUBS.hub`)
| Tab | What it does |
|---|---|
| Today | For you (do now, brief/nudge/recap/week messages, free-time pick, patterns), Tell the Hub, hero widgets, launch, smart swap, busy day, check-offs, water, makes, recovery, game day, end of day, Sunday reset, school-night, practice review, habits, shortcuts, Right now, night shutdown, layout customize, simple view |
| Week | 7-day overview |
| Calendar | month / week / day, add, edit, drag, repeat, recap |
| Command | I have X min, school week, brain dump, work plan, deadline radar, focus mode, study time |
| Season | schedule, stats, game log, scouting, film check, defense log, wins |
| Insights | cross-app charts + insights engine |
| Habits · Plan week · Goals · Ask AI · Records · Timeline · Apps | as named |

## Features that must keep working
Tasks/Top 3 (gp-core), Gameplan blocks (gp-d-*), calendar events (aos-plan), Student Lens items (life-school, sl-inbox),
food/water/workouts (day-*), recovery (rl-*), games (aos-games), habits, focus log, weekly goals, wins, push-message docs
(hub-brief, hub-nudge, hub-recap, hub-weekreview), AI (sample: Tell the Hub, Brain dump, End of day, Ask AI, MacroLens
photos/search), voice (dictation), MacroLens unsynced-food rescue.

## Redesign plan (presentation only)
- Design system tokens: deep black / midnight surfaces, electric purple → blue → cyan → teal accents, Sora + Inter.
- Desktop (≥1100 px): collapsible sidebar, three-column Today (actions · analytics · schedule rail), more charts.
- iPhone (<1100 px): bottom navigation + More sheet, single-column Today with compact charts, safe areas.
- Charts from real data only (empty states when nothing is logged).
