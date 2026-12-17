// Body: today's call from THE HUB recovery score (a traffic light), fuel and water vs today's goals, and sore spots to tap.
// The Hub's own bands: 75 or more is a push day, 55 to 74 normal, under 55 light. A spot sore 2 days in a row makes it a light day.
const SPOTS = ["Knees", "Ankles", "Back", "Hips"];
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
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

const P = (light, dark) => ({ light, dark });
const Z = system({ ground: P("#141414", "#0D0D0D"), well: P("#262626", "#1E1E1E"), ink: "#FFFFFF", gray: "#FFFFFFB8", accent: "#2ECC71", muted: "#FFFFFF94" });
const { t, second } = Z, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const SIGNAL = ["Signal: Push", "Signal: Normal", "Signal: Light"];
const SORE_L = { Knees: ["Knees, sore", "Knees, not sore"], Ankles: ["Ankles, sore", "Ankles, not sore"], Back: ["Back, sore", "Back, not sore"], Hips: ["Hips, sore", "Hips, not sore"] };
const LAMPS = [["Push", "#2ECC71"], ["Normal", "#F1C40F"], ["Light", "#E74C3C"]];
const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const fmt = (v, locale) => (v == null ? "–" : new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v));

widget = {
  layout: 2,
  initialState: { at: 0, day: "", recovery: null, kcal: null, kcalGoal: null, protein: null, proteinGoal: null, water: null, waterGoal: null, sore: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  // The iPhone keeps the newest data.json under "data", also with the app closed, and runs load(). Each field can be missing.
  async load(ctx) {
    const d = storage.get("data", null), s = ctx.state, at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at; s.day = d && typeof d.day === "string" ? d.day : "";
    for (const k of ["recovery", "kcal", "kcalGoal", "protein", "proteinGoal", "water", "waterGoal"]) s[k] = d ? num(d[k]) : null;
  },
  leftOut: { small: ["sore"], medium: ["sore"] },
  actions: {
    sore(ctx, a) {
      const k = String(dayOf(ctx.now, ctx.timeZone)), m = ctx.state.sore ?? {}, L = m[k] ?? [];
      m[k] = L.includes(a.spot) ? L.filter(x => x !== a.spot) : [...L, a.spot];
      for (const d of Object.keys(m)) if (+d < +k - 30) delete m[d];
      ctx.state.sore = m;
    },
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), sore = s.sore ?? {}, soreOn = (d, x) => (sore[String(d)] ?? []).includes(x);
    const fresh = s.day && dayOf(s.day) === today, rec = fresh ? s.recovery : null;
    const twice = SPOTS.filter(x => soreOn(today, x) && soreOn(today - 1, x));
    const lamp = rec == null && !twice.length ? -1 : twice.length ? 2 : rec >= 75 ? 0 : rec >= 55 ? 1 : 2;
    const call = lamp < 0 ? "Check in" : LAMPS[lamp][0] + (f === "small" ? "" : " day");
    const why = twice.length ? twice[0] + " sore 2 days" : rec == null ? "No recovery score yet" : "Recovery " + rec;
    const tip = twice.length ? "Swap a session for mobility" : lamp === 0 ? "Go hard today" : lamp === 1 ? "Train as planned" : lamp === 2 ? "Keep it light" : "Log sleep and how you feel";
    // the signal: 3 lamps on a dark plate, the call lit, the others at 22%
    const signal = (w, h) => { const d = Math.min(w - 12, (h - 24) / 3);
      return VStack({ spacing: (h - 12 - 3 * d) / 2, width: w, height: h, padding: { vertical: 6 }, background: Z.well, cornerRadius: w / 2, label: lamp < 0 ? "No call yet" : SIGNAL[lamp] },
        LAMPS.map(([, c], i) => Circle({ fill: i === lamp ? c : { color: c, opacity: 0.22 }, width: d, height: d }))); };
    const tone = lamp < 0 ? Z.ink : LAMPS[lamp][1];
    const fed = fresh ? s : {};
    const STATS = [["Calories", fed.kcal, fed.kcalGoal, "", "#FF9F43"], ["Protein", fed.protein, fed.proteinGoal, " g", "#FF6B8B"], ["Water", fed.water, fed.waterGoal, " oz", "#4DA3FF"]];
    const value = ([, v, g, u]) => fmt(v, ctx.locale) + (g ? " / " + fmt(g, ctx.locale) : "") + u;
    const bar = (v, g, w, c = Z.ink) => ZStack({ align: "leading", width: w, height: 6 }, Capsule({ fill: { color: "#FFFFFF", opacity: 0.15 }, width: w, height: 6 }),
      v > 0 && g > 0 ? Capsule({ fill: c, width: Math.max(6, Math.min(1, v / g) * w), height: 6 }) : null);
    const stat = (r, font, w, short) => VStack({ align: "leading", spacing: 6, maxWidth: "infinity" }, HStack({ spacing: 8, maxWidth: "infinity" }, second(r[0], font, { fixedSize: true }), Spacer({ minLength: 0 }), t(short ? fmt(r[1], ctx.locale) + r[3] : value(r), font, "semibold", { monospacedDigit: true, fixedSize: true })), bar(r[1], r[2], w, r[4]));
    const old = s.at && ctx.now - s.at > 2 * 600 * 60000;
    const when = !s.at ? "" : old ? "from " + sayDay(dayOf(s.at, ctx.timeZone), ctx.locale, { weekday: "short" }) : formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(new Date(s.at));
    const meta = (font, lead = "Body") => second(f === "small" || f === "medium" ? (when ? when.replace(/^from/, "From") : lead) : lead + (when ? " · " + when : ""), font);
    const age = null;
    const root = { ...Z.root, align: "leading", spacing: 0 };

    if (f === "small") return HStack({ ...root, spacing: 12, align: "center" }, signal(30, 122),
      VStack({ align: "leading", spacing: 4, maxHeight: "infinity", ...LEFT }, meta(15), t(call, 17, "bold", { color: tone, accentable: true, minScale: 0.8 }), second(twice.length ? "Sore 2 days" : rec == null ? "No score" : "Score " + rec, 15),
        Spacer({ minLength: 0 }), second("Water", 15), t(fmt(fed.water, ctx.locale) + (fed.waterGoal ? " / " + fmt(fed.waterGoal, ctx.locale) : "") + " oz", 15, "semibold", { monospacedDigit: true, minScale: 0.8 })));
    if (f === "medium") return HStack({ ...root, spacing: 14, align: "top" }, signal(34, 122),
      VStack({ align: "leading", spacing: 6, width: 104, maxHeight: "infinity" }, meta(15), t(call, 20, "bold", { color: tone, accentable: true, minScale: 0.8, lineLimit: 2 }), second(why, 15, { lineLimit: 2, minScale: 0.85 }), Spacer({ minLength: 0 })),
      VStack({ align: "leading", spacing: 10, maxWidth: "infinity", maxHeight: "infinity" }, STATS.map(r => stat(r, 13, ctx.width - 40 - 34 - 104 - 28, true))));

    const W = ctx.width - 40;
    const chips = HStack({ spacing: 8, maxWidth: "infinity" }, SPOTS.map(x => { const on = soreOn(today, x);
      return Button({ action: "sore", args: { spot: x } }, t(x, 13, on ? "bold" : "regular", { height: 36, maxWidth: "infinity", background: on ? "#C0392B" : Z.well, border: { color: on ? "#FFFFFF" : { color: "#FFFFFF", opacity: 0.25 }, width: on ? 2 : 1 }, cornerRadius: 10, label: SORE_L[x][on ? 0 : 1] })); }));
    const top = HStack({ spacing: 16, align: "top", height: 112, maxWidth: "infinity" }, signal(36, 112),
      VStack({ align: "leading", spacing: 4, maxWidth: "infinity", maxHeight: "infinity" }, meta(15, "Body today"), t(call, 34, "bold", { color: tone, accentable: true, minScale: 0.8 }), second(why, 15), Spacer({ minLength: 0 }), t(tip, 15, "semibold", { minScale: 0.85 })));
    const stats = VStack({ spacing: 14, maxWidth: "infinity" }, STATS.map(r => stat(r, 15, W)));
    const soreBlock = VStack({ align: "leading", spacing: 8, maxWidth: "infinity" }, HStack({ maxWidth: "infinity" }, t("Sore today", 15, "semibold"), Spacer({ minLength: 0 }), age), chips);
    if (f === "large") return VStack({ ...root, spacing: 0 }, top, Spacer({ minLength: 12 }), stats, Spacer({ minLength: 12 }), soreBlock);

    // extraLarge: the last 7 days of sore spots, a row for each spot
    const days = Array.from({ length: 7 }, (_, i) => today - 6 + i);
    const grid = VStack({ align: "leading", spacing: 8, maxWidth: "infinity" }, t("Sore spots, last 7 days", 15, "semibold"),
      HStack({ spacing: 0, maxWidth: "infinity" }, Spacer({ minLength: 64, maxWidth: 64 }), days.map(d => t(sayDay(d, ctx.locale, { weekday: "narrow" }), 13, "semibold", { color: d === today ? Z.ink : Z.muted, maxWidth: "infinity" }))),
      SPOTS.map(x => HStack({ spacing: 0, height: 22, maxWidth: "infinity" }, second(x, 13, { width: 64, frameAlign: "leading" }),
        days.map(d => ZStack({ maxWidth: "infinity" }, Circle({ fill: soreOn(d, x) ? "#E74C3C" : { color: "#FFFFFF", opacity: 0.12 }, width: 14, height: 14, label: SORE_L[x][soreOn(d, x) ? 0 : 1] }))))));
    return VStack({ ...root, spacing: 0 }, top, Spacer({ minLength: 12 }), stats, Spacer({ minLength: 12 }), soreBlock, Spacer({ minLength: 12 }), grid);
  },
};
