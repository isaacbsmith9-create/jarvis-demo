// Lights out: a live game clock to tonight's lights-out, from THE HUB sleep plan (9 h, wind-down 45 min,
// up 7:30 on school days, 9:00 on weekends), with the wind-down checklist to tick.
const HOURS = 9, WIND = 45, WAKE_SCHOOL = 7 * 60 + 30, WAKE_WEEKEND = 9 * 60;
const ITEMS = [["Pack gear", 60], ["Phone off", 45], ["Shower", 35], ["Stretch", 15]];   // minutes before lights-out
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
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
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

// The night of a moment: before 5 AM still belongs to the evening before.
const nightOf = (now, zone) => dayOf(now - 5 * 3600000, zone);
const offsetAt = (ms, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(ms))) p[type] = +value; return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - Math.floor(ms / 60000) * 60000; };
const at = (day, minutes, zone) => { const guess = day * DAY + minutes * 60000; return guess - offsetAt(guess - offsetAt(guess, zone), zone); };
const planOf = (night, zone) => {   // weekend wake on Sat and Sun mornings
  const wakeDay = partsOf(night + 1).weekday, wake = wakeDay === 0 || wakeDay === 6 ? WAKE_WEEKEND : WAKE_SCHOOL;
  const lights = at(night + 1, wake, zone) - HOURS * 3600000;
  return { night, lights, wind: lights - WIND * 60000, wake: at(night + 1, wake, zone) };
};
const P = (light, dark) => ({ light, dark });
// Night sky: deep indigo, a gold moon, starlight ink
const S = system({ ground: P("#1B1C48", "#0D0E22"), well: P("#2A2C66", "#1A1B3E"), ink: "#F2EEFF", gray: "#F2EEFFC2", accent: "#FFD36B", muted: "#F2EEFF99" });
const MOON = (font) => Icon("moon-stars", { font, style: "fill", color: "#FFD36B", label: "Night" });
const { t, second, pair, round, quiet } = S, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, AGAIN = "arrow-counter-clockwise";

widget = {
  layout: 2,
  initialState: { log: {} }, refreshMinutes: 720,
  timeline(ctx) {
    const n = nightOf(ctx.now, ctx.timeZone), out = [];
    for (let i = 0; i < 2; i++) { const p = planOf(n + i, ctx.timeZone); out.push(p.wind + 1000, p.lights + 1000, at(n + i + 1, 5 * 60, ctx.timeZone) + 1000); }
    return out.filter(ms => ms > ctx.now).map(ms => ({ at: ms, state: {} }));
  },
  actions: {
    toggle(ctx, a) {
      const key = String(nightOf(ctx.now, ctx.timeZone)), log = ctx.state.log ?? {}, d = log[key] ?? [];
      log[key] = d.includes(a.name) ? d.filter(x => x !== a.name) : [...d, a.name];
      for (const k of Object.keys(log)) if (+k < +key - 40) delete log[k];
      ctx.state.log = log;
    },
    reset(ctx) { const key = String(nightOf(ctx.now, ctx.timeZone)); ctx.state.log = { ...(ctx.state.log ?? {}), [key]: [] }; },
  },
  render(ctx) {
    const f = ctx.family, zone = ctx.timeZone, night = nightOf(ctx.now, zone), p = planOf(night, zone);
    const clock = ms => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(ms));
    const done = (ctx.state.log ?? {})[String(night)] ?? [], on = name => done.includes(name), next = ITEMS.find(i => !on(i[0]));
    const after = ctx.now >= p.lights, winding = !after && ctx.now >= p.wind;
    const label = after ? "Lights out" : winding ? "Wind-down · lights out in" : "Lights out in";
    const big = (font, o = {}) => after ? t("Sleep", font, "bold", { accentable: true, ...o })
      : Text({ date: p.lights, style: "timer" }, { font, weight: "bold", monospacedDigit: true, color: S.ink, accentable: true, lineLimit: 1, ...o });
    const sub = after ? "Up " + clock(p.wake) : clock(p.lights) + " · wind-down " + clock(p.wind);
    const ring = name => Icon(on(name) ? "check-circle" : "circle", { style: on(name) ? "fill" : "regular", label: (on(name) ? "Done, " : "Not done, ") + name, font: f === "small" || f === "medium" ? 17 : 20, color: on(name) ? S.accent : S.gray });
    const tick = (name, o, words) => Button({ action: "toggle", args: { name } }, HStack({ spacing: 8, maxWidth: "infinity", ...o }, ring(name), words));
    const root = { ...S.root, align: "leading", spacing: 0 };

    if (f === "small") {
      const key = { height: 40, spacing: 6, padding: { leading: 12, trailing: 12 }, background: S.well, cornerRadius: 16, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } };
      return VStack(root, ZStack({ align: "topTrailing" }, VStack({ align: "leading", spacing: 2, ...LEFT }, HStack({ spacing: 6 }, second("Lights out", 13), MOON(17)), t(after ? "Sleep" : clock(p.lights), 28, "bold", { accentable: true, minScale: 0.8, ...LEFT })),
          done.length ? round(AGAIN, "Reset", "reset", {}, { frameAlign: "topTrailing" }) : null),
        after ? second(sub, 13) : HStack({ spacing: 4 }, second("in", 13, { fixedSize: true }), Text({ date: p.lights, style: "timer" }, { font: 13, monospacedDigit: true, color: S.gray, lineLimit: 1 })), Spacer({ minLength: 6 }),
        next ? tick(next[0], key, t(next[0], 13, "semibold", LEFT))
          : Button({ action: "toggle", args: { name: done.at(-1) } }, HStack(key, Icon("arrow-bend-up-left", { font: 17, color: S.ink }), t("Undo", 15, "semibold", LEFT))));
    }
    const list = (font, h) => ITEMS.map(([name, before]) => tick(name, { height: h, spacing: font > 13 ? 12 : 8 },
      font > 13 ? HStack({ spacing: 8, maxWidth: "infinity" }, on(name) ? second(name, 15) : t(name, 15, "semibold"), Spacer({ minLength: 0 }), second("by " + clock(p.lights - before * 60000), 15, { monospacedDigit: true, fixedSize: true }))
        : on(name) ? second(name, 13, LEFT) : t(name, 13, "semibold", LEFT)));
    const left = done.length ? (ITEMS.length - done.length ? count(ITEMS.length - done.length) : "All done") : "4 steps to do";
    function count(n) { return n + (n === 1 ? " step left" : " steps left"); }

    if (f === "medium") {
      const w = Math.round(ctx.width * 0.54);
      return ZStack({ ...root, fullBleed: true, padding: 0, align: "topLeading" },
        HStack({ spacing: 0, ...FULL },
          VStack({ align: "leading", spacing: 4, width: w, maxHeight: "infinity", padding: { leading: 20, trailing: 16, vertical: 20 }, background: S.well },
            HStack({ spacing: 6, maxWidth: "infinity" }, second("Lights out", 15), Spacer({ minLength: 0 }), MOON(17)), t(after ? "Sleep" : clock(p.lights), 28, "bold", { accentable: true, minScale: 0.8, ...LEFT }), Spacer({ minLength: 0 }),
            after ? second(sub, 13) : HStack({ spacing: 4 }, second("in", 13, { fixedSize: true }), Text({ date: p.lights, style: "timer" }, { font: 13, monospacedDigit: true, color: S.gray, lineLimit: 1 }))),
          VStack({ align: "leading", spacing: 0, ...FULL, padding: { leading: 16, trailing: 16, vertical: 13 } }, list(13, 34))));
    }
    const band = (h) => VStack({ align: "leading", spacing: 4, maxWidth: "infinity", height: h, padding: { horizontal: 20, top: 20, bottom: 16 }, background: S.well },
      HStack({ spacing: 8, maxWidth: "infinity" }, second(label, 15), Spacer({ minLength: 0 })), HStack({ spacing: 8, maxWidth: "infinity" }, big(48, { minScale: 0.7, ...LEFT }), MOON(40)), Spacer({ minLength: 0 }),
      HStack({ spacing: 8, height: 32 }, t(after ? sub : done.length ? clock(p.lights) : clock(p.lights) + " · wind-down " + clock(p.wind), 15, "semibold", { minScale: 0.9 }), Spacer({ minLength: 0 }), done.length ? quiet("Reset", "reset", {}, { font: 13, icon: AGAIN, margin: { trailing: -4 } }) : null));
    const rows = (h) => VStack({ spacing: 0, padding: { horizontal: 20 } }, list(15, h));
    if (f === "large") return VStack({ ...root, fullBleed: true, padding: 0, spacing: 8 }, band(146), rows(48), Spacer({ minLength: 0 }));

    // extraLarge: the week of lights-out times, and which nights the wind-down was done
    const week = Array.from({ length: 7 }, (_, i) => night - 6 + i).map(n => ({ n, p: planOf(n, zone), d: ((ctx.state.log ?? {})[String(n)] ?? []).length }));
    const col = ({ n, p: q, d }) => VStack({ spacing: 6, maxWidth: "infinity" },
      t(sayDay(n, ctx.locale, { weekday: "narrow" }), 13, "semibold", { color: n === night ? S.accent : S.gray }),
      ZStack({ align: "bottom", width: 14, height: 44 }, Capsule({ fill: { color: S.ink, opacity: 0.15 }, width: 14, height: 44 }), Capsule({ fill: n === night || d ? S.accent : { color: S.ink, opacity: 0.25 }, width: 14, height: Math.max(14, d / ITEMS.length * 44) })),
      t(clock(q.lights).replace(/\s?[AP]M$/i, ""), 13, "regular", { color: S.muted, minScale: 0.9 }));
    return VStack({ ...root, fullBleed: true, padding: 0, spacing: 8 }, band(146), rows(48), Spacer({ minLength: 8 }),
      VStack({ align: "leading", spacing: 10, padding: { horizontal: 20, bottom: 20 } }, t("Wind-down this week", 15, "semibold"),
        HStack({ spacing: 0, maxWidth: "infinity" }, week.map(col))));
  },
};
