// Athlete Dashboard: today's training status, the week as 7 gold bars of training minutes, priorities and recent workouts.
// Data comes from THE HUB once a day (a scheduled task writes data.json). The widget keeps no training data of its own.
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62";
const LOG_URL = HUB + "#hub-workouts", HOME_URL = HUB + "#hub-bdc";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0F1115", "#0B0C0F"), WELL = P("#1A1D24", "#15171C"), INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA94", GOLD = "#E0B44C", DARK = "#16120A";
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const DAY = 86400000;
const dayAt = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const txt = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const hm = m => (m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min");

widget = {
  layout: 2,
  initialState: { at: 0, day: "", status: "", statusText: "", focus: "", plan: [], recent: [], week: [], weekDays: 0, weekMins: 0, prioText: "", makesWeek: null, makesPrev: null },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null), s = ctx.state, at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at; s.day = d ? txt(d.day) : ""; s.status = d ? txt(d.status) : ""; s.statusText = d ? txt(d.statusText) : ""; s.focus = d ? txt(d.focus) : "";
    s.plan = (d && Array.isArray(d.plan) ? d.plan : []).filter(x => x && txt(x.title)).slice(0, 4).map(x => ({ time: txt(x.time), title: txt(x.title) }));
    s.recent = (d && Array.isArray(d.recent) ? d.recent : []).filter(x => x && txt(x.title)).slice(0, 6).map(x => ({ day: txt(x.day), title: txt(x.title), mins: num(x.mins) ?? 0, made: num(x.made) }));
    s.week = (d && Array.isArray(d.week) ? d.week : []).slice(0, 7).map(v => num(v) ?? 0);
    s.weekDays = d ? num(d.weekDays) ?? 0 : 0; s.weekMins = d ? num(d.weekMins) ?? 0 : 0;
    s.prioText = (d && Array.isArray(d.priorities) ? d.priorities : []).map(txt).filter(Boolean).slice(0, 3).join(" · ");
    s.makesWeek = d ? num(d.makesWeek) : null; s.makesPrev = d ? num(d.makesPrev) : null;
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), fresh = s.day && dayOf(s.day) === today;
    const old = s.at > 0 && ctx.now - s.at > 2 * DAY;
    const mon = today - (partsOf(today).weekday + 6) % 7, sameWeek = s.day && dayOf(s.day) >= mon;
    const week = sameWeek ? Array.from({ length: 7 }, (_, i) => s.week[i] ?? 0) : Array(7).fill(0);
    const todayIdx = (partsOf(today).weekday + 6) % 7;
    // the status of today: only from today's data
    const st = !s.at ? { word: "No data yet", line: "Fills in at the next update" } : !fresh ? { word: "Waiting", line: "Next update brings today" }
      : s.status === "done" ? { word: "Done", line: s.statusText || "Training logged" } : s.status === "planned" ? { word: "Planned", line: s.statusText || s.focus } : { word: "Rest day", line: s.focus || "Recover and refuel" };
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    // the week strip: 7 bars on one base line, today in gold, days to come as a faint dot
    const strip = (w, h, labels) => { const max = Math.max(60, ...week), bw = Math.max(6, Math.floor(w / 7 * 0.42));
      return HStack({ spacing: 0, width: w, align: "bottom", label: "Training minutes this week, by day" }, week.map((m, i) => VStack({ spacing: 4, maxWidth: "infinity" },
        ZStack({ align: "bottom", width: bw, height: h }, Capsule({ fill: m > 0 ? (i === todayIdx ? GOLD : INK) : { color: INK, opacity: i > todayIdx ? 0.12 : 0.22 }, width: bw, height: m > 0 ? Math.max(bw, m / max * h) : bw })),
        labels ? t("MTWTFSS"[i], 13, "semibold", { color: i === todayIdx ? GOLD : MUTED }) : null))); };
    const weekLine = sameWeek && s.weekDays ? s.weekDays + (s.weekDays === 1 ? " day · " : " days · ") + hm(s.weekMins) : "No training yet";
    const logBtn = (h, o = {}) => Link(LOG_URL, HStack({ spacing: 6, height: h, padding: { leading: 10, trailing: 12 }, background: GOLD, clip: "capsule", ...o }, Icon("plus", { font: 17, weight: "bold", color: DARK }), t("Log workout", 15, "semibold", { color: DARK, minScale: 0.87 })));
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: GOLD, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const word = (font) => t(st.word, font, "bold", { color: st.word === "Done" ? GOLD : INK, accentable: true, minScale: 0.7, ...LEFT });
    const short = !s.at ? "At the next update" : !fresh ? "Data is old" : s.status === "planned" ? (s.plan[0]?.time ? "Next at " + s.plan[0].time : "Planned today") : s.status === "done" ? "Logged today" : "Recover and refuel";

    if (f === "small") return VStack(root, second(old ? asOf : "Training", 15, { minScale: 0.87 }), word(28), second(short, 13, { minScale: 1, ...LEFT }), Spacer({ minLength: 0 }),
      HStack({ spacing: 8, align: "bottom" }, strip(72, 26, false), Spacer({ minLength: 0 }), Link(LOG_URL, Icon("plus", { font: 17, weight: "bold", color: DARK, label: "Log workout", width: 32, height: 32, background: GOLD, clip: "circle" }))));

    if (f === "medium") return HStack({ ...root, spacing: 16, align: "top" },
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity", maxHeight: "infinity" }, second(old ? asOf : "Training today", 15, { minScale: 0.87 }), word(28), Spacer({ minLength: 4 }), logBtn(36, { margin: { leading: -4, bottom: -4 } })),
      VStack({ align: "leading", spacing: 6, width: 124, maxHeight: "infinity" }, second(short, 13, LEFT), Spacer({ minLength: 0 }), strip(124, 34, true), second(weekLine, 13)));

    const xl = f === "extraLarge", topH = xl ? 150 : 86, n = xl ? 5 : 4, rh = Math.floor((ctx.height - 40 - topH - 8 - 24) / n);
    const prio = s.prioText || "Set them with the Basketball Director";
    const pair = (a, b) => VStack({ align: "leading", spacing: 4, height: rh, maxWidth: "infinity", frameAlign: "leading" }, t(a, 13, "semibold", LEFT), second(b, 13, LEFT));
    const when = r => (isNaN(dayOf(r.day)) ? "" : sayDay(dayOf(r.day), ctx.locale, { weekday: "short", month: "short", day: "numeric" })) + " · " + hm(r.mins) + (r.made ? " · " + r.made + " makes" : "");
    const rows = [pair("Today: " + st.line, fresh && s.focus ? "Focus: " + s.focus : st.word), pair("Priorities", prio), ...s.recent.map(r => pair(r.title, when(r)))];
    const top = HStack({ spacing: 12, align: "top", height: topH, maxWidth: "infinity" },
      VStack({ align: "leading", spacing: 2, ...LEFT, maxHeight: "infinity" }, second("Training today", 15), word(28), Spacer({ minLength: 0 }), logBtn(32, { margin: { leading: -4 } })),
      VStack({ align: "trailing", spacing: 4, width: xl ? 150 : 124 }, strip(xl ? 150 : 124, xl ? 80 : 30, true), second(weekLine, 13), second(asOf, 13, { fixedSize: true })));
    return VStack(root, top, Spacer({ minLength: 8, maxHeight: 8 }), List({ id: "rows", spacing: 0 }, rows));
  },
};
