// School Dashboard: the next deadline on a tear-off day, tests and deadlines to come, the most important task, and what is overdue.
// Data comes from THE HUB (Student Lens items and school tasks) once a day; a scheduled task writes data.json. Taps open Student Lens.
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62", SL_URL = HUB + "#student";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0F1115", "#0B0C0F"), WELL = P("#1C1F27", "#16181E"), INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA94", GOLD = "#E0B44C", DARK = "#16120A", LATE = "#FF8A7A";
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
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const txt = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const items = (v, n) => (Array.isArray(v) ? v : []).filter(x => x && txt(x.title)).slice(0, n).map(x => ({ title: txt(x.title), cls: txt(x.cls), due: txt(x.due), kind: txt(x.kind) }));

widget = {
  layout: 2,
  initialState: { at: 0, day: "", top: "", topWhy: "", upcoming: [], overdue: [], overdueCount: 0 },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null) || {}, s = ctx.state, at = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at; s.day = txt(d.day); s.top = txt(d.top); s.topWhy = txt(d.topWhy);
    s.upcoming = items(d.upcoming, 8); s.overdue = items(d.overdue, 8); s.overdueCount = num(d.overdueCount) ?? s.overdue.length;
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), old = s.at > 0 && ctx.now - s.at > 2 * DAY;
    // a due date that has passed since the update moves to overdue, so the widget stays right between updates
    const up = s.upcoming.filter(x => !(dayOf(x.due) < today)), late = [...s.upcoming.filter(x => dayOf(x.due) < today), ...s.overdue];
    const lateN = Math.max(late.length, s.overdueCount + (s.upcoming.length - up.length));
    const next = up[0], nd = next ? dayOf(next.due) : NaN, tests = up.filter(x => x.kind === "test");
    const when = d => { const n = dayOf(d) - today; return isNaN(n) ? "" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 0 ? count(-n, "day") + " late" : n < 7 ? sayDay(dayOf(d), ctx.locale, { weekday: "long" }) : sayDay(dayOf(d), ctx.locale, { month: "short", day: "numeric" }); };
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    // the tear-off page: a gold band with the weekday, the day number big; empty page with a check when nothing is due
    const page = (w, h) => VStack({ spacing: 0, width: w, height: h, background: WELL, cornerRadius: 12, label: next ? "Next due date" : "Nothing due" },
      t(next ? sayDay(nd, ctx.locale, { weekday: "short" }) : "Free", 13, "bold", { color: DARK, maxWidth: "infinity", height: Math.round(h * 0.3), background: GOLD, textAlign: "center" }),
      next ? t(String(partsOf(nd).n), h > 66 ? 34 : 28, "bold", { maxHeight: "infinity", accentable: true }) : Icon("check", { font: 20, weight: "bold", color: GOLD, maxHeight: "infinity", label: "Nothing due" }));
    const lens = (side) => Link(SL_URL, Icon("book-open", { font: 17, color: INK, label: "Open Student Lens", width: side, height: side, border: { color: { color: INK, opacity: 0.25 }, width: 1 }, clip: "circle" }));
    const title = next ? next.title : !s.at ? "No data yet" : "Nothing due";
    const sub = old ? asOf : next ? [when(next.due), next.cls].filter(Boolean).join(" · ") : lateN ? count(lateN, "late item") : "All caught up";
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: GOLD, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const row = (a, b, h, isLate) => VStack({ align: "leading", spacing: 4, height: h, maxWidth: "infinity", frameAlign: "leading" }, t(a, 13, "semibold", LEFT), second(b, 13, { color: isLate ? LATE : GRAY, ...LEFT }));
    const line = x => [x.kind === "test" ? "Test" : "", when(x.due), x.cls].filter(Boolean).join(" · ");
    const rowsOf = h => [s.top ? row(s.top, "Most important" + (s.topWhy ? " · " + s.topWhy : ""), h, false) : null, ...up.map(x => row(x.title, line(x), h, false)), ...late.map(x => row(x.title, line(x), h, true))].filter(Boolean);
    const head = old ? asOf : lateN ? count(lateN, "late item") : tests.length ? count(tests.length, "test") + " ahead" : "Coming up";
    const header = Header({ height: 32 }, t(head, 15, "semibold", { color: lateN && !old ? LATE : GOLD, maxWidth: "infinity", frameAlign: "leading", minScale: 0.87 }));

    if (f === "small") return VStack(root, HStack({ spacing: 8, align: "top", maxWidth: "infinity" }, page(48, 54), Spacer({ minLength: 0 }), lens(32)),
      Spacer({ minLength: 6, maxHeight: 6 }), List({ id: "rows", spacing: 0 }, [old ? asOf : null, s.top || null, ...up.map(x => x.title)].filter(Boolean).map(a => t(a, 13, "semibold", { lineLimit: 2, height: 38, frameAlign: "topLeading", ...LEFT })).concat(late.map(x => t(x.title, 13, "semibold", { lineLimit: 2, color: LATE, height: 38, frameAlign: "topLeading", ...LEFT })))));

    if (f === "medium") return HStack({ ...root, spacing: 14, align: "top" }, VStack({ spacing: 8 }, page(72, 80), lens(32)),
      VStack({ align: "leading", spacing: 0, maxWidth: "infinity", maxHeight: "infinity" }, List({ id: "rows", spacing: 0 }, header, rowsOf(41))));

    const topH = 72, room = ctx.height - 40 - topH - 8 - 32, n = Math.max(4, Math.floor(room / (f === "extraLarge" ? 56 : 50))), rh = room / n;
    const top = HStack({ spacing: 14, align: "top", height: topH, maxWidth: "infinity" }, page(64, 72),
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity", maxHeight: "infinity" }, second(old ? asOf : next ? "Next due · " + when(next.due) : "Next due", 15, { minScale: 0.87, ...LEFT }), t(title, 17, "bold", { lineLimit: 2, ...LEFT })),
      lens(32));
    return VStack(root, top, Spacer({ minLength: 8, maxHeight: 8 }), List({ id: "rows", spacing: 0 }, header, rowsOf(rh)));
  },
};
