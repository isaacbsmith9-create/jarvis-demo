// Recovery & Readiness: the call for today only from a real Recovery Lens score, sleep, load, recovery work, fatigue and suggestions.
// Data comes from THE HUB once a day (a scheduled task writes data.json). Nothing here is measured by the widget, and nothing is made up:
// with no check-in today there is no score and no call, only the last score with its day.
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62", OPEN_URL = HUB + "#hub-recov";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0F1115", "#0B0C0F"), INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA94", GOLD = "#E0B44C";
const CALLS = { Push: "#3DDC84", Normal: "#E0B44C", Light: "#FF6B5A" };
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
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const txt = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const hm = m => (m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min");
const list = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);

widget = {
  layout: 2,
  initialState: { at: 0, day: "", score: null, scoreDay: "", lastScore: null, call: "", intensity: "", basis: "", sleepH: null, sleepDay: "", sleepGoal: null, load7: null, loadAvg: null, streak: null, fatigue: [], recovery: [], watchText: "", tipText: "" },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null) || {}, s = ctx.state, at = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at; s.day = txt(d.day);
    for (const k of ["score", "lastScore", "sleepH", "sleepGoal", "load7", "loadAvg", "streak"]) s[k] = num(d[k]);
    for (const k of ["scoreDay", "call", "intensity", "basis", "sleepDay"]) s[k] = txt(d[k]);
    s.fatigue = list(d.fatigue, 7).filter(x => x && num(x.v) != null).map(x => ({ day: txt(x.day), v: num(x.v) }));
    s.recovery = list(d.recovery, 4).filter(x => x && txt(x.title)).map(x => ({ day: txt(x.day), title: txt(x.title), mins: num(x.mins) ?? 0 }));
    s.watchText = list(d.watch, 2).map(txt).filter(Boolean).join(" · "); s.tipText = list(d.tips, 3).map(txt).filter(Boolean).join(" · ");
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), fresh = s.day && dayOf(s.day) === today, old = s.at > 0 && ctx.now - s.at > 2 * DAY;
    const scoreToday = fresh && s.score != null && s.scoreDay && dayOf(s.scoreDay) === today ? s.score : null;
    const call = scoreToday != null && CALLS[s.call] ? s.call : "";
    const tone = call ? CALLS[call] : GOLD;
    const day = v => (isNaN(dayOf(v)) ? "" : dayOf(v) === today ? "today" : dayOf(v) === today - 1 ? "yesterday" : sayDay(dayOf(v), ctx.locale, { weekday: "short" }));
    const word = !s.at ? "No data yet" : call ? call + " day" : "Check in";
    const scoreLine = scoreToday != null ? "Readiness " + scoreToday : s.lastScore != null && s.scoreDay ? "Last score " + s.lastScore + ", " + day(s.scoreDay) : "No readiness score yet";
    const sleep = s.sleepH != null ? (Math.round(s.sleepH * 10) / 10) + " h" + (s.sleepGoal ? " of " + s.sleepGoal : "") : "–";
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    // the readiness ring: a track at 15%, the score in the call's color; empty with no score today
    const ring = (d, lw) => ZStack({ width: d, height: d, label: scoreToday != null ? "Readiness today" : "Last readiness score, faded" },
      Circle({ stroke: { color: INK, opacity: 0.15 }, lineWidth: lw, width: d - lw, height: d - lw }),
      scoreToday != null ? Circle({ trim: [0, Math.min(1, scoreToday / 100)], stroke: tone, lineWidth: lw, lineCap: "round", rotation: -90, width: d - lw, height: d - lw })
        : s.lastScore != null ? Circle({ trim: [0, Math.min(1, s.lastScore / 100)], stroke: { color: GOLD, opacity: 0.35 }, lineWidth: lw, lineCap: "round", rotation: -90, width: d - lw, height: d - lw }) : null,
      t(scoreToday != null ? String(scoreToday) : s.lastScore != null ? String(s.lastScore) : "–", d >= 64 ? 28 : 20, "bold", { color: scoreToday != null ? INK : MUTED }));
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: GOLD, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const callText = (font) => t(word, font, "bold", { color: call ? tone : INK, accentable: true, minScale: 0.7, ...LEFT });

    const go = (kid, label) => Link(OPEN_URL, ZStack({ label }, kid));
    const xl = f === "extraLarge", small = f === "small", medium = f === "medium";
    const pair = (a, b, h) => VStack({ align: "leading", spacing: 4, height: h, maxWidth: "infinity", frameAlign: "topLeading" }, t(a, 13, "semibold", LEFT), second(b, 13, { lineLimit: 2, ...LEFT }));
    const usual = s.load7 != null && s.loadAvg ? (s.load7 > s.loadAvg * 1.3 ? "well above usual" : s.load7 < s.loadAvg * 0.7 ? "below usual" : "about usual") : "";
    const fat = s.fatigue.length ? s.fatigue.map(x => x.v).join(" · ") + " (1 low, 5 high)" : "";
    const rowsOf = h => [
      old ? pair(asOf, "No new data", h) : null,
      pair(s.intensity || "No call yet", s.basis ? s.basis.charAt(0).toUpperCase() + s.basis.slice(1) : "Check in first", h),
      pair(scoreToday != null ? "Readiness " + scoreToday : s.lastScore != null ? "Last score " + s.lastScore : "No score yet", scoreToday != null ? "Recovery Lens, today" : s.scoreDay ? "Recovery Lens, " + day(s.scoreDay) : "Check in on Recovery Lens", h),
      pair(s.sleepH != null ? (Math.round(s.sleepH * 10) / 10) + " h sleep" : "No sleep logged", s.sleepGoal ? "Goal " + s.sleepGoal + " h" : "Last night", h),
      pair(s.load7 != null ? hm(s.load7) : "No load yet", "In 7 days" + (usual ? ", " + usual : ""), h),
      s.streak ? pair(s.streak + " days in a row", "Training streak", h) : null,
      s.watchText ? pair("Watch", s.watchText, h) : null,
      s.tipText ? pair("Suggestions", s.tipText, h) : null,
      pair("Recovery work", s.recovery.length ? s.recovery.slice(0, 2).map(r => r.title.split(" (")[0] + " " + hm(r.mins) + ", " + day(r.day)).join(" · ") : "None in the last 2 weeks", h),
      fat ? pair("Fatigue check-ins", fat, h) : null,
    ].filter(Boolean);
    const ctxLine = s.intensity ? s.intensity + " intensity" : s.sleepH != null ? (Math.round(s.sleepH * 10) / 10) + " h sleep" : "Check in first";
    if (small) return VStack(root, HStack({ spacing: 8, align: "top", maxWidth: "infinity" }, second(old ? asOf : "Today", 15, { minScale: 0.87, ...LEFT }), go(ring(52, 6), "Open Recovery")),
      Spacer({ minLength: 4 }), callText(28), second(ctxLine, 15, { minScale: 0.87, ...LEFT }));
    if (medium) return HStack({ ...root, spacing: 16, align: "center" }, go(ring(100, 11), "Open Recovery"),
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity" }, second(old ? asOf : "Readiness today", 15, { minScale: 0.87, ...LEFT }), callText(28), Spacer({ minLength: 4, maxHeight: 4 }), second(ctxLine, 15, { minScale: 0.87, ...LEFT })));
    const topH = 64, n = Math.max(4, Math.floor((ctx.height - 40 - topH - 8 - 24) / 55)), rh = (ctx.height - 40 - topH - 8 - 24) / n;
    const top = HStack({ spacing: 16, align: "center", height: topH, maxWidth: "infinity" }, go(ring(64, 8), "Open Recovery"),
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity" }, callText(28), second(asOf, 15, LEFT)));
    return VStack(root, top, Spacer({ minLength: 8, maxHeight: 8 }), List({ id: "rows", spacing: 0 }, rowsOf(rh)));
  },
};
