// Rings: sleep, recovery and strain as three rings. Sleep and recovery come from Recovery Lens and the day check-in in THE HUB;
// recovery shows only when today has a real score. Strain is an estimate from logged training (minutes x effort) on a 0 to 21 scale.
// A scheduled task writes data.json twice a day. Taps open Recovery in the Hub.
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62", OPEN_URL = HUB + "#hub-recov";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0B0C0F", "#08090B"), INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA8C";
const SLEEP = "#5AA9FF", STRAIN = "#FF9F43", REC = s => (s >= 67 ? "#3DDC84" : s >= 34 ? "#F5C542" : "#FF5A5A");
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
const sayDay = (day, locale, options = { weekday: "short" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const txt = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const hm = m => (m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min");

widget = {
  layout: 2,
  initialState: { at: 0, day: "", sleepH: null, sleepGoal: null, sleepDay: "", rec: null, lastRec: null, lastRecDay: "", call: "", strain: null, strainDay: "", load: null, sessText: "", tip: "" },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null) || {}, s = ctx.state, at = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    for (const k of ["sleepH", "sleepGoal", "rec", "lastRec", "strain", "load"]) s[k] = num(d[k]);
    for (const k of ["day", "sleepDay", "lastRecDay", "call", "strainDay", "tip"]) s[k] = txt(d[k]);
    s.sessText = (Array.isArray(d.sessions) ? d.sessions : []).filter(x => x && txt(x.title)).slice(0, 3).map(x => txt(x.title) + (num(x.mins) ? " " + hm(num(x.mins)) : "")).join(" · ");
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), fresh = s.day && dayOf(s.day) === today, old = s.at > 0 && ctx.now - s.at > 20 * 3600000;
    const rec = fresh ? s.rec : null, goal = s.sleepGoal || 9;
    const sleepV = s.sleepH != null ? Math.round(s.sleepH * 10) / 10 : null, strainV = s.strain != null ? Math.round(s.strain * 10) / 10 : null;
    const dayWord = v => { const n = dayOf(v); return isNaN(n) ? "" : n === today ? "today" : n === today - 1 ? "last night" : sayDay(n, ctx.locale); };
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    const M = [
      { name: "Sleep", color: SLEEP, frac: sleepV != null ? sleepV / goal : 0, value: sleepV != null ? sleepV + "h" : "–", unit: "of " + goal + " h", label: "Sleep" },
      { name: "Recovery", color: rec != null ? REC(rec) : REC(s.lastRec ?? 50), frac: rec != null ? rec / 100 : 0, value: rec != null ? rec + "%" : "–", unit: rec != null ? "today" : "check in", label: "Recovery" },
      { name: "Strain", color: STRAIN, frac: strainV != null ? strainV / 21 : 0, value: strainV != null ? String(strainV) : "–", unit: "est.", label: "Strain" },
    ];
    // one ring: a track at 18% of its own color, the value as a thick round arc
    const R = (d, lw) => 0.5 - lw / 2 / d;
    const ring = (m, d, lw) => [Path({ d: [["A", 0.5, 0.5, R(d, lw), 0, 360]], stroke: { color: m.color, opacity: 0.18 }, lineWidth: lw, width: d, height: d }),
      m.frac > 0 ? Path({ d: [["A", 0.5, 0.5, R(d, lw), -90, -90 + 360 * Math.min(0.999, Math.max(0.02, m.frac))]], stroke: m.color, lineWidth: lw, lineCap: "round", width: d, height: d }) : null];
    const dial = (m, d, lw, font) => ZStack({ width: d, height: d, label: m.label }, ring(m, d, lw), t(m.value, font, "bold", { minScale: 0.8, color: m.value === "–" ? MUTED : INK }));
    // nested: sleep outside, recovery in the middle, strain inside
    const nest = (d, lw, gap) => ZStack({ width: d, height: d, label: "Sleep, recovery and strain rings" }, M.map((m, i) => ZStack({ width: d - i * 2 * (lw + gap), height: d - i * 2 * (lw + gap) }, ring(m, d - i * 2 * (lw + gap), lw))));
    const legend = (m, font) => HStack({ spacing: 6, maxWidth: "infinity" }, Circle({ fill: m.color, width: 8, height: 8 }), t(m.value, font, "bold", { minScale: 0.85 }), second(m.name, 13, { ...LEFT, minScale: 1 }));
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: SLEEP, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const go = kid => Link(OPEN_URL, kid);

    if (f === "small") return VStack(root, HStack({ spacing: 8, align: "center", maxWidth: "infinity" }, nest(76, 8, 2), VStack({ align: "leading", spacing: 8, width: 38 }, M.map(m => t(m.value, 13, "bold", { color: m.value === "–" ? MUTED : m.color, minScale: 1 })))),
      Spacer({ minLength: 6 }), second(old ? asOf : rec != null ? "Recovery " + rec + "%" : "No check-in yet", 13, { minScale: 1, ...LEFT }));

    if (f === "medium") return VStack(root, HStack({ spacing: 0, maxWidth: "infinity" }, M.map(m => VStack({ spacing: 6, maxWidth: "infinity" }, go(dial(m, 76, 9, 20)), second(m.name, 13)))),
      Spacer({ minLength: 4 }), second(old ? asOf : rec == null && s.lastRec != null ? "No check-in yet · last recovery " + s.lastRec + "%" : asOf, 13, { maxWidth: "infinity", textAlign: "center" }));

    const xl = f === "extraLarge";
    const row = (m, title, line) => HStack({ spacing: 12, maxWidth: "infinity" }, Circle({ fill: m.color, width: 10, height: 10 }), VStack({ align: "leading", spacing: 8, ...LEFT }, t(title, 15, "semibold", LEFT), second(line, 13, { lineLimit: xl ? 3 : 1, ...LEFT })));
    const big = xl ? 170 : 108;
    return VStack(root,
      HStack({ spacing: 16, align: "center", maxWidth: "infinity" }, go(nest(big, xl ? 18 : 12, 3)), VStack({ align: "leading", spacing: xl ? 14 : 8, maxWidth: "infinity" }, M.map(m => xl ? VStack({ align: "leading", spacing: 2 }, t(m.value, 28, "bold", { color: m.value === "–" ? MUTED : m.color }), second(m.name, 15)) : HStack({ spacing: 8, align: "firstTextBaseline", maxWidth: "infinity" }, t(m.value, 20, "bold", { color: m.value === "–" ? MUTED : m.color, width: 52, frameAlign: "leading" }), second(m.name, 15, LEFT))))),
      Spacer({ minLength: 10, maxHeight: xl ? 28 : 12 }),
      row(M[0], sleepV != null ? sleepV + " h of " + goal + " h" : "No sleep logged", s.sleepDay ? "Logged for " + dayWord(s.sleepDay) : "Log sleep in Recovery Lens"), Spacer({ minLength: 8, maxHeight: 10 }),
      row(M[1], rec != null ? "Recovery " + rec + "%" + (s.call ? ", " + s.call.toLowerCase() + " day" : "") : "No check-in yet today", rec == null && s.lastRec != null ? "Last score " + s.lastRec + "%, " + dayWord(s.lastRecDay) : "From Recovery Lens"), Spacer({ minLength: 8, maxHeight: 10 }),
      row(M[2], strainV != null ? "Strain " + strainV + " of 21, est." : "No training logged", xl ? s.sessText || "From logged minutes and effort" : "From minutes x effort"),
      Spacer({ minLength: 8 }), xl && s.tip ? second(s.tip, 15, { lineLimit: 2, ...LEFT }) : null, xl && s.tip ? Spacer({ minLength: 10, maxHeight: 10 }) : null, second(asOf, 13, LEFT));
  },
};
