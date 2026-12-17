// Habits: today's habits from THE HUB with a check for each, a gold ring of how many are done, and each habit's last 7 days as dots.
// The Hub keeps the habits: a tap opens the Hub's habits to check one off, and the widget shows it after the next update (twice a day).
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62", OPEN_URL = HUB + "#hub-habits";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0F1115", "#0B0C0F"), INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA8C", GOLD = "#E0B44C";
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
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const txt = v => (typeof v === "string" ? v.trim() : "");
const mark = v => (v === 1 || v === true ? 1 : v === 0 || v === false ? 0 : null);

widget = {
  layout: 2,
  initialState: { at: 0, day: "", habits: [] },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null) || {}, s = ctx.state, at = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at; s.day = txt(d.day);
    s.habits = (Array.isArray(d.habits) ? d.habits : []).filter(x => x && txt(x.name)).slice(0, 16).map(x => ({ name: txt(x.name), today: mark(x.today), week: (Array.isArray(x.week) ? x.week : []).slice(0, 7).map(mark) }));
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), fresh = s.day && dayOf(s.day) === today, old = s.at > 0 && ctx.now - s.at > 20 * 3600000;
    // on a new day before the next update, nothing of today is checked yet, and yesterday moves into the dots
    const H = s.habits.map(h => fresh ? h : { ...h, today: 0, week: [...h.week.slice(1), 0] });
    const total = H.length, done = H.filter(h => h.today === 1).length;
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    const ring = (d, lw, font) => Link(OPEN_URL, ZStack({ width: d, height: d, label: "Habits done today" },
      Path({ d: [["A", 0.5, 0.5, 0.5 - lw / 2 / d, 0, 360]], stroke: { color: GOLD, opacity: 0.18 }, lineWidth: lw, width: d, height: d }),
      done > 0 ? Path({ d: [["A", 0.5, 0.5, 0.5 - lw / 2 / d, -90, -90 + 360 * Math.min(0.999, done / Math.max(1, total))]], stroke: GOLD, lineWidth: lw, lineCap: "round", width: d, height: d }) : null,
      t(total ? done + "/" + total : "–", font, "bold", { accentable: true, minScale: 0.8 })));
    const check = h => Icon(h.today === 1 ? "check-circle" : h.today === 0 ? "circle" : "lightning", { font: 17, style: h.today === 1 ? "fill" : "regular", color: h.today === 1 ? GOLD : MUTED,
      label: h.today === 1 ? "Done" : h.today === 0 ? "Not done yet" : "Tracked by the Hub" });
    const dots = h => Dots({ data: Array.from({ length: 7 }, (_, i) => h.week[i] ?? null), columns: 7, gap: 0.45, color: GOLD, empty: { color: INK, opacity: 0.14 }, today: 6, width: 84, height: 12, label: "Last 7 days" });
    const row = (h, ht, withDots) => HStack({ spacing: 10, height: ht, maxWidth: "infinity" }, check(h), t(h.name, 13, h.today === 1 ? "regular" : "semibold", { color: h.today === 1 ? GRAY : INK, lineLimit: withDots ? 1 : 2, ...LEFT }), withDots ? dots(h) : null);
    const empty = second(!s.at ? "Fills in at the next update" : "No habits in the Hub yet", 13, { lineLimit: 2, ...LEFT });
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: GOLD, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const list = (ht, withDots) => total ? List({ id: "habits", spacing: 0 }, H.map(h => row(h, ht, withDots))) : empty;

    if (f === "small") return VStack(root, HStack({ spacing: 10, align: "center", height: 48, maxWidth: "infinity" }, ring(44, 6, 13), VStack({ align: "leading", spacing: 6, ...LEFT }, t("Habits", 15, "semibold"), second(old ? asOf : "today", 13))),
      Spacer({ minLength: 6, maxHeight: 6 }), list(44, false));

    if (f === "medium") return HStack({ ...root, spacing: 16, align: "top" }, VStack({ spacing: 6, width: 100 }, ring(96, 11, 28), second(old ? asOf : "done today", 13, { minScale: 0.85 })),
      VStack({ spacing: 0, maxWidth: "infinity", maxHeight: "infinity" }, list(32.6, false)));

    const xl = f === "extraLarge", topH = xl ? 120 : 84, room = ctx.height - 40 - topH - 8 - 24, n = Math.max(6, Math.floor(room / (xl ? 32 : 34))), rh = room / n;
    const top = HStack({ spacing: 16, align: "center", height: topH, maxWidth: "infinity" }, ring(topH, xl ? 13 : 10, xl ? 34 : 28),
      VStack({ align: "leading", spacing: 8, ...LEFT }, t("Habits today", 20, "bold"), second(total ? (done === total ? "All done. Nice work." : (total - done) + " to go today") : "No habits yet", 15, { lineLimit: 2, ...LEFT }), second(asOf, 15)));
    return VStack(root, top, Spacer({ minLength: 8, maxHeight: 8 }), list(rh, true));
  },
};
