import { api, state } from "./client.js";
import { h, clear, icon, avatar, toast, spinner, listEditor, chipSelect, ICON_NAMES } from "./ui.js";
import { go } from "./app.js";
import { field } from "./tabs.js";
import { createDictation, voiceInputSupported } from "./voice.js";

const STEPS = [
  ["define", "Define"],
  ["responsibilities", "Responsibilities"],
  ["personality", "Personality"],
  ["expertise", "Expertise"],
  ["memory", "Memory"],
  ["permissions", "Permissions"],
  ["collaboration", "Collaboration"],
  ["review", "Review"],
];
const COMM = ["Direct", "Analytical", "Supportive", "Challenging", "Calm", "Detailed", "Concise"];
const TRAITS = ["Professional", "Strategic", "Competitive", "Patient", "Analytical", "Motivational", "Skeptical"];
const APPROACH = ["Ask questions before making recommendations", "Challenge weak reasoning", "Explain decisions", "Prioritize evidence", "Be concise unless detail is requested"];
const CAT = { philosophy: "Personal philosophy", preferences: "Preferences", goals: "Goals", history: "Previous decisions, plans and progress", constraints: "Important constraints", principles: "Director principles" };

// The Creation Studio. State lives in `cfg` until the last step; nothing is
// created until the user confirms the review.
export async function renderStudio(root) {
  const ov = state.overview;
  let step = 0;
  let cfg = null;
  let source = "";
  const prefill = sessionStorage.getItem("studioPrefill") || "";
  sessionStorage.removeItem("studioPrefill");

  const page = h("div", { class: "page studio" });
  root.append(page);

  const draw = () => {
    clear(page);
    page.append(
      h("header", { class: "studio-head" }, h("a", { class: "icon-btn back", href: "#/", "aria-label": "Cancel and go back" }, icon("back", 22)), h("div", null, h("p", { class: "eyebrow" }, "Director Creation Studio"), h("h1", null, STEPS[step][1]))),
      h("ol", { class: "steps", "aria-label": "Steps" }, STEPS.map(([, label], i) => h("li", { class: `${i === step ? "on" : ""} ${i < step ? "done" : ""}`, "aria-current": i === step ? "step" : null }, h("span", null, String(i + 1)), h("em", null, label)))),
    );
    const body = h("section", { class: "studio-body" });
    page.append(body);
    if (step === 0) defineStep(body);
    else steps[STEPS[step][0]](body);
    if (step > 0) {
      page.append(h("footer", { class: "studio-foot" },
        h("button", { class: "btn", onclick: () => { step--; draw(); } }, "Back"),
        step < STEPS.length - 1 ? h("button", { class: "btn primary", onclick: () => { if (validate()) { step++; draw(); } } }, "Continue") : h("button", { class: "btn primary", id: "create-btn", onclick: create }, "Create Director"),
      ));
    }
  };

  function validate() {
    const s = STEPS[step][0];
    if (s === "responsibilities" && !cfg.responsibilities.filter((x) => x.trim()).length) { toast("Add at least one responsibility so this Director has a clear lane.", "warn"); return false; }
    if (!cfg.name.trim()) { toast("Give the Director a name.", "warn"); return false; }
    return true;
  }

  // ---- Step 1: define ------------------------------------------------------
  function defineStep(body) {
    const input = h("textarea", { rows: 4, placeholder: "I want a Mental Performance Director who helps me develop confidence, composure, focus, and mental toughness for basketball.", value: prefill, "aria-label": "Describe the Director" });
    let mic;
    const dict = voiceInputSupported ? createDictation({ onInterim: (t) => (input.value = t), onFinal: (t) => (input.value = t), onState: (on) => mic.classList.toggle("live", on) }) : null;
    if (dict) mic = h("button", { class: "mic-btn", "aria-label": "Speak", onclick: () => (dict.listening ? dict.stop() : dict.start()) }, icon("mic", 22));
    const status = h("div");
    const generate = async (templateId) => {
      clear(status).append(h("div", { class: "callout" }, spinner("JARVIS is drafting the Director")));
      try {
        const r = await api.studioPropose({ description: input.value, templateId });
        cfg = r.proposal;
        source = r.source;
        if (r.warning) toast(r.warning, "warn");
        step = 1;
        draw();
      } catch (e) { clear(status).append(h("p", { class: "error-text" }, e.message)); }
    };
    body.append(
      h("h2", { class: "q" }, "What kind of Director do you want to create?"),
      h("p", { class: "muted-p" }, "Describe it naturally. JARVIS will draft the responsibilities, personality and expertise. You can change everything."),
      h("div", { class: "composer-row" }, input, mic),
      h("div", { class: "row-actions" }, h("button", { class: "btn primary", onclick: () => generate() }, "Draft this Director")),
      status,
      h("h3", { class: "templ-title" }, "Or start from a template"),
      h("div", { class: "templates" }, ov.templates.map((t) => h("button", { class: "tcard", style: { "--h": t.hue }, onclick: () => generate(t.id) }, avatar(t, 40), h("span", null, h("strong", null, t.title), h("small", null, t.description))))),
    );
    if (prefill) setTimeout(() => input.focus(), 50);
  }

  async function refine(stepKey, instruction, redraw) {
    const t = toast("JARVIS is working on that…");
    void t;
    try {
      const { patch } = await api.studioRefine({ step: stepKey, config: cfg, instruction });
      Object.assign(cfg, patch);
      redraw();
    } catch (e) { toast(e.message, "warn"); }
  }
  const refineBox = (stepKey, placeholder, redraw) => {
    const i = h("input", { type: "text", placeholder, "aria-label": "Ask JARVIS to change this step" });
    const go2 = () => { if (i.value.trim()) { const v = i.value; i.value = ""; refine(stepKey, v, redraw); } };
    i.addEventListener("keydown", (e) => e.key === "Enter" && go2());
    return h("div", { class: "refine" }, icon("spark", 16), i, h("button", { class: "btn small", onclick: go2 }, "Ask JARVIS"));
  };

  const steps = {
    responsibilities(body) {
      const redraw = () => { clear(body); steps.responsibilities(body); };
      body.append(
        source === "fallback" || source === "template" ? h("p", { class: "muted-p small" }, source === "template" ? "From the template. Adjust anything." : "JARVIS could not draft this. Fill it in below.") : h("p", { class: "muted-p small" }, "Drafted by JARVIS from your description. Edit freely."),
        h("div", { class: "form" },
          h("div", { class: "two" }, field("Name", h("input", { type: "text", value: cfg.name, oninput: (e) => (cfg.name = e.target.value) })), field("Department", (() => { const s = h("select", null, [...ov.departments.map((x) => h("option", { value: x.id, selected: x.id === cfg.departmentId && !cfg.newDepartment }, x.name)), cfg.newDepartment ? h("option", { value: "__new", selected: true }, `${cfg.newDepartment} (new)`) : null]); s.addEventListener("change", () => { if (s.value === "__new") return; cfg.departmentId = s.value; delete cfg.newDepartment; }); return s; })())),
          field("One-line description", h("input", { type: "text", value: cfg.description, oninput: (e) => (cfg.description = e.target.value) })),
          field("Primary responsibilities", listEditor({ items: cfg.responsibilities, onChange: () => {}, placeholder: "Add a responsibility…" })),
          field("What it should NOT manage", listEditor({ items: cfg.exclusions, onChange: () => {}, placeholder: "e.g. Does not create physical training programs" }), "This keeps Directors from overlapping and stepping on each other."),
        ),
        refineBox("responsibilities", "e.g. Add pressure management and make it exclude anything about nutrition", redraw),
      );
    },
    personality(body) {
      const redraw = () => { clear(body); steps.personality(body); };
      const p = cfg.personality;
      body.append(
        h("div", { class: "form" },
          field("Communication style", chipSelect({ options: COMM, selected: p.communication, onChange: () => {} })),
          field("Personality", chipSelect({ options: TRAITS, selected: p.traits, onChange: () => {} })),
          field("Interaction approach", chipSelect({ options: APPROACH, selected: p.approach, onChange: () => {} })),
          field("Describe it in your own words", h("textarea", { rows: 3, value: p.custom, placeholder: "I want this Director to be demanding and analytical. Don't just agree with me. Challenge my thinking when necessary, but explain why.", oninput: (e) => (p.custom = e.target.value) })),
          field("Behavioral instructions JARVIS will give the Director", h("textarea", { rows: 5, value: p.instructions, placeholder: "Leave empty to generate from your selections.", oninput: (e) => (p.instructions = e.target.value) })),
        ),
        h("div", { class: "row-actions" }, h("button", { class: "btn", onclick: () => refine("personality", `Convert this into behavioral instructions: ${p.custom || p.communication.concat(p.traits, p.approach).join(", ")}`, redraw) }, "Have JARVIS write the instructions")),
        refineBox("personality", "e.g. More blunt, but never harsh about mistakes", redraw),
      );
    },
    expertise(body) {
      const redraw = () => { clear(body); steps.expertise(body); };
      body.append(
        h("div", { class: "form" }, field("Where it has strong knowledge", listEditor({ items: cfg.expertise.strong, onChange: () => {}, placeholder: "Add an area of expertise…" })), field("Where it should be cautious or defer", listEditor({ items: cfg.expertise.cautious, onChange: () => {}, placeholder: "Add a limit…" }), "Honest limits matter as much as strengths.")),
        refineBox("expertise", "e.g. Strong on plyometrics and deceleration; cautious about injuries", redraw),
        h("h3", { class: "templ-title" }, "Onboarding questions"),
        h("p", { class: "muted-p small" }, "The Director asks these in its first conversation, adapting to your answers."),
        listEditor({ items: cfg.questions, onChange: () => {}, placeholder: "Add a question…", ordered: true }),
      );
    },
    memory(body) {
      cfg.memory = cfg.memory || { categories: {}, pastConversations: true };
      body.append(h("p", { class: "muted-p" }, "Memory is on by default for what's relevant. After conversations the Director proposes structured updates, keeping your original words, a confirmation status, the date and a revision history. You can edit or remove any of it."),
        h("div", { class: "toggles panel" }, Object.keys(CAT).map((k) => toggle(CAT[k], cfg.memory.categories[k] !== false, (v) => (cfg.memory.categories[k] = v))), toggle("Remember past conversations (session summaries)", cfg.memory.pastConversations !== false, (v) => (cfg.memory.pastConversations = v))));
    },
    permissions(body) {
      const lv = (cfg.permissions.levels = cfg.permissions.levels || {});
      const sel = (opts, cur, on) => { const s = h("select", null, opts.map(([v, l]) => h("option", { value: v, selected: v === (cur || opts[0][0]) }, l))); s.addEventListener("change", () => on(s.value)); return s; };
      body.append(h("div", { class: "form" },
        field("Connected apps it may read", h("div", { class: "toggles panel" }, ov.apps.map((a) => toggle(`${a.name}${a.connected ? "" : "  (not connected yet)"}`, cfg.permissions.dataAccess.includes(a.id), (v) => { const s = new Set(cfg.permissions.dataAccess); v ? s.add(a.id) : s.delete(a.id); cfg.permissions.dataAccess = [...s]; }))), "Directors never see an app you haven't granted."),
        h("div", { class: "levels" },
          levelCard(1, "Automatic", "Analyze information, generate recommendations, prepare reports, organize its own plans.", sel([["auto", "Allowed"], ["deny", "Not allowed"]], lv.l1, (v) => (lv.l1 = v))),
          levelCard(2, "Approval required", "Change an existing plan, modify a schedule, create commitments affecting other departments.", sel([["approval", "Ask me first"], ["deny", "Not allowed"]], lv.l2, (v) => (lv.l2 = v))),
          levelCard(3, "Explicit authorization", "Delete information, send communications, make purchases, other consequential actions.", sel([["explicit", "Needs my explicit yes"], ["deny", "Not allowed"]], lv.l3, (v) => (lv.l3 = v))),
        ),
        toggle("Allow web research (read-only web search)", !!cfg.permissions.research, (v) => (cfg.permissions.research = v)),
        h("p", { class: "muted-p small" }, "Directors cannot bypass these. Anything Level 2 or 3 goes through JARVIS and your approval."),
      ));
    },
    collaboration(body) {
      const others = ov.directors.filter((d) => d.lifecycle === "active");
      cfg.collaboration = cfg.collaboration || { allowed: [], rules: "" };
      body.append(h("div", { class: "form" }, field("Directors it can work with directly", chipSelect({ options: others.map((o) => ({ value: o.id, label: o.name.replace(" Director", "") })), selected: cfg.collaboration.allowed, onChange: () => {} }), "JARVIS remains available to coordinate every Director regardless. You can change this later."), field("Collaboration rules (optional)", h("textarea", { rows: 2, value: cfg.collaboration.rules || "", placeholder: "Always involve Recovery before changing training load.", oninput: (e) => (cfg.collaboration.rules = e.target.value) }))));
    },
    review(body) {
      const dep = ov.departments.find((d) => d.id === cfg.departmentId)?.name || cfg.newDepartment || "—";
      const apps = cfg.permissions.dataAccess.map((id) => ov.apps.find((a) => a.id === id)?.name).filter(Boolean);
      const collabNames = cfg.collaboration.allowed.map((id) => state.director(id)?.name).filter(Boolean);
      const off = Object.keys(CAT).filter((k) => cfg.memory?.categories?.[k] === false);
      const row = (k, v) => h("div", { class: "rv-row" }, h("dt", null, k), h("dd", null, v));
      const list = (a) => (a.length ? h("ul", null, a.map((x) => h("li", null, x))) : "None");
      cfg.icon = cfg.icon || "spark";
      body.append(
        h("div", { class: "review-head", style: { "--h": cfg.hue ?? 190 } }, avatar(cfg, 64), h("div", null, h("h2", null, cfg.name), h("p", { class: "muted-p" }, `${dep} · ${cfg.description}`))),
        field("Icon", chipSelect({ options: ICON_NAMES.map((n) => ({ value: n, label: n })), selected: [cfg.icon], single: true, onChange: (s) => (cfg.icon = s[0] || cfg.icon) })),
        h("dl", { class: "rv panel" },
          row("Responsibilities", list(cfg.responsibilities)), row("Does not manage", list(cfg.exclusions)),
          row("Strong expertise", list(cfg.expertise.strong)), row("Cautious about", list(cfg.expertise.cautious)),
          row("Personality", [cfg.personality.communication.concat(cfg.personality.traits).join(", ") || "Default", h("p", { class: "muted-p small" }, cfg.personality.instructions || cfg.personality.custom || "Instructions will be generated from the selections.")]),
          row("Memory", off.length ? `On, except: ${off.map((k) => CAT[k]).join(", ")}` : "On for all categories"),
          row("Data access", apps.length ? apps.join(", ") : "No apps"),
          row("Actions", `L1 ${cfg.permissions.levels?.l1 === "deny" ? "off" : "automatic"} · L2 ${cfg.permissions.levels?.l2 === "deny" ? "off" : "needs approval"} · L3 ${cfg.permissions.levels?.l3 === "deny" ? "off" : "explicit authorization"}`),
          row("Collaboration", collabNames.length ? collabNames.join(", ") : "JARVIS only"),
        ),
        h("p", { class: "jarvis-say" }, `JARVIS: "I've drafted ${cfg.name}. It will start by interviewing you so it learns how you think instead of assuming. Shall I create it?"`),
      );
    },
  };

  const toggle = (label, on, set) => {
    const cb = h("input", { type: "checkbox", checked: on, onchange: (e) => set(e.target.checked) });
    return h("label", { class: "toggle-row" }, h("span", null, label), h("span", { class: "switch" }, cb, h("i")));
  };
  const levelCard = (n, title, text, control) => h("div", { class: `level l${n}` }, h("div", null, h("b", null, `Level ${n}`), h("strong", null, title), h("p", null, text)), control);

  async function create() {
    const btn = document.getElementById("create-btn");
    btn.disabled = true;
    try {
      const d = await api.create(cfg);
      await state.refresh();
      toast(`${d.name} is ready. Start its onboarding.`);
      go(`#/d/${d.id}/conversation`);
    } catch (e) { toast(e.message, "warn"); btn.disabled = false; }
  }

  draw();
}
