// Hoops today: today's basketball plan from THE HUB with a check for each item that is logged.
// A tap opens the Hub's workouts to log it. The data refreshes twice a day.
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62", OPEN_URL = HUB + "#hub-workouts";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const GROUND = { light: "#0F1115", dark: "#0B0C0F" }, INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA8C", GOLD = "#E0B44C";
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 13, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const DAY = 86400000;
const dayAt = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  const date = new Date(when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const txt = v => (typeof v === "string" ? v.trim() : "");
const mark = v => (v === 1 || v === true ? 1 : 0);

widget = {
  layout: 2,
  initialState: { at: 0, day: "", items: [], streak: null },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null) || {}, s = ctx.state, at = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    s.day = txt(d.day);
    s.items = (Array.isArray(d.items) ? d.items : []).filter(x => x && txt(x.title)).slice(0, 8).map(x => ({ title: txt(x.title), time: txt(x.time), done: mark(x.done) }));
    s.streak = typeof d.streak === "number" ? d.streak : null;
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone);
    const fresh = s.day && dayOf(s.day) === today, old = s.at > 0 && ctx.now - s.at > 20 * 3600000;
    // on a new day before the next update, nothing of today is checked yet
    const H = fresh ? s.items : [];
    const total = H.length, done = H.filter(h => h.done === 1).length;
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    const ring = (d, lw, font) => Link(OPEN_URL, ZStack({ width: d, height: d, label: "Basketball done today" },
      Path({ d: [["A", 0.5, 0.5, 0.5 - lw / 2 / d, 0, 360]], stroke: { color: GOLD, opacity: 0.18 }, lineWidth: lw, width: d, height: d }),
      done > 0 ? Path({ d: [["A", 0.5, 0.5, 0.5 - lw / 2 / d, -90, -90 + 360 * Math.min(0.999, done / Math.max(1, total))]], stroke: GOLD, lineWidth: lw, lineCap: "round", width: d, height: d }) : null,
      t(total ? done + "/" + total : "–", font, "bold", { accentable: true, minScale: 0.7 })));
    const check = h => Icon(h.done === 1 ? "check-circle" : "circle", { font: 17, style: h.done === 1 ? "fill" : "regular", color: h.done === 1 ? GOLD : MUTED,
      label: h.done === 1 ? "Logged" : "Not logged yet" });
    // one font size per row; the time sits at the right edge
    const row = (h, ht, withTime) => HStack({ spacing: 10, height: ht, maxWidth: "infinity" }, check(h),
      t(h.title, 13, h.done === 1 ? "regular" : "semibold", { color: h.done === 1 ? GRAY : INK, minScale: 0.8, ...LEFT }),
      withTime && h.time ? t(h.time, 13, "regular", { color: GRAY, lineLimit: 1, fixedSize: true }) : null);
    const empty = second(!s.at ? "Fills in at the next update" : !fresh ? "Today comes with the next update" : "Nothing planned today: rest up", 13, { lineLimit: 2, ...LEFT });
    const root = { containerBackground: GROUND, tint: GOLD, color: INK, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const list = (ht, id, withTime, gap = 0) => total ? List({ id, spacing: gap }, H.map(h => row(h, ht, withTime))) : empty;
    const age = Text({ date: s.at, style: "relative" }, { font: 13, color: GRAY, lineLimit: 1, minScale: 0.7 });
    const status = old ? asOf : (total ? (done === total ? "All done. Nice work." : (total - done) + " to go") : "Nothing planned");

    if (f === "small") return VStack(root,
      HStack({ spacing: 8, height: 32, maxWidth: "infinity" }, t("Hoops", 15, "semibold"), Spacer({ minLength: 0 }), old && s.at ? age : (total ? t(done + "/" + total, 13, "bold", { color: GOLD, fixedSize: true }) : null)),
      list(Math.floor((ctx.height - 40 - 32) / 3), "hoops-s", false, 0));

    if (f === "medium") return HStack({ ...root, spacing: 16, align: "center" },
      VStack({ spacing: 6, width: 100 }, ring(96, 11, 28), second(status, 13, { lineLimit: 2, minScale: 0.8, textAlign: "center" })),
      VStack({ spacing: 0, maxWidth: "infinity", maxHeight: "infinity", align: "leading" }, list(40, "hoops-m", true)));

    const xl = f === "extraLarge", topH = xl ? 120 : 84, streakH = 64;
    const room = ctx.height - 40 - topH - 8 - streakH - 8, rh = total ? xl ? Math.max(44, room / total) : Math.min(60, Math.max(44, room / total)) : 0;
    const top = HStack({ spacing: 16, align: "center", height: topH, maxWidth: "infinity" }, ring(topH, xl ? 13 : 10, xl ? 34 : 28),
      VStack({ align: "leading", spacing: 6, ...LEFT }, t("Basketball", 20, "bold", { minScale: 0.8, ...LEFT }), second(status, 15, { lineLimit: 2, minScale: 0.8, ...LEFT }), old && s.at ? age : second(asOf, 13, { ...LEFT })));
    const streak = HStack({ spacing: 12, height: streakH, maxWidth: "infinity", padding: { horizontal: 14 }, background: { color: GOLD, opacity: 0.12 }, cornerRadius: 14 },
      t(s.streak != null ? s.streak : "–", 28, "bold", { accentable: true, minScale: 0.7 }),
      second(s.streak != null ? "training days in a row" : "Streak fills in at the next update", 15, { lineLimit: 2, minScale: 0.8, ...LEFT }));
    return VStack(root, top, Spacer({ minLength: 8, maxHeight: 8 }), list(rh, "hoops-l", true), Spacer({ minLength: 8, maxHeight: 8 }), streak);
  },
};
