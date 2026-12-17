const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const { t, second, box, root, well, ink, gray, accent, muted } = system({ ground: { light: "#FFD157", dark: "#1C1710" }, well: { light: "#FFC13A", dark: "#2E2514" }, ink: { light: "#2A1C00", dark: "#FFF3D0" }, gray: { light: "#2A1C00B3", dark: "#FFF3D0B3" }, accent: { light: "#2A1C00", dark: "#FFC93C" }, muted: { light: "#2A1C00B0", dark: "#FFF3D082" } });
const DAY = 86400000, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62";
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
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
const text = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) ? v : null);

// words for the score, the day and the time
const verdict = r => (r == null ? "Check in first" : r >= 80 ? "Ready to go" : r >= 60 ? "Train smart" : "Go easy");
const when = (ctx, e) => { const d = dayOf(e.day, ctx.timeZone) - dayOf(ctx.now, ctx.timeZone); return d === 0 ? "Today" : d === 1 ? "Tomorrow" : isNaN(d) ? "" : sayDay(dayOf(e.day, ctx.timeZone), ctx.locale, { weekday: "short" }); };
const clock = (ctx, e) => { if (!/^\d{1,2}:\d{2}$/.test(e.time)) return "All day"; const [h, m] = e.time.split(":").map(Number); return formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours !== 24, timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, h, m))); };

widget = {
  layout: 2,
  initialState: { at: 0, day: "", rec: null, makes: 0, water: 0, hd: 0, ht: 0, up: [] }, refreshMinutes: 720,
  async load(ctx) {
    const d = storage.get("data", null), s = ctx.state, at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at; s.day = d ? text(d.day) : "";
    s.rec = d ? num(d.recovery) : null; s.makes = d ? num(d.makes) ?? 0 : 0; s.water = d ? num(d.water) ?? 0 : 0; s.hd = d ? num(d.habitsDone) ?? 0 : 0; s.ht = d ? num(d.habitsTotal) ?? 0 : 0;
    s.up = (d && Array.isArray(d.upcoming) ? d.upcoming : []).filter(e => e && text(e.title)).slice(0, 12).map(e => ({ day: text(e.day), time: text(e.time), title: text(e.title) }));
  },
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const s = ctx.state, f = ctx.family, small = f === "small", tall = f === "large" || f === "extraLarge", zone = ctx.timeZone;
    const today = dayOf(ctx.now, zone), stale = s.at > 0 && (s.day ? dayOf(s.day, zone) : NaN) !== today;
    const up = s.up.filter(e => !(dayOf(e.day, zone) < today)), next = up[0];
    const rec = stale ? null : s.rec, hero = rec == null ? "—" : rec + "%";
    const base = { ...root, spacing: 0, align: "leading" };
    // under the number: the verdict, or the age of the data when runs were missed
    const note = (z) => stale ? second("From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)), z, LEFT) : t(s.at === 0 ? "No data yet" : verdict(rec), z, "semibold", LEFT);
    const head = HStack({ spacing: 6 }, Icon("basketball", { font: 17, style: "fill", color: accent }), second("Recovery", 15));
    const big = z => t(hero, z, "bold", { minScale: 0.7, color: accent, contentTransition: "numericText", accentable: true, privacy: true });
    // the scoreboard sign: the recovery number on its panel
    const sign = (h, w, z = 48, words = true) => box({ height: h, width: w, spacing: 2, padding: { horizontal: 12, vertical: 10 }, cornerRadius: "concentric" }, head, Spacer({ minLength: 0 }), big(z), words ? note(15) : null);
    const stat = (name, value, z) => HStack({ spacing: 8, ...LEFT }, second(name, z), Spacer({ minLength: 4 }), t(value, z, "semibold", { monospacedDigit: true }));
    const stats = z => [stat("Makes", String(s.makes), z), stat("Water", s.water + " oz", z), stat("Habits", s.ht ? s.hd + " of " + s.ht : "—", z)];
    if (small) return VStack({ ...base, spacing: 4 }, head, big(34), Spacer({ minLength: 0 }),
      stale ? note(13) : null, next ? [stale ? null : second(when(ctx, next) + " " + clock(ctx, next), 13, LEFT), t(next.title, 13, "semibold", { lineLimit: 2, minScale: 0.7, ...LEFT })] : second(stale ? "Old data" : "Nothing scheduled", 13, LEFT));
    if (!tall) return HStack({ ...base, spacing: 16, align: "center" }, sign(122, 132),
      VStack({ spacing: 6, align: "leading", ...LEFT }, stats(13), Spacer({ minLength: 4 }), second(next ? "Next · " + when(ctx, next) + " " + clock(ctx, next) : "Next", 13, LEFT), t(next ? next.title : "Nothing scheduled", 13, "semibold", { minScale: 0.7, ...LEFT })));
    // large and extra large: sign and stats, then what comes next
    const room = ctx.height - 40 - 82 - 12 - 32, n = Math.max(1, Math.floor(room / 48)), rh = room / n;
    const top = HStack({ spacing: 16, height: 82 }, sign(82, 132, 34, false), VStack({ spacing: 5, align: "leading", ...LEFT }, note(13), stats(13)));
    const row = e => HStack({ spacing: 12, height: rh, ...LEFT }, t(clock(ctx, e), 13, "semibold", { width: 64, color: accent, monospacedDigit: true }), t(e.title, 13, "regular", { lineLimit: 2, ...LEFT }), second(when(ctx, e), 13, { fixedSize: true }));
    return VStack({ ...base }, top, up.length ? List({ id: "up", spacing: 0, padding: { top: 12 } }, Header({ height: 32 }, t("Coming up", 17, "semibold", { minScale: 0.9, ...LEFT })), up.map(row))
      : VStack({ spacing: 6, ...FULL, padding: { top: 16 }, frameAlign: "topLeading", align: "leading" }, t("Coming up", 17, "semibold"), second(s.at ? "Nothing on the calendar" : "Your calendar shows here", 15)));
  },
};
