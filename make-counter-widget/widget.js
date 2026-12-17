// Make counter for break camp: tap +10 makes or +10 misses as you shoot. The ball rack shows each tap of 10 shots: orange made, pale missed.
const GOAL = 500, STEP = 10;
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const P = (light, dark) => ({ light, dark });
const ORANGE = "#FF8A2A", BALL_INK = "#1A120C";
const Z = system({ ground: P("#1A120C", "#120C08"), well: P("#2A1D14", "#22170F"), ink: "#FFF4EA", gray: "#FFF4EABF", accent: ORANGE, muted: "#FFF4EA99" });
const { t, second } = Z, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const key = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const fmt = (n, locale) => new Intl.NumberFormat(locale).format(n);

widget = {
  layout: 2,
  initialState: { day: "", m: 0, s: 0, last: null, log: {}, taps: [] }, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    shot(ctx, a) {
      const st = ctx.state, k = key(ctx.now, ctx.timeZone);
      if (st.day !== k) { st.day = k; st.m = 0; st.s = 0; st.last = null; st.taps = []; }
      const dm = a.made ? STEP : 0; st.m += dm; st.s += STEP; st.last = { m: dm, s: STEP }; st.taps = [...(st.taps ?? []), a.made ? 1 : 0].slice(-200);
      st.log = Object.fromEntries([...Object.entries(st.log ?? {}).filter(([d]) => d !== k).slice(-34), [k, { m: st.m, s: st.s }]]);
    },
    undo(ctx) {
      const st = ctx.state, k = key(ctx.now, ctx.timeZone); if (st.day !== k || !st.last) return;
      st.m = Math.max(0, st.m - st.last.m); st.s = Math.max(0, st.s - st.last.s); st.last = null; st.taps = (st.taps ?? []).slice(0, -1); st.log = { ...st.log, [k]: { m: st.m, s: st.s } };
    },
  },
  render(ctx) {
    const f = ctx.family, st = ctx.state, k = key(ctx.now, ctx.timeZone), on = st.day === k, m = on ? st.m : 0, s = on ? st.s : 0, canUndo = on && !!st.last;
    const pct = s ? Math.round(m / s * 100) + "%" : "–", left = Math.max(0, GOAL - m), done = m >= GOAL;
    // the rack: 50 balls in 5 rows of 10, one for each tap of 10 shots: orange made, pale missed (the last 50 taps)
    const taps = on ? (st.taps ?? []).slice(-50) : [];
    const rack = (w) => Dots({ data: Array.from({ length: 50 }, (_, i) => (i < taps.length ? (taps[i] ? ORANGE : "#FFF4EA70") : 0)), columns: 10, gap: 0.22, shape: "circle", color: ORANGE, empty: { color: "#FFF4EA", opacity: 0.12 }, width: w, height: Math.round(w / 2), label: taps.length + " sets of 10 shots, " + taps.filter(x => x).length + " made" });
    const plus = (made, o = {}, word = made ? "+10 makes" : "+10 misses") => Button({ action: "shot", args: { made } }, t(word, 15, "bold", { color: made ? BALL_INK : Z.ink, height: 40, maxWidth: "infinity", background: made ? ORANGE : Z.well, clip: "capsule", ...o }));
    const undo = (side) => Button({ action: "undo", hidden: !canUndo }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, weight: "semibold", color: Z.ink, width: side, height: side, border: { color: "#FFF4EA33", width: 1 }, clip: "circle" }));
    const verdict = done ? "Goal hit" : fmt(left, ctx.locale) + " to go";
    const root = { ...Z.root, align: "leading", spacing: 0 };

    if (f === "small") return VStack(root, second("Makes today", 15), t(fmt(m, ctx.locale), 34, "bold", { accentable: true, contentTransition: "numericText", ...LEFT }),
      second(s ? pct + " of " + fmt(s, ctx.locale) : verdict, 13), Spacer({ minLength: 8 }),
      HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, plus(true, {}, "+10"), undo(40)));

    const head = (font) => VStack({ align: "leading", spacing: 2 }, second("Makes today", 15), t(fmt(m, ctx.locale), font, "bold", { accentable: true, contentTransition: "numericText" }));
    const stats = null && second((s ? pct + " · " + fmt(s, ctx.locale) + " shots · " : "") + verdict, 15, { minScale: 0.87 });
    const buttons = HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, plus(true), plus(false), undo(40));
    if (f === "medium") return VStack(root, HStack({ spacing: 12, align: "top", maxWidth: "infinity" }, VStack({ align: "leading", spacing: 2, maxWidth: "infinity" }, second("Makes · " + pct, 15), t(fmt(m, ctx.locale), 34, "bold", { accentable: true, contentTransition: "numericText" })), rack(124)),
      Spacer({ minLength: 8 }), buttons);

    // the last 7 days as bars on one base line, today in orange
    const now = new Date(ctx.now), day = i => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); const v = i === 0 ? m : (st.log ?? {})[key(d.getTime(), ctx.timeZone)]?.m ?? 0; return { d, v }; };
    const n = f === "extraLarge" ? 14 : 7, bh = 44, bw = 14;
    const barsIn = HStack({ spacing: 0, maxWidth: "infinity", align: "bottom", label: fmt(Array.from({ length: n }, (_, i) => day(i).v).reduce((a, b) => a + b, 0), ctx.locale) + " makes in the last " + n + " days" }, Array.from({ length: n }, (_, j) => n - 1 - j).map(i => { const p = day(i);
      return VStack({ spacing: 4, maxWidth: "infinity" }, ZStack({ align: "bottom", width: bw, height: bh }, Capsule({ fill: p.v > 0 || i === 0 ? (i === 0 ? ORANGE : "#FFF4EA") : { color: "#FFF4EA", opacity: 0.25 }, width: bw, height: Math.max(bw, Math.min(1, p.v / GOAL) * bh) })),
        t(new Intl.DateTimeFormat(ctx.locale, { weekday: "narrow" }).format(p.d), 13, "semibold", { color: i === 0 ? Z.ink : Z.muted })); }));
    const bars = ZStack({ maxWidth: "infinity", label: fmt(Array.from({ length: n }, (_, i) => day(i).v).reduce((a, b) => a + b, 0), ctx.locale) + " makes in the last " + n + " days" }, barsIn);
    const week = Array.from({ length: 7 }, (_, i) => day(i).v).reduce((a, b) => a + b, 0);
    const histHead = HStack({ maxWidth: "infinity" }, t(f === "extraLarge" ? "Last 2 weeks" : "This week", 15, "semibold"), Spacer({ minLength: 0 }), second(fmt(week, ctx.locale) + " makes in 7 days", 15));
    const W = ctx.width - 40;
    const side = VStack({ align: "trailing", spacing: 6 }, t(pct, 20, "bold"), second(s ? fmt(s, ctx.locale) + " shots" : "No shots yet", 15), second(verdict, 15));
    const xl = f === "extraLarge";
    const body = [HStack({ spacing: 12, align: "bottom", maxWidth: "infinity" }, head(48), Spacer({ minLength: 0 }), side),
      Spacer({ minLength: 10 }), rack(xl ? W : 200), Spacer({ minLength: 12 }), xl ? histHead : null, xl ? Spacer({ minLength: 8, maxHeight: 8 }) : null, bars, Spacer({ minLength: 12 }), buttons];
    return VStack(root, body);
  },
};
