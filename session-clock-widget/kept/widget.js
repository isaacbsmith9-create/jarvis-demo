// Break camp: Dec 17 to Jan 5, then the season on Jan 6. Which session is next today, a live countdown to it, and a Done tick on each.
const S = {
  skill: { name: "Skill", at: 9 * 60, what: "Handles, finishing" },
  lift: { name: "Lift", at: 12 * 60 + 30, what: "Strength, jumps, speed" },
  shoot: { name: "Shooting", at: 16 * 60, what: "400 to 500 makes" },
  light: { name: "Light", at: 19 * 60 + 30, what: "Form shots, film, mobility" },
};
const MINS = { skill: 90, lift: 75, shoot: 90, light: 45 };
const FULL4 = ["skill", "lift", "shoot", "light"], TWO = ["skill", "shoot"];
const CAMP = [2026, 12, 17], LEN = 20, TURN = 4;   // the day turns at 4 AM
const planFor = i => i === 0 ? ["lift", "shoot", "light"]   // Dec 17: exam until 9:25
  : i === 8 ? ["light"] : i === 9 ? [] : [7, 12, 15].includes(i) || i >= 17 ? TWO : FULL4;   // Dec 24 light, Dec 25 off, Dec 24/29/Jan 1 and Jan 3-5 two-a-days
const kindOf = (ids, i) => !ids.length ? "Rest day" : i >= 17 ? "Taper · 2-a-day" : ids.length === 1 ? "Light day" : ids.length === 2 ? "2-a-day" : ids.length + "-a-day";

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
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
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const offsetAt = (ms, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(ms))) p[type] = +value; return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - Math.floor(ms / 60000) * 60000; };
const at = (day, minutes, zone) => { const guess = day * DAY + minutes * 60000; return guess - offsetAt(guess - offsetAt(guess, zone), zone); };

const P = (light, dark) => ({ light, dark });
// Hardwood: maple floor, the paint a shade darker, the 3-point arc fills as sessions get done
const Z = system({ ground: P("#C98A4B", "#3A2414"), well: P("#B4773A", "#4E311C"), ink: P("#1C1009", "#FFF3E2"), gray: P("#1C1009C7", "#FFF3E2BF"), accent: P("#1C1009", "#FF9A4D"), muted: P("#1C1009A8", "#FFF3E2A0") });
const { t, second, pair, quiet, round } = Z, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, NAVY = P("#FFF3E2", "#2A170A");
// the 3-point arc: a track, and the part done in the ink, from the left corner over the top
const ARC = [["A", 0.5, 1, 0.94, 180, 360]];
const arc = (w, frac, label) => ZStack({ width: w, height: w / 2, label },
  Path({ d: ARC, stroke: { color: P("#1C1009", "#FFF3E2"), opacity: 0.2 }, lineWidth: Math.max(4, w / 14), lineCap: "round", width: w, height: w / 2 }),
  frac > 0 ? Path({ d: ARC, stroke: Z.accent, lineWidth: Math.max(4, w / 14), lineCap: "round", trim: [0, Math.min(1, frac)], width: w, height: w / 2 }) : null);
const ARC_L = ["No sessions done yet", "1 session done", "2 sessions done", "3 sessions done", "4 sessions done"];
const first = dayAt(...CAMP);
const dayNow = (now, zone) => dayOf(now - TURN * 3600000, zone);

widget = {
  layout: 2,
  initialState: { log: {} }, refreshMinutes: 360,
  timeline(ctx) {
    const d = dayNow(ctx.now, ctx.timeZone), out = [];
    for (let k = 0; k < 2; k++) { const i = d + k - first; for (const id of planFor(i)) out.push(at(d + k, S[id].at, ctx.timeZone), at(d + k, S[id].at + MINS[id], ctx.timeZone)); out.push(at(d + k + 1, TURN * 60, ctx.timeZone)); }
    return [...new Set(out)].filter(ms => ms > ctx.now).sort((a, b) => a - b).slice(0, 20).map(ms => ({ at: ms + 1000, state: {} }));
  },
  actions: {
    toggle(ctx, a) {
      const k = String(dayNow(ctx.now, ctx.timeZone)), log = ctx.state.log ?? {}, d = log[k] ?? [];
      log[k] = d.includes(a.id) ? d.filter(x => x !== a.id) : [...d, a.id];
      ctx.state.log = log;
    },
  },
  render(ctx) {
    const f = ctx.family, zone = ctx.timeZone, today = dayNow(ctx.now, zone), i = today - first, inCamp = i >= 0 && i < LEN;
    const clock = m => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(m * 60000));
    const log = ctx.state.log ?? {}, done = log[String(today)] ?? [], on = id => done.includes(id);
    const ids = inCamp ? planFor(i) : [], nowMin = (ctx.now - at(today, 0, zone)) / 60000;
    const open = ids.filter(id => !on(id)), next = open.find(id => S[id].at + MINS[id] > nowMin);
    const startMs = next ? at(today, S[next].at, zone) : 0, live = next && ctx.now < startMs, going = next && !live;
    // the first session of camp, or of tomorrow
    const ahead = (() => { for (let d = Math.max(today + 1, first); d < first + LEN; d++) { const p = planFor(d - first); if (p.length) return { d, id: p[0] }; } return null; })();
    const left = first + LEN - today;   // Jan 6 is the first day of the season
    let label, title, line;
    if (!inCamp && i < 0) { label = "Break camp starts"; title = sayDay(first, ctx.locale, { weekday: "short", month: "short", day: "numeric" }); line = "First: Lift " + clock(S.lift.at); }
    else if (!inCamp) { label = "Break camp"; title = "Season time"; line = Object.values(log).filter(v => v.length).length + " camp days logged"; }
    else if (!ids.length) { label = "Rest day"; title = "Recover"; line = ahead ? "Next: " + S[ahead.id].name + " " + sayDay(ahead.d, ctx.locale, { weekday: "short" }) : "Rest up"; }
    else if (next) { label = going ? "Now · until " + clock(S[next].at + MINS[next]) : "Next · " + clock(S[next].at); title = S[next].name; line = S[next].what; }
    else { label = open.length ? "Day over" : "Day done"; title = done.length + " of " + ids.length + " done"; line = ahead ? "Next: " + S[ahead.id].name + " " + clock(S[ahead.id].at) + (ahead.d === today + 1 ? " tomorrow" : "") : "Camp done"; }
    const timer = (font, color = Z.gray) => HStack({ spacing: 4 }, second("in", font, { fixedSize: true, color }), Text({ date: startMs, style: "timer" }, { font, monospacedDigit: true, color, lineLimit: 1 }));
    const status = (font, o = {}) => live ? timer(font) : second(line, font, { minScale: 0.85, ...o });
    const ring = (id, size) => Icon(on(id) ? "check-circle" : "circle", { style: on(id) ? "fill" : "regular", label: (on(id) ? "Done, " : "Not done, ") + S[id].name, font: size, color: on(id) ? Z.accent : Z.gray });
    const chip = (id, font, w) => t(clock(S[id].at).replace(/\s?[AP]M$/i, ""), font, "bold", { color: id === next ? NAVY : Z.ink, background: id === next ? Z.accent : Z.well, cornerRadius: 8, width: w, height: font > 13 ? 32 : 26, textAlign: "center", monospacedDigit: true });
    const arcN = ids.length || (ahead ? planFor(ahead.d - first).length : 0), frac = ids.length ? done.length / ids.length : 0, nDone = ids.length ? done.length : 0;
    const root = { ...Z.root, align: "leading", spacing: 0 };
    const sub = inCamp ? sayDay(today, ctx.locale, { weekday: "short", month: "short", day: "numeric" }) + " · " + kindOf(ids, i) : "Dec 17 to Jan 5";

    if (f === "small") {
      const btn = next ? Button({ action: "toggle", args: { id: next } }, HStack({ height: 40, spacing: 6, padding: { leading: 12, trailing: 16 }, background: Z.accent, clip: "capsule", maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, Icon("check", { font: 17, weight: "bold", color: NAVY }), t("Done", 15, "semibold", { color: NAVY, ...LEFT })))
        : done.length ? Button({ action: "toggle", args: { id: done.at(-1) } }, HStack({ height: 40, spacing: 6, padding: { leading: 12, trailing: 16 }, background: Z.well, clip: "capsule", maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, Icon("arrow-bend-up-left", { font: 17, color: Z.ink }), t("Undo", 15, "semibold", LEFT)))
        : null;
      return VStack(root, second(label.replace("Break camp starts", "Camp starts").replace("Now · until", "Until"), 15, { minScale: 0.87, ...LEFT }), t(title, 20, "bold", { accentable: true, minScale: 0.8, ...LEFT }), Spacer({ minLength: 4 }),
        HStack({ spacing: 8, align: "bottom" }, arcN ? arc(40, frac, ARC_L[nDone]) : null, live ? timer(13) : second(inCamp && ids.length ? done.length + " of " + ids.length + " done" : i < 0 ? "Lift 12:30" : arcN ? "0 of " + arcN : line, 13, { minScale: 0.85 })), btn ? Spacer({ minLength: 8, maxHeight: 8 }) : null, btn);
    }
    const later = !ids.length && ahead, list = ids.length ? ids : later ? planFor(ahead.d - first) : [];
    const row = (id, h, font) => { const inner = HStack({ spacing: font > 13 ? 12 : 8, height: h, maxWidth: "infinity" }, chip(id, font, font > 13 ? 58 : 44),
      font > 13 ? pair(S[id].name, S[id].what, 15, on(id) ? { color: Z.muted } : {}) : (on(id) ? second(S[id].name, 13, LEFT) : t(S[id].name, 13, "semibold", LEFT)), later ? null : ring(id, font > 13 ? 20 : 17));
      return later ? inner : Button({ action: "toggle", args: { id } }, inner); };
    const empty = (h) => VStack({ align: "leading", spacing: 6, ...FULL, padding: { vertical: 8 } }, Icon(ids.length || !inCamp ? "basketball" : "bed", { font: 28, style: "duotone", color: Z.ink, fill: Z.accent }), second(inCamp ? "No sessions today" : i < 0 ? "Starts after your exam" : "Camp is over", 15));

    if (f === "medium") {
      const w = Math.round(ctx.width * 0.46);
      return ZStack({ ...root, fullBleed: true, padding: 0, align: "topLeading" }, HStack({ spacing: 0, ...FULL },
        VStack({ align: "leading", spacing: 4, width: w, maxHeight: "infinity", padding: { leading: 20, trailing: 16, vertical: 20 }, background: Z.well },
          second(label, 15, { minScale: 0.8 }), t(title, 28, "bold", { accentable: true, minScale: 0.7, ...LEFT }), Spacer({ minLength: 0 }), arcN ? HStack({ spacing: 8, align: "bottom" }, arc(44, frac, ARC_L[nDone]), second(nDone + " of " + arcN, 13)) : null, live ? timer(13) : second(inCamp && ids.length ? "" : i < 0 ? "Exam until 9:25 AM" : later ? "Next: " + sayDay(ahead.d, ctx.locale, { weekday: "short", month: "short", day: "numeric" }) : "", 13)),
        VStack({ align: "leading", spacing: 0, ...FULL, padding: { leading: 14, trailing: 14, vertical: 13 } }, list.length ? List({ id: "today", spacing: 0 }, list.map(id => row(id, 34, 13))) : empty())));
    }
    const band = HStack({ spacing: 12, align: "bottom", maxWidth: "infinity", height: 130, padding: { horizontal: 20, top: 20, bottom: 14 }, background: Z.well },
      VStack({ align: "leading", spacing: 4, maxWidth: "infinity", maxHeight: "infinity" }, second(label, 15), t(title, 34, "bold", { accentable: true, minScale: 0.7, ...LEFT }), Spacer({ minLength: 0 }), status(15)),
      arcN ? VStack({ spacing: 2 }, arc(96, frac, ARC_L[nDone]), t(nDone + " of " + arcN, 15, "bold", { monospacedDigit: true })) : Icon(inCamp ? "bed" : "basketball", { font: 48, style: "duotone", color: Z.ink, fill: Z.ground, label: inCamp ? "Rest" : "Basketball" }));
    const head = t(later ? sayDay(ahead.d, ctx.locale) + " · " + kindOf(list, ahead.d - first) : sub, 15, "semibold", { padding: { horizontal: 20 }, height: 24 });
    const rh = Math.max(44, Math.min(60, Math.floor(176 / Math.max(1, list.length))));
    const rows = VStack({ spacing: 0, padding: { horizontal: 20 } }, list.length ? list.map(id => row(id, rh, 15)) : [empty()]);
    if (f === "large") return VStack({ ...root, fullBleed: true, padding: 0, spacing: 8 }, band, head, rows, Spacer({ minLength: 0 }));

    // extraLarge: the whole camp, 20 days, each filled by the share of its sessions done
    const days = Array.from({ length: LEN }, (_, k) => { const p = planFor(k), d = first + k; return d > today ? 0 : p.length ? ((log[String(d)] ?? []).filter(x => p.includes(x)).length / p.length) : null; });
    return VStack({ ...root, fullBleed: true, padding: 0, spacing: 8 }, band, head, rows, Spacer({ minLength: 8 }),
      VStack({ align: "leading", spacing: 10, padding: { horizontal: 20, bottom: 20 } },
        HStack({ maxWidth: "infinity" }, t("Break camp", 15, "semibold"), Spacer({ minLength: 0 }), second(left > 0 ? count(left, "day") + " to Jan 6" : "Season is on", 15)),
        Dots({ data: days, columns: 10, gap: 0.3, color: Z.accent, empty: { color: P("#1C1009", "#FFF3E2"), opacity: 0.15 }, today: inCamp ? i : undefined, width: ctx.width - 40, height: Math.round((ctx.width - 40) / 10 * 2), label: "Camp days, filled by sessions done" }),
        HStack({ maxWidth: "infinity" }, second("Dec 17", 13), Spacer({ minLength: 0 }), second("Jan 5", 13))));
  },
};
