// Director Intelligence: the newest useful recommendation from THE HUB's AI directors as the memo's headline, what needs attention,
// one suggestion and a few observations. It shows what the directors already saved in the Hub (recommendations, alerts, briefs):
// no AI is called by the widget and no API key is needed. A scheduled task picks the items once a day and writes data.json.
const HUB = "https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62", DIR_URL = HUB + "#hub-directors";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0F1115", "#0B0C0F"), INK = "#F3F1EA", GRAY = "#F3F1EABD", MUTED = "#F3F1EA94", GOLD = "#E0B44C", LATE = "#FF8A7A";
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const DAY = 86400000;
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const txt = v => (typeof v === "string" ? v.trim() : "");

widget = {
  layout: 2,
  initialState: { at: 0, top: "", topDir: "", topWhy: "", alert: "", alertWhy: "", idea: "", ideaWhy: "", notesText: "" },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const d = storage.get("data", null) || {}, s = ctx.state, at = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    for (const k of ["top", "topDir", "topWhy", "alert", "alertWhy", "idea", "ideaWhy"]) s[k] = txt(d[k]);
    s.notesText = (Array.isArray(d.notes) ? d.notes : []).filter(x => x && txt(x.text)).slice(0, 2).map(x => txt(x.text) + (txt(x.dir) ? " (" + txt(x.dir) + ")" : "")).join(" · ");
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, zone = ctx.timeZone, old = s.at > 0 && ctx.now - s.at > 2 * DAY;
    const asOf = !s.at ? "Not updated yet" : old ? "From " + formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(s.at)) : "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(s.at));
    const head = !s.at ? "No briefing yet" : s.top || "Nothing new from your directors";
    const who = s.topDir ? s.topDir + " Director" : !s.at ? "Fills in at the next update" : "All quiet";
    // the memo: a short gold rule over the label, the recommendation as its headline
    const rule = Capsule({ fill: GOLD, width: 28, height: 4 });
    const open = Link(DIR_URL, Icon("users", { font: 17, color: INK, label: "Open Directors", width: 32, height: 32, border: { color: { color: INK, opacity: 0.25 }, width: 1 }, clip: "circle" }));
    const top = (label) => HStack({ spacing: 8, align: "top", maxWidth: "infinity", height: 32 }, VStack({ align: "leading", spacing: 6, ...LEFT }, rule, second(label, 13, { minScale: 1 })), open);
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: GOLD, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };

    if (f === "small") return VStack(root, top("Directors"), Spacer({ minLength: 6, maxHeight: 6 }), t(head, 17, "bold", { lineLimit: 3, minScale: 0.8, ...LEFT }), Spacer({ minLength: 4 }), second(asOf, 15, LEFT));

    if (f === "medium") return VStack(root, top(old ? asOf : who), Spacer({ minLength: 6, maxHeight: 6 }), t(head, 20, "bold", { lineLimit: 2, ...LEFT }),
      Spacer({ minLength: 4 }), HStack({ spacing: 6, maxWidth: "infinity" }, s.alert ? Icon("warning-circle", { font: 17, style: "fill", color: LATE, label: "Needs attention" }) : null, t(s.alert || "Nothing urgent", 15, "regular", { color: s.alert ? LATE : GRAY, minScale: 0.87, ...LEFT })));

    const xl = f === "extraLarge";
    const item = (icon, color, label, title, line) => HStack({ spacing: 12, align: "top", maxWidth: "infinity" }, Icon(icon, { font: 20, style: "fill", color, width: 36, height: 36, background: { color, opacity: 0.16 }, cornerRadius: 10, label }),
      VStack({ align: "leading", spacing: 8, ...LEFT }, t(title, xl ? 15 : 13, "semibold", { lineLimit: 3, ...LEFT }), line ? second(line, 13, { lineLimit: 2, ...LEFT }) : null));
    const gap = Spacer({ minLength: 8, maxHeight: xl ? 24 : 12 });
    const notes = xl ? (s.notesText ? s.notesText.split(" · ") : []).map(n => [gap, item("eye", GOLD, "Observation", n, "")]) : [gap, item("eye", GOLD, "Observations", s.notesText || "No new observations", "")];
    return VStack(root, top(who), Spacer({ minLength: 8, maxHeight: 8 }), t(head, 28, "bold", { lineLimit: 2, minScale: 0.85, ...LEFT }), Spacer({ minLength: 8, maxHeight: 8 }),
      second(s.topWhy, 15, { lineLimit: 2, ...LEFT }), gap,
      s.alert ? item("warning-circle", LATE, "Needs attention", s.alert, s.alertWhy) : item("check-circle", GOLD, "Needs attention", "Nothing urgent", ""), gap,
      item("lightbulb", GOLD, "Suggestion", s.idea || "No suggestion today", s.ideaWhy), notes, Spacer({ minLength: 8 }), second(asOf, 13, LEFT));
  },
};
