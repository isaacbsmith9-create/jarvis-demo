import { api, state } from "./client.js";
import { h, clear, icon, avatar, statusChip, ago, toast, modal, confirmDialog, renderText, spinner, provBadge, listEditor, chipSelect, ICON_NAMES } from "./ui.js";
import { go, onLeave } from "./app.js";
import { popMenu, directorMenuItems } from "./hq.js";
import { profileTab, plansTab, assignmentsTab, knowledgeTab, historyTab, field } from "./tabs.js";
import { createDictation, voiceInputSupported, speak, stopSpeaking, voiceRepliesOn, setVoiceReplies } from "./voice.js";

const TABS = [
  ["conversation", "Conversation"],
  ["profile", "Intelligence Profile"],
  ["plans", "Plans"],
  ["assignments", "Assignments"],
  ["knowledge", "Knowledge"],
  ["history", "History"],
];

export async function renderWorkspace(root, id, tabArg) {
  let d;
  try {
    d = await api.director(id);
  } catch (e) {
    root.append(h("div", { class: "page" }, h("div", { class: "empty" }, h("strong", null, "Director not found"), h("p", null, e.message), h("a", { class: "btn", href: "#/" }, "Back to Headquarters"))));
    return;
  }
  const tab = tabArg === "settings" ? "settings" : TABS.some(([k]) => k === tabArg) ? tabArg : "conversation";
  root.classList.add(`tab-${tab}`);

  const refresh = async () => {
    await state.refresh();
    clear(root);
    await renderWorkspace(root, id, tab);
  };

  const head = h("header", { class: "ws-head", style: { "--h": d.hue } },
    h("a", { class: "icon-btn back", href: "#/", "aria-label": "Back to Headquarters" }, icon("back", 22)),
    avatar(d, 52),
    h("div", { class: "ws-id" }, h("h1", null, d.name), h("p", null, `${d.department} · ${d.description}`)),
    h("div", { class: "ws-actions" },
      statusChip(d.status),
      h("button", { class: "btn primary talk-btn", onclick: () => { sessionStorage.setItem("autoMic", "1"); go(`#/d/${d.id}/conversation`); } }, icon("mic", 16), "Talk"),
      h("button", { class: "icon-btn", "aria-label": "Settings", onclick: () => go(`#/d/${d.id}/settings`) }, icon("gear", 20)),
      h("button", { class: "icon-btn", "aria-label": "More options", onclick: async (e) => popMenu(e.currentTarget, await directorMenuItems(state.director(id) || { id, name: d.name, lifecycle: d.lifecycle }, refresh)) }, icon("more", 20)),
    ),
  );
  const tabs = h("nav", { class: "tabs", role: "tablist", "aria-label": `${d.name} workspace` }, TABS.map(([k, label]) => h("a", { role: "tab", class: `tab ${k === tab ? "on" : ""}`, "aria-selected": String(k === tab), href: `#/d/${d.id}/${k}` }, label)));
  const body = h("section", { class: `ws-body ws-${tab}` });
  root.append(h("div", { class: "page ws" }, head, tab === "settings" ? h("div", { class: "settings-bar" }, h("a", { class: "btn small", href: `#/d/${d.id}/conversation` }, "← Workspace")) : tabs, body));

  if (d.lifecycle === "paused") body.append(h("div", { class: "callout warn" }, h("strong", null, `${d.name} is paused.`), h("p", null, "It won't respond or run work until you resume it."), h("button", { class: "btn", onclick: async () => { await api.setStatus(d.id, "active"); refresh(); } }, "Resume")));
  if (d.lifecycle === "archived") body.append(h("div", { class: "callout warn" }, h("strong", null, `${d.name} is archived.`), h("button", { class: "btn", onclick: async () => { await api.setStatus(d.id, "active"); refresh(); } }, "Restore")));

  const holder = h("div", { class: "tab-body" });
  body.append(holder);
  if (tab === "conversation") await conversationTab(holder, d, refresh);
  else if (tab === "profile") await profileTab(holder, d);
  else if (tab === "plans") await plansTab(holder, d);
  else if (tab === "assignments") await assignmentsTab(holder, d);
  else if (tab === "knowledge") await knowledgeTab(holder, d);
  else if (tab === "history") await historyTab(holder, d);
  else await settingsTab(holder, d, refresh);
}

// ============================================================================
// TAB 1 — CONVERSATION
// ============================================================================
async function conversationTab(root, d, refreshWs) {
  const key = `dir.session.${d.id}`;
  let sessions = await api.sessions(d.id);
  let sid = sessionStorage.getItem(key);
  if (!sessions.some((s) => s.id === sid)) sid = null;
  if (!sid && sessions.length) sid = sessions[0].id;
  let session = null;
  let messages = [];
  if (sid) ({ session, messages } = await api.session(d.id, sid));

  const onboarding = d.onboarding.status !== "complete";
  const inOnboarding = session?.mode === "onboarding" && !session.ended;
  const collabs = d.collaborators;

  const log = h("div", { class: "log", role: "log", "aria-live": "polite" });
  const side = h("aside", { class: "sessions" });
  const strip = h("div", { class: "strip" });
  const titleEl = h("span", { class: "chat-title" }, session?.title || "New session");
  const ta = h("textarea", { rows: 1, placeholder: inOnboarding ? "Answer in your own words. You can skip any question." : `Message ${d.name.replace(" Director", "")}…`, "aria-label": "Message" });
  const attachments = [];
  const attachList = h("div", { class: "attach-list" });
  const fileInput = h("input", { type: "file", class: "hidden-file", accept: ".txt,.md,.csv,.json,text/*", onchange: async (e) => { for (const f of e.target.files) { if (f.size > 100000) { toast(`${f.name} is too large (100 KB max).`, "warn"); continue; } if (attachments.length >= 3) break; attachments.push({ name: f.name, text: await f.text() }); } e.target.value = ""; drawAttach(); } });
  const drawAttach = () => { clear(attachList); attachments.forEach((a, i) => attachList.append(h("span", { class: "attach-chip" }, a.name, h("button", { "aria-label": `Remove ${a.name}`, onclick: () => { attachments.splice(i, 1); drawAttach(); } }, icon("close", 12))))); };
  let busy = false;
  const sendBtn = h("button", { class: "send-btn", "aria-label": "Send", onclick: () => send() }, icon("send", 20));
  let mic = null;
  let dictation = null;
  if (voiceInputSupported) {
    dictation = createDictation({ onInterim: (t) => { ta.value = t; autosize(); }, onFinal: (t) => { ta.value = t; autosize(); send(); }, onState: (on) => mic.classList.toggle("live", on) });
    mic = h("button", { class: "mic-btn", "aria-label": "Talk", onclick: () => (dictation.listening ? dictation.stop() : (stopSpeaking(), dictation.start())) }, icon("mic", 22));
    onLeave(() => dictation.stop());
  }
  const voiceToggle = h("button", { class: `icon-btn voice-toggle ${voiceRepliesOn() ? "on" : ""}`, "aria-label": "Speak replies", "aria-pressed": String(voiceRepliesOn()), title: "Speak replies aloud", onclick: (e) => { const on = !voiceRepliesOn(); setVoiceReplies(on); e.currentTarget.classList.toggle("on", on); e.currentTarget.setAttribute("aria-pressed", String(on)); if (!on) stopSpeaking(); } }, icon("volume", 20));
  const autosize = () => { ta.style.height = "auto"; ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`; };
  ta.addEventListener("input", autosize);
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });

  function drawSessions() {
    clear(side).append(
      h("button", { class: "btn small primary full", onclick: async () => { try { const r = await api.newSession(d.id); sid = r.session.id; sessionStorage.setItem(key, sid); await reload(); } catch (e) { toast(e.message, "warn"); } } }, icon("plus", 14), "New session"),
      h("div", { class: "s-list" }, sessions.length ? sessions.map((s) => h("button", { class: `s-item ${s.id === sid ? "on" : ""}`, onclick: async () => { sid = s.id; sessionStorage.setItem(key, sid); await reload(); } }, h("strong", null, s.title), h("small", null, `${s.mode === "onboarding" ? "Onboarding · " : ""}${ago(s.updatedAt)}`), s.summary ? h("small", { class: "s-sum" }, s.summary) : null)) : h("p", { class: "muted-p small" }, "No sessions yet. Say something to begin.")),
    );
  }

  async function reload() {
    sessions = await api.sessions(d.id);
    if (sid) ({ session, messages } = await api.session(d.id, sid));
    else { session = null; messages = []; }
    drawSessions();
    drawStrip();
    drawLog();
  }

  function drawStrip() {
    titleEl.textContent = session?.title || "New session";
    clear(strip);
    const inOb = session?.mode === "onboarding" && !session.ended;
    if (inOb) {
      const mins = Math.max(0, Math.round((Date.now() - Date.parse(session.createdAt)) / 60000));
      strip.append(h("div", { class: "callout onboarding" }, h("div", null, h("strong", null, "Onboarding"), h("p", null, `${mins} min in. About 15 minutes is typical, but there's no limit and you can continue another day.`)),
        h("div", { class: "row-actions" },
          h("button", { class: "btn small", onclick: skip }, "Skip this question"),
          h("button", { class: "btn small primary", onclick: finish }, "Finish & review profile"))));
    } else if (onboarding && !(session && session.mode === "onboarding" && !session.ended)) {
      strip.append(h("div", { class: "callout onboarding" }, h("div", null, h("strong", null, d.onboarding.status === "in_progress" ? "Onboarding is unfinished" : `${d.name} doesn't know you yet`), h("p", null, "A conversation of about 15 minutes lets it learn how you think before it advises. You can skip questions and continue over several sessions.")), h("button", { class: "btn primary", onclick: startOnboarding }, d.onboarding.status === "in_progress" ? "Resume onboarding" : "Begin onboarding")));
    }
  }

  async function startOnboarding() {
    try {
      const open = sessions.find((s) => s.mode === "onboarding" && !s.ended);
      const r = open ? { session: open } : await api.newSession(d.id, { mode: "onboarding" });
      sid = r.session.id;
      sessionStorage.setItem(key, sid);
      await reload();
      await state.refresh();
    } catch (e) { toast(e.message, "warn"); }
  }

  async function skip() {
    const lastQ = [...messages].reverse().find((m) => m.role === "director" && !m.kind);
    try {
      if (lastQ) await api.skipQuestion(d.id, sid, lastQ.text.slice(0, 280));
      ta.value = "Let's skip that one.";
      await send();
    } catch (e) { toast(e.message, "warn"); }
  }

  async function finish() {
    const wait = modal({ title: "Writing your profile", body: h("div", { class: "center" }, spinner(`${d.name} is writing up what it understood`)) });
    try {
      await api.finishOnboarding(d.id, sid);
      wait.close();
      await state.refresh();
      toast("Profile ready. Review it and correct anything that's wrong.");
      go(`#/d/${d.id}/profile`);
    } catch (e) { wait.close(); toast(e.message, "warn"); }
  }

  function bubble(m) {
    if (m.role === "user") return h("div", { class: "msg user" }, h("div", { class: "bubble" }, renderText(m.text), m.attachments?.length ? h("small", { class: "att" }, `Attached: ${m.attachments.map((a) => a.name).join(", ")}`) : null));
    if (m.role === "consult") {
      return h("div", { class: `consult ${m.blocked ? "blocked" : ""}` }, icon("users", 16), h("div", null, h("small", null, `${m.fromName} → ${m.toName}${m.question ? `: “${m.question}”` : ""}`), h("p", null, m.text)));
    }
    const el = h("div", { class: `msg director ${m.kind ? "kind-" + m.kind : ""}`, "data-id": m.id }, h("div", { class: "who" }, avatar(d, 30)), h("div", { class: "col" }, h("div", { class: "bubble" }, renderText(m.text)), h("div", { class: "extras" })));
    return el;
  }

  function drawLog() {
    clear(log);
    if (!messages.length) {
      log.append(h("div", { class: "welcome" }, avatar(d, 64), h("h2", null, d.name), h("p", null, d.description), d.responsibilities.length ? h("ul", { class: "resp" }, d.responsibilities.slice(0, 4).map((r) => h("li", null, r))) : null, h("p", { class: "muted-p small" }, "Try: “Let's talk about my approach.”  “Review my current plan.”  “Talk to the Basketball Director and see what we should prioritize.”")));
    }
    for (const m of messages) log.append(bubble(m));
    scrollDown();
  }
  const scrollDown = () => requestAnimationFrame(() => (log.scrollTop = log.scrollHeight));

  async function send(text) {
    const value = (text ?? ta.value).trim();
    if (!value || busy) return;
    busy = true;
    sendBtn.disabled = true;
    ta.value = "";
    autosize();
    const sent = attachments.splice(0);
    drawAttach();
    const tempUser = { role: "user", text: value, attachments: sent.map((a) => ({ name: a.name })) };
    log.querySelector(".welcome")?.remove();
    log.append(bubble(tempUser));
    const typing = h("div", { class: "msg director" }, h("div", { class: "who" }, avatar(d, 30)), h("div", { class: "col" }, h("div", { class: "bubble" }, spinner(`${d.name.replace(" Director", "")} is thinking`))));
    log.append(typing);
    scrollDown();
    try {
      const r = await api.send(d.id, sid, { text: value, attachments: sent });
      typing.remove();
      const newSession = !sid;
      sid = r.session.id;
      sessionStorage.setItem(key, sid);
      messages.push(r.userMessage, r.directorMessage, ...r.consults);
      session = r.session;
      const el = bubble(r.directorMessage);
      log.append(el);
      for (const c of r.consults) log.append(bubble(c));
      scrollDown();
      if (voiceRepliesOn()) speak(r.directorMessage.text);
      if (newSession) { sessions = await api.sessions(d.id); drawSessions(); }
      else { const i = sessions.findIndex((s) => s.id === sid); if (i >= 0) sessions[i] = r.session; drawSessions(); }
      extract(el.querySelector(".extras"));
    } catch (e) {
      typing.remove();
      const err = h("div", { class: "msg error" }, h("p", null, e.message), h("button", { class: "btn small", onclick: async () => { err.remove(); busy = false; sendBtn.disabled = false; try { await retry(value); } catch { /* shown by retry */ } } }, "Try again"));
      log.append(err);
      scrollDown();
    } finally {
      busy = false;
      sendBtn.disabled = false;
      if (!voiceRepliesOn()) ta.focus();
    }
  }

  async function retry(value) {
    busy = true;
    const typing = h("div", { class: "msg director" }, h("div", { class: "who" }, avatar(d, 30)), h("div", { class: "col" }, h("div", { class: "bubble" }, spinner("Trying again"))));
    log.append(typing);
    scrollDown();
    try {
      const r = await api.send(d.id, sid, { text: value, retry: true });
      typing.remove();
      sid = r.session.id;
      messages.push(r.directorMessage);
      const el = bubble(r.directorMessage);
      log.append(el);
      for (const c of r.consults) log.append(bubble(c));
      scrollDown();
      extract(el.querySelector(".extras"));
    } catch (e) {
      typing.remove();
      log.append(h("div", { class: "msg error" }, h("p", null, e.message)));
    } finally { busy = false; }
  }

  // After each reply the Director proposes memory updates. Verified statements
  // from the user are recorded; guesses wait for a decision. Shown inline so the
  // user can see and correct what was learned, in the place it was learned.
  async function extract(slot) {
    if (!slot || !sid) return;
    try {
      const r = await api.extract(d.id, sid);
      const any = r.applied.length || r.proposed.length || r.plans.length || r.assignments.length;
      if (!any) return;
      const card = h("div", { class: "memcard" }, h("div", { class: "mc-head" }, icon("brain", 16), h("strong", null, "Memory updates")), r.explanation ? h("p", { class: "mc-expl" }, r.explanation) : null);
      for (const a of r.applied) card.append(h("div", { class: "mc-row done" }, h("span", { class: "mc-tick" }, icon("check", 14)), h("div", null, h("span", { class: "mc-text" }, a.op === "retire" ? `Removed: ${a.memory.text}` : a.memory.text), h("div", { class: "mc-sub" }, provBadge(a.memory.provenance), h("small", null, `${a.memory.section} · recorded because you said it`))), h("button", { class: "link small", onclick: async (e) => { try { await api.retireMemory(d.id, a.memory.id); e.currentTarget.closest(".mc-row").remove(); } catch (er) { toast(er.message, "warn"); } } }, "Undo")));
      for (const p of r.proposed) card.append(h("div", { class: "mc-row" }, h("span", { class: "mc-tick ask" }, "?"), h("div", null, h("span", { class: "mc-text" }, p.op === "retire" ? `Remove: ${p.memory.text}` : p.memory.pendingChange?.text || p.memory.text), h("div", { class: "mc-sub" }, provBadge(p.memory.provenance), h("small", null, `${p.memory.section} · not confirmed. Treated as a guess until you say so`))), h("div", { class: "row-actions" }, h("button", { class: "btn small primary", onclick: async (e) => { await api.confirmMemory(d.id, p.memory.id); e.currentTarget.closest(".mc-row").classList.add("done"); e.currentTarget.parentElement.remove(); state.refresh(); } }, "Yes"), h("button", { class: "btn small", onclick: async (e) => { await api.dismissMemory(d.id, p.memory.id); e.currentTarget.closest(".mc-row").remove(); state.refresh(); } }, "No"))));
      for (const p of r.plans) card.append(h("div", { class: "mc-row done" }, h("span", { class: "mc-tick" }, icon("check", 14)), h("div", null, h("span", { class: "mc-text" }, `Drafted plan: ${p.title}`), h("div", { class: "mc-sub" }, h("small", null, "Proposed only. Nothing changes until you activate it.")), h("a", { class: "link small", href: `#/d/${d.id}/plans` }, "Review plan"))));
      for (const a of r.assignments) card.append(h("div", { class: "mc-row done" }, h("span", { class: "mc-tick" }, icon("check", 14)), h("div", null, h("span", { class: "mc-text" }, `Assignment queued: ${a.description}`), h("a", { class: "link small", href: `#/d/${d.id}/assignments` }, "Open assignments"))));
      slot.append(card);
      scrollDown();
      state.refresh();
    } catch {
      /* extraction is best effort: the conversation itself already succeeded */
    }
  }

  const chips = [
    ["Review my current plan", "Review my current plan."],
    ["Develop a plan", "I'd like you to help me develop a plan for: "],
    ["Research this", "Please research: "],
    ...(collabs[0] ? [[`Ask ${collabs[0].name.replace(" Director", "")}`, `Talk to the ${collabs[0].name} and see what we should prioritize.`]] : []),
  ];
  const chipRow = h("div", { class: "quick-chips" }, chips.map(([label, text]) => h("button", { class: "qchip", onclick: () => { ta.value = text; autosize(); ta.focus(); } }, label)));

  const composer = h("div", { class: "composer" },
    attachList,
    h("div", { class: "composer-row" }, h("button", { class: "icon-btn", "aria-label": "Attach a text file", onclick: () => fileInput.click() }, icon("attach", 20)), fileInput, ta, voiceToggle, mic, sendBtn),
  );

  const sessionsBtn = h("button", { class: "btn small only-mobile sessions-btn", onclick: () => { side.classList.toggle("open"); } }, "Sessions");
  root.append(h("div", { class: "convo" }, side, h("div", { class: "chat" }, h("div", { class: "chat-bar" }, sessionsBtn, titleEl, session && !session.ended && session.mode !== "onboarding" ? h("button", { class: "link small", onclick: async () => { await api.endSession(d.id, sid); toast("Session ended and summarized for next time."); reload(); } }, "End session") : null), strip, log, chipRow, composer)));
  drawSessions();
  drawStrip();
  drawLog();
  if (sessionStorage.getItem("autoMic") === "1") {
    sessionStorage.removeItem("autoMic");
    ta.focus();
    if (mic) toast("Tap the microphone to talk.");
  }
}

// ============================================================================
// SETTINGS
// ============================================================================
const COMM = ["Direct", "Analytical", "Supportive", "Challenging", "Calm", "Detailed", "Concise"];
const TRAITS = ["Professional", "Strategic", "Competitive", "Patient", "Analytical", "Motivational", "Skeptical"];
const APPROACH = ["Ask questions before making recommendations", "Challenge weak reasoning", "Explain decisions", "Prioritize evidence", "Be concise unless detail is requested"];
const CAT_LABEL = { philosophy: "Personal philosophy", preferences: "Preferences", goals: "Goals", history: "Previous decisions, plans and progress", constraints: "Important constraints", principles: "Director principles" };

export async function settingsTab(root, d, refresh) {
  const c = JSON.parse(JSON.stringify(d.config));
  const ov = state.overview;
  const others = ov.directors.filter((x) => x.id !== d.id && x.lifecycle === "active");
  let dirty = false;
  const mark = () => { dirty = true; saveBar.classList.add("show"); };
  const saveBar = h("div", { class: "save-bar" }, h("span", null, "Unsaved changes"), h("button", { class: "btn primary", onclick: save }, "Save changes"));

  async function save() {
    try { await api.updateDirector(d.id, c); toast("Saved."); dirty = false; await refresh(); } catch (e) { toast(e.message, "warn"); }
  }

  const bind = (el, get, set) => { el.addEventListener("input", () => { set(el.value); mark(); }); return el; };
  const sec = (title, hint, ...kids) => h("section", { class: "panel set-sec" }, h("div", { class: "sec-head" }, h("div", null, h("h2", null, title), hint ? h("p", { class: "muted-p small" }, hint) : null)), ...kids);

  const iconPick = chipSelect({ options: ICON_NAMES.map((n) => ({ value: n, label: n })), selected: [c.icon], single: true, onChange: (s) => { c.icon = s[0]; mark(); } });
  const hue = h("input", { type: "range", min: 0, max: 360, value: c.hue, "aria-label": "Accent colour", oninput: (e) => { c.hue = +e.target.value; mark(); e.target.style.setProperty("--h", c.hue); } });
  hue.style.setProperty("--h", c.hue);

  const identity = sec("Identity", "Who this Director is.",
    h("div", { class: "form" },
      field("Name", bind(h("input", { type: "text", value: c.name }), null, (v) => (c.name = v))),
      field("Department", (() => { const s = h("select", null, ov.departments.map((x) => h("option", { value: x.id, selected: x.id === c.departmentId }, x.name))); s.addEventListener("change", () => { c.departmentId = s.value; mark(); }); return s; })()),
      field("Description", bind(h("input", { type: "text", value: c.description }), null, (v) => (c.description = v))),
      field("Current primary objective", bind(h("input", { type: "text", value: c.objective }), null, (v) => (c.objective = v))),
      field("Icon", iconPick), field("Accent", hue),
    ));

  const behavior = sec("Behavior", "Personality, communication style, instructions and expertise.",
    h("div", { class: "form" },
      field("Communication style", chipSelect({ options: COMM, selected: c.personality.communication, onChange: mark })),
      field("Personality", chipSelect({ options: TRAITS, selected: c.personality.traits, onChange: mark })),
      field("Interaction approach", chipSelect({ options: APPROACH, selected: c.personality.approach, onChange: mark })),
      field("In your own words", bind(h("textarea", { rows: 3, value: c.personality.custom, placeholder: "Be demanding and analytical. Don't just agree with me." }), null, (v) => (c.personality.custom = v))),
      field("Behavioral instructions (what the Director is actually told)", bind(h("textarea", { rows: 5, value: c.personality.instructions }), null, (v) => (c.personality.instructions = v)), "If you change the selections above and clear this box, the instructions are regenerated from them."),
      field("Responsibilities", listEditor({ items: c.responsibilities, onChange: mark, placeholder: "Add a responsibility…" })),
      field("Does NOT manage", listEditor({ items: c.exclusions, onChange: mark, placeholder: "Add something it must leave to others…" })),
      field("Strong expertise", listEditor({ items: c.expertise.strong, onChange: mark, placeholder: "Add an area of strength…" })),
      field("Be cautious about", listEditor({ items: c.expertise.cautious, onChange: mark, placeholder: "Add an area to be careful with…" })),
    ));

  const memory = sec("Memory", "What this Director remembers. Switching a category off stops it being used; existing records are kept.",
    h("div", { class: "toggles" }, Object.keys(CAT_LABEL).map((k) => toggleRow(CAT_LABEL[k], c.memory.categories[k] !== false, (v) => { c.memory.categories[k] = v; mark(); })), toggleRow("Remember past conversations (session summaries)", c.memory.pastConversations !== false, (v) => { c.memory.pastConversations = v; mark(); })),
    h("div", { class: "row-actions" }, h("a", { class: "btn small", href: `#/d/${d.id}/profile` }, "Review memory"), h("a", { class: "btn small", href: `#/d/${d.id}/history` }, "Conversation history")));

  const levels = c.permissions.levels;
  const sel = (opts, cur, on) => { const s = h("select", null, opts.map(([v, l]) => h("option", { value: v, selected: v === cur }, l))); s.addEventListener("change", () => { on(s.value); mark(); }); return s; };
  const permissions = sec("Permissions", "What this Director can read and do. Directors can never bypass these.",
    h("div", { class: "form" },
      field("Connected apps it may read", h("div", { class: "toggles" }, ov.apps.map((a) => toggleRow(`${a.name}${a.connected ? "" : "  (not connected yet)"}`, c.permissions.dataAccess.includes(a.id), (v) => { const s = new Set(c.permissions.dataAccess); v ? s.add(a.id) : s.delete(a.id); c.permissions.dataAccess = [...s]; mark(); }))), "Granting an app prepares the permission. Data flows only once that app is attached to the hub."),
      field("Level 1: analyze, recommend, prepare reports, organize its own drafts", sel([["auto", "Automatic"], ["deny", "Not allowed"]], levels.l1, (v) => (levels.l1 = v))),
      field("Level 2: change a plan, modify a schedule, commit across departments", sel([["approval", "Needs my approval"], ["deny", "Not allowed"]], levels.l2, (v) => (levels.l2 = v))),
      field("Level 3: delete information, send communications, purchases", sel([["explicit", "Needs my explicit authorization"], ["deny", "Not allowed"]], levels.l3, (v) => (levels.l3 = v))),
      toggleRow("Allow web research (uses read-only web search)", c.permissions.research, (v) => { c.permissions.research = v; mark(); }),
    ));

  const collab = sec("Collaboration", "Which Directors this one may consult directly. JARVIS can always coordinate any Director.",
    h("div", { class: "form" }, field("Approved Directors", chipSelect({ options: others.map((o) => ({ value: o.id, label: o.name.replace(" Director", "") })), selected: c.collaboration.allowed, onChange: mark })), field("Collaboration rules", bind(h("textarea", { rows: 2, value: c.collaboration.rules, placeholder: "Always involve Recovery before changing training load." }), null, (v) => (c.collaboration.rules = v)))));

  const live = d.lifecycle === "active";
  const management = sec("Management", `Configuration version ${d.version}${d.versions.length ? `. Earlier versions: ${d.versions.map((v) => new Date(v.at).toLocaleDateString()).join(", ")}` : ""}.`,
    h("div", { class: "row-actions wrap" },
      h("button", { class: "btn", onclick: async () => { await api.setStatus(d.id, live ? "paused" : "active"); refresh(); } }, live ? "Pause Director" : "Resume Director"),
      h("button", { class: "btn", onclick: async () => { if (await confirmDialog({ title: `Archive ${d.name}?`, message: "It leaves Headquarters but keeps its memory, plans and history. Restore it from the Archived section on Headquarters.", confirmLabel: "Archive" })) { await api.setStatus(d.id, "archived"); await state.refresh(); go("#/"); } } }, "Archive"),
      h("button", { class: "btn", onclick: async () => { const x = await api.duplicate(d.id); toast(`Created ${x.name} (configuration only. No memory is copied).`); await state.refresh(); go(`#/d/${x.id}/settings`); } }, "Duplicate configuration"),
      h("a", { class: "btn", href: api.exportUrl(d.id) }, "Export profile"),
      h("button", { class: "btn danger", onclick: () => deleteDialog(d, others) }, "Delete Director…"),
    ));

  root.append(identity, behavior, memory, permissions, collab, management, saveBar);
  window.onbeforeunload = () => (dirty ? "You have unsaved changes." : undefined);
  onLeave(() => (window.onbeforeunload = null));
}

function toggleRow(label, on, set) {
  const cb = h("input", { type: "checkbox", checked: on, onchange: (e) => set(e.target.checked) });
  return h("label", { class: "toggle-row" }, h("span", null, label), h("span", { class: "switch" }, cb, h("i")));
}

async function deleteDialog(d, others) {
  const [plans, mem, sess, know] = await Promise.all([api.plans(d.id), api.memory(d.id), api.sessions(d.id), api.knowledge(d.id)]);
  let disposition = "preserve";
  const target = h("select", null, others.map((o) => h("option", { value: o.id }, o.name)));
  const name = h("input", { type: "text", placeholder: d.name, "aria-label": "Type the Director's name to confirm" });
  const explain = h("p", { class: "muted-p" });
  const msgs = {
    preserve: `Keeps everything in a hidden vault: ${mem.length} memory items, ${sess.length} conversations, ${plans.length} plans, ${know.length} knowledge items. ${d.name} disappears from Headquarters and stops working. You can still export it.`,
    transfer: `Moves its ${plans.length} plans, assignments and ${know.length} knowledge items to the Director you choose. Its personal memory (${mem.length}) and ${sess.length} conversations stay in the hidden vault, because they describe how you work with this specific Director.`,
    erase: `Permanently deletes ${mem.length} memory items, ${sess.length} conversations, ${plans.length} plans and ${know.length} knowledge items. This cannot be undone. Consider exporting first.`,
  };
  const draw = () => { explain.textContent = msgs[disposition]; target.parentElement.classList.toggle("hidden", disposition !== "transfer"); };
  const radios = [["preserve", "Delete the Director, preserve its records"], ["transfer", "Delete the Director, transfer its work"], ["erase", "Delete everything permanently"]].map(([v, l]) => h("label", { class: "radio" }, h("input", { type: "radio", name: "disp", value: v, checked: v === "preserve", onchange: () => { disposition = v; draw(); } }), h("span", null, l)));
  const m = modal({ title: `Delete ${d.name}`, body: h("div", { class: "form" }, h("div", { class: "radios" }, radios), explain, field("Transfer to", target), field(`Type "${d.name}" to confirm`, name)), actions: [h("button", { class: "btn", onclick: () => m.close() }, "Cancel"), h("button", { class: "btn danger", onclick: async () => { try { await api.remove(d.id, { disposition, transferTo: target.value, confirmName: name.value }); m.close(); toast(`${d.name} deleted.`); await state.refresh(); go("#/"); } catch (e) { toast(e.message, "warn"); } } }, "Delete")] });
  draw();
}
