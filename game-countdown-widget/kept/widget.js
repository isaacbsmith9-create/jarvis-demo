// Next game countdown in the Hub's dark, glowing look: shot-clock digits count down to tip.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000, MIN = 60000, ZONE = "America/New_York";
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
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const P = (light, dark) => ({ light, dark }), ORANGE = "#FF8A3D", LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const { well, gray, muted, t, second, pair, root: base } = system({ ground: P("#0B0B10", "#0B0B10"), well: P("#22160E", "#22160E"), ink: "#F5EFE6", gray: "#F5EFE6B3", muted: "#F5EFE68C", accent: ORANGE }), root = { ...base, align: "leading", spacing: 0 };
const GAME_MIN = 75;
// a game: { tip: "2026-12-15T17:45:00-05:00" | "2026-12-19" (time not set), opp, away, level, after, keys }
const tipOf = (g) => (/T\d/.test(g.tip || "") ? Date.parse(g.tip) : NaN), dated = (g) => dayOf(String(g.tip || "").slice(0, 10), ZONE);
const clean = (L) => (Array.isArray(L) ? L : []).filter((g) => g && typeof g.opp === "string" && g.opp.trim() && !isNaN(dated(g))).map((g) => ({ tip: String(g.tip), opp: g.opp.trim(), away: !!g.away, level: typeof g.level === "string" ? g.level : "", after: typeof g.after === "string" ? g.after : "", keys: (Array.isArray(g.keys) ? g.keys : []).filter((k) => typeof k === "string" && k.trim()).slice(0, 3) }));
// still ahead: a timed game until 75 min after tip, a day-only game until the day is over
const ahead = (s, now) => s.games.filter((g) => (isNaN(tipOf(g)) ? daysUntil(String(g.tip).slice(0, 10), now, ZONE) >= 0 : now < tipOf(g) + GAME_MIN * MIN));

widget = {
  layout: 2, initialState: { at: 0, games: [], pick: {} }, refreshMinutes: 720,
  leftOut: { large: ["next"], extraLarge: ["next"] },
  actions: { next(ctx) { const n = ahead(ctx.state, ctx.now).length; ctx.state.pick = ctx.state.pick || {}; ctx.state.pick[ctx.family] = n ? ((ctx.state.pick[ctx.family] || 0) + 1) % n : 0; } },
  async load(ctx) { const d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN; ctx.state.at = isNaN(at) ? 0 : at; ctx.state.games = clean(d?.games).sort((a, b) => dated(a) - dated(b) || (tipOf(a) || 0) - (tipOf(b) || 0)); },
  timeline(ctx) { const L = ahead(ctx.state, ctx.now).slice(0, 2).flatMap((g) => { const t0 = tipOf(g); return isNaN(t0) ? [] : [t0 - DAY, t0 - 6 * 60 * MIN, t0, t0 + GAME_MIN * MIN]; }); return [...midnights(ctx.now), ...L.filter((x) => x > ctx.now && x < ctx.now + 4 * DAY).map((at) => ({ at, state: {} }))].sort((a, b) => a.at - b.at); },
  relevantNow(ctx) { const g = ahead(ctx.state, ctx.now)[0], t0 = g ? tipOf(g) : NaN; return !isNaN(t0) && ctx.now >= t0 - 6 * 60 * MIN && ctx.now < t0 + GAME_MIN * MIN; },
  render(ctx) { const { family: f, now, locale } = ctx, L = ahead(ctx.state, now), pk = Math.min((ctx.state.pick || {})[f] || 0, Math.max(0, L.length - 1)), big = f === "large" || f === "extraLarge", g = big ? L[0] : L[pk], sm = f === "small";
    const hm = (ms) => formatOf(locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours !== 24, timeZone: ZONE }).format(ms);
    const when = (x) => { const n = daysUntil(String(x.tip).slice(0, 10), now, ZONE), d = n === 0 ? "Today" : n === 1 ? "Tomorrow" : sayDay(dated(x), locale); return isNaN(tipOf(x)) ? d + " · time TBD" : d + " · " + hm(tipOf(x)); };
    const vs = (x) => (x.away ? "at " : "vs ") + x.opp;
    if (!g) return VStack({ ...root, spacing: 6 }, Icon("basketball", { font: sm ? 34 : 48, style: "duotone", color: ORANGE, fill: "#FF8A3D55", accentable: true }), Spacer({ minLength: 0 }), t(sm ? "No games yet" : "No games on the schedule", sm ? 15 : 17, "semibold", { lineLimit: 2, ...LEFT }), sm ? null : second("Ask JARVIS to add them", 13, { lineLimit: 2, ...LEFT }));
    const t0 = tipOf(g), live = !isNaN(t0) && now >= t0, n = daysUntil(String(g.tip).slice(0, 10), now, ZONE), soon = !isNaN(t0) && t0 - now < DAY;
    // the shot clock: a dark warm board with big orange digits
    const DIG = { color: ORANGE, weight: "bold", lineLimit: 1, minScale: 0.6, accentable: true, contentTransition: "numericText" };
    const digits = (font) => live ? Text("Game on", { ...DIG, font: font > 34 ? 34 : font }) : soon ? Text({ date: t0, style: "timer" }, { ...DIG, font, monospacedDigit: true, textAlign: "center" }) : Text(count(Math.max(0, n), "day"), { ...DIG, font });
    const nextBtn = (o = {}) => Button({ action: "next" }, Icon(pk + 1 < L.length ? "caret-right" : "arrow-counter-clockwise", { label: pk + 1 < L.length ? "Show the game after this" : "Back to the next game", font: 17, color: gray, width: 32, height: 32, frameAlign: "trailing", ...o }));
    const label = live ? "Tip " + hm(t0) : soon ? "Until tip" : isNaN(t0) ? "Game day" : "Until game day";
    const board = (w, h, font, o = {}) => VStack({ spacing: 2, width: w, height: h, background: well, cornerRadius: 16, padding: { horizontal: 10 }, border: { color: "#FF8A3D55", width: 1 }, ...o }, Text(label, { font: 13, weight: "semibold", color: "#FFB98A", lineLimit: 1 }), digits(font));
    if (sm) { const sh = (x) => { const n2 = daysUntil(String(x.tip).slice(0, 10), now, ZONE), d = n2 === 0 ? "Today" : n2 === 1 ? "Tmrw" : sayDay(dated(x), locale, { weekday: "short" }); return isNaN(tipOf(x)) ? d + " · TBD" : d + " · " + hm(tipOf(x)); };
      return VStack({ ...root, spacing: 4 }, HStack({ spacing: 6, height: 38, align: "top" }, t(g.opp, 13, "semibold", { lineLimit: 2, lineGap: 0, minScale: 0.7, ...LEFT }), L.length > 1 ? nextBtn({ frameAlign: "topTrailing" }) : null), second(sh(g), 13, LEFT), Spacer({ minLength: 0 }),
        board(null, 48, 28, { maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } })); }
    const info = VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "leading" }, HStack({ spacing: 4, height: 32 }, second((pk ? "Game " + (pk + 1) : g.level ? g.level + " game" : "Next game") + (g.away ? " · away" : " · home"), 15, { minScale: 0.8, ...LEFT }), !big && L.length > 1 ? nextBtn() : null), t(g.opp, 17, "bold", { lineLimit: 2, minScale: 0.8, ...LEFT }), Spacer({ minLength: 0 }), t(when(g), 15, "semibold", { color: ORANGE, minScale: 0.8, ...LEFT }), g.after ? second(g.after, 13, LEFT) : null);
    const top = HStack({ spacing: 16, height: 122 }, board(124, 130, 34, { cornerRadius: "concentric", margin: { vertical: -4, leading: -4 } }), info);
    if (f === "medium") return VStack(root, top);
    const keys = f === "extraLarge" && g.keys.length ? VStack({ align: "leading", spacing: 8, padding: { top: 16 } }, t("Keys", 15, "semibold", LEFT), g.keys.map((k, i) => HStack({ spacing: 10 }, Text(String(i + 1), { font: 13, weight: "bold", color: "#0B0B10", width: 22, height: 22, background: ORANGE, clip: "circle" }), t(k, 15, "regular", { lineLimit: 2, ...LEFT })))) : null;
    const rows = L.slice(1).map((x) => HStack({ spacing: 12, height: 48, maxWidth: "infinity" }, VStack({ align: "leading", spacing: 4, width: 84 }, t(String(sayDay(dated(x), locale, { weekday: "short" })), 13, "semibold", { color: ORANGE }), second(sayDay(dated(x), locale, { month: "short", day: "numeric" }), 13)), VStack({ align: "leading", spacing: 4, ...LEFT }, t(x.opp, 13, "semibold", LEFT), second((isNaN(tipOf(x)) ? "Time TBD" : hm(tipOf(x))) + (x.away ? " · away" : " · home") + (x.level ? " · " + x.level : ""), 13, LEFT))));
    return VStack(root, top, keys, rows.length ? List({ id: "games", spacing: 0, padding: { top: 12 } }, Header({ height: 32 }, t(count(L.length - 1, "more game"), 17, "semibold", { minScale: 0.9, ...LEFT })), rows) : Spacer());
  },
  lockScreen: {
    circular: (ctx) => { const g = ahead(ctx.state, ctx.now)[0]; if (!g) return Icon("basketball", { font: 28, label: "No game scheduled" }); const t0 = tipOf(g), n = daysUntil(String(g.tip).slice(0, 10), ctx.now, ZONE);
      return VStack({ spacing: 0 }, Icon("basketball", { font: 15, label: "Next game" }), Text(!isNaN(t0) && t0 - ctx.now < DAY ? (ctx.now >= t0 ? "Now" : Math.max(1, Math.ceil((t0 - ctx.now) / 3600000)) + "h") : n + "d", { font: 17, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: (ctx) => { const g = ahead(ctx.state, ctx.now)[0]; if (!g) return VStack({ align: "leading", spacing: 0, ...LEFT }, Text("Next game", { font: 15, weight: "semibold" }), Text("None scheduled", { font: 15, lineLimit: 1 }));
      const t0 = tipOf(g); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text((g.away ? "at " : "vs ") + g.opp, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), isNaN(t0) ? Text(sayDay(dated(g), ctx.locale) + ", time TBD", { font: 15, lineLimit: 1 }) : ctx.now >= t0 ? Text("Game on", { font: 15 }) : HStack({ spacing: 4 }, Text("Tip in", { font: 15, color: "secondary" }), t0 - ctx.now < DAY ? Text({ date: t0, style: "timer" }, { font: 15, lineLimit: 1 }) : Text(count(daysUntil(String(g.tip).slice(0, 10), ctx.now, ZONE), "day"), { font: 15, lineLimit: 1 }))); },
    inline: (ctx) => { const g = ahead(ctx.state, ctx.now)[0]; if (!g) return Text("No game scheduled"); const t0 = tipOf(g), name = g.opp.split(" ")[0]; return !isNaN(t0) && ctx.now < t0 && t0 - ctx.now < DAY ? HStack(Text(name + " in"), Text({ date: t0, style: "timer" })) : Text(name + " " + (isNaN(t0) ? sayDay(dated(g), ctx.locale, { weekday: "short" }) : formatOf(ctx.locale, { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: ZONE }).format(t0)), { lineLimit: 1, minScale: 0.6 }); },
  },
};
