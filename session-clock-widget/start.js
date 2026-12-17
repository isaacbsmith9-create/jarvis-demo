// ICONS. `Icon(name, {style, fill})` draws Phosphor Icons by their names ("arrow-up-right"), in a square of 1.2 x the font. No SF Symbols, no logos. The drawing is smaller than its square: font 17 beside words and in buttons, 20 in a tile. Find a name: `check.mjs --icons coffee rain`.
// STYLES. No `style`: lines, for controls and beside words; bold at weight semibold or more, also an inherited one ("bold" and "regular" force it). "fill": solid, for the on state, tiny sizes and busy ground. "duotone": thin lines over a pale shape, for things (sun, cup, pet) from font 17 on: take it where icons tell rows or cells apart, and for an empty state. The prop `fill` gives that shape a second color: the thing's own or the accent. Keep it far from the lines' color in both modes, as in `Icon("sun", {font: 28, style: "duotone", color: "#3A2A00", fill: "#FFC53D"})`; under white lines take a middle or deep tone. A tinted or clear Home Screen drops that color: never show a state by it. 1 style for the things of a widget, plus "fill" for on. plus, minus, x, check, checks and dots-three keep lines: fill and duotone put them in a box. fill does so with waves, chart-line and list-checks too, and puts snowflake on a disc.
// AN IDEA that you may use, not a rule: if the widget is about 1 thing that an icon shows well (a cat, a plant, a coffee, a race, a target), 1 duotone icon of it in 2 colors, font 40 to 56, can name the subject in the FIRST picture. Pick its place by the direction: beside the title, beside the number, in a corner, in a ring, on a badge or a stamp. Look the thing up with `--icons`. Leave it out where you draw the thing, or where the number or the manner needs the room.
// Actions: plus minus x check checks plus-circle x-circle check-circle circle play pause stop shuffle arrow-clockwise (refresh) arrow-counter-clockwise (reset) arrow-bend-up-left (undo) arrows-clockwise pencil-simple trash copy export (share) magnifying-glass gear-six dots-three
// Arrows: arrow-up arrow-down arrow-left arrow-right arrow-up-right arrow-square-out caret-up caret-down caret-left caret-right trend-up trend-down
// State: warning warning-circle info question prohibit seal-check lock lock-open eye eye-slash bell bell-slash cloud-slash (offline) star heart flag push-pin thumbs-up smiley crown target trophy lightning lightbulb fire sparkle
// Time, sky, place: clock timer alarm hourglass calendar sun sun-horizon moon moon-stars cloud cloud-sun cloud-rain cloud-snow cloud-fog cloud-lightning drop wind snowflake umbrella thermometer globe map-pin house buildings tree leaf mountains waves
// Things: envelope chat phone user users book-open note file folder list-checks gift ticket key coffee fork-knife pill barbell bed bicycle car train airplane person-simple-run paw-print plant credit-card wallet coins chart-bar chart-line gauge camera music-note headphones game-controller dice-five cake wrench broom brain
// 4 names draw another thing than in Phosphor: memory a brain, notification a bell, share an arrow out of a box, book an open book. Names in older widgets (add, starFilled) still work. Weather in 2 or 3 colors: `skyGlyph` of parts.js, not mixed with the cloud icons. If no icon shows the thing: draw it, say it in a word, or leave it out: no icon of another meaning, no emoji in its place. A thin icon over 40 pt is no hero: take duotone or fill, or draw it.

// 1. FUNCTIONS. Copy into widget.js only those that you use, as they are, with those that they call. x, y, w, h, d, r are points from the top left. A part with x and y goes into pin(...).
// PARTS. Copy the ones that you need, as they are. x, y, w, h, d are points from the top left of the widget. A part with x and y goes into pin(...).
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const pin = (...kids) => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading" }, kids);
const box = (x, y, w, h, ...kids) => ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", offset: { x, y } }, kids);   // a part with its own 0...1 room for Paths
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;                                       // the same chance at each render
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
// system(): the parts of TYPE AND GRID in 1 palette, each color a {light, dark} pair or 1 value. With no argument: the white card. root: the props of the root. t: a text in the ink, second: in gray. hero: a value under its label. pair: a title over its gray line. chip: a value on a flat sign. tile: an icon on a plate. box: a group on the well color. main and quiet take o.icon and o.font. round: a button with only an icon. Its code is in the example.
// DATES AND COUNTS. Do not work out a date, a count of days, a streak or the moon anew: copy these, as they are. The first 5 (DAY, dayAt, FORMATS and formatOf, dayOf, partsOf) go with each of the others.
// A day is a whole number here: the count of calendar days since Jan 1 1970. Days add and subtract as numbers, with no hours, no zone and no change of the clocks between them. dayAt, dayOf, nextOccurrence and nextWeekday give such a day.
// now is ctx.now and zone is ctx.timeZone, each time. when: ms, seconds (as many APIs send them), a Date, a day, or a text of an API ("2026-11-30", "2026-11-30T18:00": the day as it stands there. With "Z" or "+01:00" at its end: that moment, in the zone).
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);                                        // calendar days: 0 is today, 1 is tomorrow, below 0 is past
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);                                       // "1 day", "2 days", "0 days"
const nextOccurrence = (month, n, now, zone) => { const today = dayOf(now, zone), year = partsOf(today).year; for (let y = year; y <= year + 8; y++) { const day = dayAt(y, +month, +n); if (day >= today && partsOf(day).n === +n) return day; } return undefined; };   // a birthday, a holiday: today counts. Feb 29 waits for a leap year. Feb 30: undefined
const nextWeekday = (weekday, now, zone) => { const today = dayOf(now, zone); return today + (weekday - partsOf(today).weekday + 7) % 7; };   // today counts
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
// For `timeline`: 1 picture ahead at the start of each of the next n days, by the iPhone's own clock and zone. No code runs by itself at midnight. With `refreshMinutes: 720` the list is made anew long before it ends, and each entry costs memory and time, so 3 are enough: timeline(ctx) { return midnights(ctx.now); }
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };   // ISO 8601
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order
// markOf(day): true (or 1, or a time) when the day is done, false when it has failed, undefined when it has no mark. Today with no mark is still open and does not end the streak. Today failed gives 0. The count stops at the first day that is not done, and after 10 years.
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const bestStreak = (markOf, first, today) => { let best = 0, run = 0; for (let day = first; day <= today; day++) { run = markOf(day) ? run + 1 : 0; best = Math.max(best, run); } return best; };
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));   // the % for the words, rounded. 100 only when all is done, 0 only when nothing is. The bar takes part / whole

// 2. THE EXAMPLE for your build. Take its build and its finish (type, gaps, parts, calm), not its colors. For the very same subject keep its motif too.
// EXAMPLE, level 1. Build: a few things to tick off each day, by the clock. The request: "make me a widget: medication reminder: levothyroxine 7am, vitamin D with lunch, magnesium 10pm, check each off daily"
// The motif: each dose is a capsule in 2 tones, solid teal when taken, on pale mint. Learn: what is due next is the hero, under its label; small = the hero + ONE button; medium and large = the capsule is the control and holds the words; a late dose says "not logged"; state by day, timeline at each hour that matters; done looks done.
// widget.json: "updates": [{"kind": "clock", "origin": "inferred", "every": 300}]
// look: {"idea":"What I take next, and what is taken","hero":"The name of what is due next, over 3 capsules in 2 tones, solid when taken","verdict":"Due now / at 10 PM / All taken","archetype":"headline","palette":"pale mint, teal and white capsules","type":"system"}
// Ticks are kept by id, so they stay when the list changes. Each dose has its own id: a pill at 8:00 and at 20:00 has 2 ids. A dose keeps its id when its hour or place changes. Another medicine or a new dose gets a new id, never an old one. All doses of 1 medicine have the same med.
const MEDS = [{ id: "levo", med: 1, name: "Levothyroxine", hour: 7 }, { id: "vitd", med: 2, name: "Vitamin D", hour: 12, says: "with lunch" }, { id: "mag", med: 3, name: "Magnesium", hour: 22 }];
const NEAR = 1;   // a dose is near from 1 hour before its time to 1 hour after. Later it is "not logged": the widget says neither to take it nor to skip it
const EARLY = 4;   // small can log a dose that is taken up to 4 hours early
const IS_MEDICINE = true;   // false for other things: they stay due until they are ticked
const TURN = [4, 3, 2, 1, 0, 5, 6].find(h => MEDS.every(m => (m.hour + 2 - h + 24) % 24 >= 2 + NEAR)) ?? 4;   // the day turns at 4:00, or at another hour if a dose is near then
const inDay = h => (h + 24 - TURN) % 24 + TURN;   // 1:00 is hour 25
MEDS.forEach(m => (m.hour = inDay(m.hour))); MEDS.sort((a, b) => a.hour - b.hour);
// from parts.js, as it is
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const TEAL = { light: "#006B72", dark: "#4FD8CB" }, { t, second, main, quiet, well, root } = system({ ground: { light: "#CFF3EA", dark: "#0C2928" }, well: { light: "#FFFFFF", dark: "#1C4C49" }, ink: { light: "#05393B", dark: "#E3FAF5" }, gray: { light: "#05393BBF", dark: "#E3FAF5B3" }, accent: TEAL });
const INK = root.color, FAINT = { color: INK, opacity: 0.12 }, LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
// The capsule: 2 halves, words inside. Taken = both halves teal.
const cap = (on, o, a, b, p = 0, lead) => HStack({ spacing: 0, background: on ? TEAL : well, clip: "capsule", ...o }, [a, b].map((x, k) => ZStack({ ...(lead && !k ? { width: lead, maxHeight: "infinity" } : FULL), padding: lead ? { leading: 2 * !k } : { horizontal: p }, background: on || !k ? TEAL : well }, x ?? Spacer())));
const key = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms).setHours(new Date(ms).getHours() < TURN ? -12 : 12));   // before TURN it is still yesterday
const doneOf = ctx => (ctx.state.day === key(ctx.now, ctx.timeZone) ? ctx.state.done.filter(id => MEDS.some(m => m.id === id)) : []);
widget = {
  layout: 2,
  initialState: { day: "", done: [], log: {} }, refreshMinutes: 60,   // the mark for now moves on with each reload. With no refreshMinutes the widget would stand still after the last entry of timeline
  actions: {
    mark(ctx, a) {
      const s = ctx.state, k = key(ctx.now, ctx.timeZone);
      if (doneOf(ctx).includes(a.id) === a.on) return;   // a tap on an old picture
      const others = doneOf(ctx).filter(id => id !== a.id);   // a new day starts empty
      Object.assign(s, { day: k, done: a.on ? [...others, a.id] : others });
      s.log = Object.fromEntries([...Object.entries(s.log).filter(([d]) => d !== k).slice(-27), [k, doneOf(ctx).length / MEDS.length]]);   // the share, so that a past day stays as it was when the list changes
    },
  },
  timeline(ctx) { const d = new Date(ctx.now), at = h => new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() + d.getMinutes() / 60 >= h ? 1 : 0), 0, Math.round(h * 60)).getTime() + 1000; return [...new Set([TURN, ...MEDS.flatMap(m => [m.hour - EARLY + 24, m.hour - NEAR, m.hour, m.hour + NEAR])].map(h => h % 24))].map(h => ({ at: at(h), state: {} })).sort((a, b) => a.at - b.at); },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, xl = f === "extraLarge", done = doneOf(ctx), n = done.length, now = new Date(ctx.now), hour = inDay(now.getHours()) + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const minutes = h => ":" + String(Math.round(h % 1 * 60)).padStart(2, "0");   // 8.5 is 8:30
    const clock = h => (ctx.units.hours === 12 ? (Math.floor(h) % 12 || 12) + (h % 1 ? minutes(h) : "") + (h % 24 < 12 ? " AM" : " PM") : Math.floor(h) % 24 + minutes(h)), when = m => m.says ?? clock(m.hour);
    const passed = m => IS_MEDICINE && MEDS.some(o => o.med === m.med && o.hour > m.hour && hour >= o.hour - (done.includes(o.id) ? NEAR : 0));   // a later dose of the same medicine has taken its place
    const open = MEDS.filter(m => !done.includes(m.id) && !passed(m)), isLate = m => IS_MEDICINE && hour >= m.hour + NEAR;
    const next = open.find(m => !isLate(m) && hour >= m.hour - NEAR) ?? open.filter(isLate).at(-1) ?? open[0], all = n === MEDS.length, due = next && hour >= next.hour, late = next && isLate(next), short = m => (m.says ? "Lunch" : clock(m.hour));
    const title = all ? "All taken" : next ? next.name : MEDS.length - n + " not logged", sub = !next ? "Back at " + clock(MEDS[0].hour) : late ? short(next) + " not logged" : due ? "Due now · " + when(next) : (next.says ? "Next · " : "Next · at ") + when(next);
    const name = (size, s = title) => t(s, size, "semibold", { minScale: 0.8, ...LEFT, accentable: true, privacy: !all });
    const line = s => second(s, 15, { ...LEFT, minScale: 0.87, ...(all || due ? { color: TEAL } : {}) }), head = z => VStack({ align: "leading", spacing: 2 }, line(sub), name(z));
    const check = (on, k, color) => Icon(on ? "check-circle" : "circle", { style: on ? "fill" : "bold", label: (on ? "Taken, " : "Not logged, ") + (k + 1) + " of " + MEDS.length, font: 20, weight: "semibold", color });
    const base = { ...root, align: "leading", spacing: 0 };
    // small: the 3 of today as 3 capsules. The button is for a near dose, else a late one, else it undoes the last tick, until the next dose can be logged early. The name is that same dose's, from MEDS, never a fixed text. Undo is the quiet button, in the place and size of the main one.
    if (f === "small") { const ticked = MEDS.find(m => m.id === done[n - 1]), last = ticked && !(next && hour >= next.hour - (hour >= ticked.hour + NEAR ? EARLY : NEAR)) && ticked;
      const over = late || all ? sub : next ? (due ? "Due now · " : "Next · ") + short(next) : title;
      return VStack({ ...base, padding: { horizontal: 4, top: 4 } }, VStack({ spacing: 4 }, line(over), name(17, last && !all ? (last.says ? last.name : clock(last.hour)) + " taken" : title)), Spacer({ minLength: 0 }),
        HStack({ spacing: 6, maxWidth: "infinity", padding: { bottom: 10 } }, MEDS.map(m => cap(done.includes(m.id), { height: 22, maxWidth: "infinity", privacy: true }))),
        (last ? quiet : main)(last ? "Undo" : late ? "Took it" : "Taken", "mark", { id: (last || next).id, on: !last }, { height: 40, maxWidth: "infinity", margin: { horizontal: -4 } })); }
    // medium: the next one on top, the 3 of today as 3 capsules over their names.
    const cell = (m, k) => { const on = done.includes(m.id); return Button({ action: "mark", args: { id: m.id, on: !on } }, VStack({ spacing: 4, width: (W - 48) / 3 },
      cap(on, { height: 36 }, t(short(m), 13, "semibold", { color: well }), check(on, k, on ? well : INK), 0, 58), t(m.name, 13, "semibold", { privacy: true }))); };
    if (f === "medium") return VStack(base, head(28), Spacer({ minLength: 0 }), HStack({ spacing: 8, margin: { horizontal: -4 } }, MEDS.map(cell)));
    // The day as a bar from 6 AM to midnight: filled up to now, a mark at each time.
    const w = W - 40, at = h => Math.max(0, Math.min(1, (h - 6) / 18)) * (w - 32) + 16;
    const day = ZStack({ align: "topLeading", width: w, height: 20, frameAlign: "topLeading" }, Capsule({ fill: FAINT, width: w, height: 8, offset: { x: 0, y: 6 } }), Capsule({ fill: { color: TEAL, opacity: 0.35 }, width: Math.max(8, at(hour)), height: 8, offset: { x: 0, y: 6 } }),
      MEDS.map(m => cap(done.includes(m.id), { width: 32, height: 18, offset: { x: at(m.hour) - 16, y: 1 }, privacy: true })));
    // The last days: how many of the 3 were taken.
    const span = xl ? 28 : 14, past = Array.from({ length: span }, (_, d) => { const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (hour < 24 ? span - 1 : span) + d, 12); return d === span - 1 ? n / MEDS.length : ctx.state.log[key(t.getTime(), ctx.timeZone)] ?? 0; });
    // A fixed skeleton: the rows have their height, the top region has the rest. (A List takes its room first, so what stands over it needs a set height.)
    const h = xl ? 56 : H < 340 ? 44 : 52, top = H - 32 - MEDS.length * h, grid = xl ? Math.min(w, Math.floor((top - 190) / 4 * 7)) : w;
    const history = VStack({ spacing: xl ? 12 : 8, maxWidth: "infinity" }, HStack({ maxWidth: "infinity" }, second(xl ? "Last 4 weeks" : "Last 14 days"), Spacer(), second(n + " of " + MEDS.length + " today")), Dots({ data: past, columns: xl ? 7 : 14, gap: 0.3, shape: "circle", color: TEAL, empty: well, today: span - 1, width: grid, privacy: true }));
    const row = (m, k) => { const on = done.includes(m.id), c = on ? well : INK; return Button({ action: "mark", args: { id: m.id, on: !on } }, VStack({ height: h }, cap(on, { height: h - 8 },
      t(m.name, 15, "semibold", { ...LEFT, color: well, privacy: true }), HStack(t(when(m), 15, "regular", { ...LEFT, color: c }), check(on, k, c)), 16))); };
    return VStack({ ...base, padding: { top: 4 }, margin: { bottom: -4 } }, VStack({ align: "leading", spacing: 0, height: top, padding: { horizontal: 4 } }, head(H < 340 ? 20 : 28),
      Spacer({ minLength: 8 }), day, Spacer({ minLength: 8 }), history, Spacer({ minLength: 8 })), List({ id: "meds", spacing: 0 }, MEDS.map(row)));
  },
};
