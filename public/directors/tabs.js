import { api, state } from "./client.js";
import { h, clear, icon, ago, toast, modal, confirmDialog, promptDialog, provBadge, emptyState, chipSelect, renderText, spinner } from "./ui.js";
import { onLeave, go } from "./app.js";

const SECTIONS = [
  ["philosophy", "Philosophy", "Beliefs, preferred approaches, principles, what you value and disagree with."],
  ["preferences", "Preferences", "Methods, communication style, likes and dislikes."],
  ["goals", "Goals", "Long and short-term objectives, targets, milestones."],
  ["history", "History", "Previous plans, decisions, experiences, progress."],
  ["constraints", "Constraints", "Schedule, resources, limitations, things to keep in mind."],
  ["principles", "Director principles", "Rules this Director should follow, priorities, approaches to avoid."],
];

const errToast = (e) => toast(e.message || "Something went wrong.", "warn");

// ============================================================================
// TAB 2 — INTELLIGENCE PROFILE
// ============================================================================
export async function profileTab(root, d) {
  const items = await api.memory(d.id);
  const render = async () => {
    const list = await api.memory(d.id);
    clear(root);
    root.append(
      h(
        "div",
        { class: "legend" },
        h("strong", null, "How to read this"),
        h("span", null, provBadge("stated"), " you said it"),
        h("span", null, provBadge("confirmed"), " an interpretation you approved"),
        h("span", null, provBadge("inferred"), " a guess. Not treated as your view until you confirm"),
        h("span", null, provBadge("recommendation"), " a suggestion from the Director"),
      ),
    );
    if (d.profileDoc) root.append(profileDoc(d, render));
    else if (d.onboarding.status !== "complete") {
      root.append(h("div", { class: "callout" }, h("strong", null, `${d.name} hasn't written a profile yet.`), h("p", null, "Onboarding is a conversation where the Director learns how you think. It then writes up what it understood for you to correct."), h("a", { class: "btn primary", href: `#/d/${d.id}/conversation` }, "Go to conversation")));
    }
    for (const [key, label, hint] of SECTIONS) {
      const mine = list.filter((m) => m.section === key);
      const off = d.config.memory.categories[key] === false;
      const sec = h("section", { class: "panel profile-sec" }, h("div", { class: "sec-head" }, h("div", null, h("h2", null, label), h("p", { class: "muted-p small" }, hint)), off ? h("span", { class: "pill off" }, "Not remembered") : null));
      if (!mine.length) sec.append(h("p", { class: "muted-p empty-line" }, off ? "This category is switched off in settings." : "Nothing recorded yet."));
      for (const m of mine) sec.append(memoryRow(d, m, render));
      if (!off) sec.append(addRow(d, key, render));
      root.append(sec);
    }
  };
  void items;
  await render();
}

function profileDoc(d, rerender) {
  const p = d.profileDoc;
  return h(
    "section",
    { class: "panel doc" },
    h("div", { class: "sec-head" }, h("div", null, h("p", { class: "eyebrow" }, "Director intelligence profile"), h("h2", null, `What ${d.name} understands about you`)), p.confirmedAt ? h("span", { class: "pill ok" }, `Confirmed ${ago(p.confirmedAt)}`) : h("span", { class: "pill warn" }, "Awaiting your review")),
    h("p", { class: "doc-summary" }, p.summary || "No summary was written."),
    p.unanswered.length ? h("div", null, h("h4", null, "Still unanswered"), h("ul", null, p.unanswered.map((u) => h("li", null, u)))) : null,
    p.recommendations.length ? h("div", null, h("h4", null, "Initial recommendations ", provBadge("recommendation")), h("ul", null, p.recommendations.map((u) => h("li", null, u)))) : null,
    h("p", { class: "muted-p small" }, "Review the items below. Edit anything that's wrong, dismiss what isn't you, then confirm. Unconfirmed items stay labeled as guesses."),
    h("div", { class: "row-actions" },
      !p.confirmedAt ? h("button", { class: "btn primary", onclick: async () => { try { const r = await api.confirmProfile(d.id); d.profileDoc = r.profileDoc; toast(`Confirmed. ${r.confirmed} item${r.confirmed === 1 ? "" : "s"} promoted.`); await state.refresh(); rerender(); } catch (e) { errToast(e); } } }, "Confirm this profile") : null,
      h("button", { class: "btn", onclick: async () => { if (!(await confirmDialog({ title: "Run onboarding again?", message: "Starts a new onboarding conversation. Nothing you've confirmed is lost; new answers are added or proposed as changes.", confirmLabel: "Start" }))) return; try { const s = await api.newSession(d.id, { mode: "onboarding" }); sessionStorage.setItem(`dir.session.${d.id}`, s.session.id); go(`#/d/${d.id}/conversation`); } catch (e) { errToast(e); } } }, "Repeat onboarding"),
    ),
  );
}

function memoryRow(d, m, rerender) {
  const act = (fn) => async () => { try { await fn(); await state.refresh(); await rerender(); } catch (e) { errToast(e); } };
  const row = h("div", { class: `mem ${m.status === "proposed" ? "pending" : ""}` });
  const view = () => {
    clear(row);
    row.append(
      h("div", { class: "mem-main" },
        h("div", { class: "mem-badges" }, provBadge(m.provenance), m.status === "proposed" ? h("span", { class: "pill warn" }, "Needs your review") : null, m.autoRecorded ? h("span", { class: "pill" }, "Recorded from chat") : null),
        h("p", { class: "mem-text" }, m.text),
        m.source?.quote ? h("p", { class: "mem-quote" }, `From your words: “${m.source.quote}”`) : m.source?.note ? h("p", { class: "mem-quote" }, m.source.note) : null,
        m.pendingChange ? h("div", { class: "proposed-change" }, h("strong", null, m.pendingChange.op === "retire" ? "Proposed: remove this item" : "Proposed change:"), m.pendingChange.text ? h("p", null, m.pendingChange.text) : null, m.pendingChange.quote ? h("p", { class: "mem-quote" }, `Because you said: “${m.pendingChange.quote}”`) : null) : null,
      ),
      h("div", { class: "mem-actions" },
        m.status === "proposed" || m.pendingChange ? h("button", { class: "btn small primary", onclick: act(() => api.confirmMemory(d.id, m.id)) }, "Confirm") : null,
        m.status === "proposed" || m.pendingChange ? h("button", { class: "btn small", onclick: act(() => api.dismissMemory(d.id, m.id)) }, "Dismiss") : null,
        h("button", { class: "icon-btn", "aria-label": "Edit", onclick: edit }, icon("edit", 16)),
        h("button", { class: "icon-btn", "aria-label": "Remove", onclick: async () => { if (await confirmDialog({ title: "Remove this item?", message: "The Director will stop using it. The change stays in history.", confirmLabel: "Remove", danger: true })) act(() => api.retireMemory(d.id, m.id))(); } }, icon("trash", 16)),
        m.revisions?.length ? h("button", { class: "link small", onclick: () => revisions() }, `${m.revisions.length} revision${m.revisions.length === 1 ? "" : "s"}`) : null,
      ),
    );
  };
  const edit = () => {
    const ta = h("textarea", { rows: 3, value: m.text });
    clear(row).append(h("div", { class: "mem-edit" }, ta, h("div", { class: "row-actions" }, h("button", { class: "btn small primary", onclick: act(() => api.editMemory(d.id, m.id, { text: ta.value })) }, "Save (marks as stated by you)"), h("button", { class: "btn small", onclick: view }, "Cancel"))));
    ta.focus();
  };
  const revisions = () => modal({ title: "Revision history", body: h("div", { class: "revs" }, [...m.revisions].reverse().map((r) => h("div", { class: "rev" }, h("time", null, new Date(r.at).toLocaleString()), h("span", null, `${r.by}${r.note ? ` · ${r.note}` : ""}`), r.before?.text !== undefined ? h("p", null, `Was: ${r.before.text}`) : r.before?.status ? h("p", null, `Status was: ${r.before.status}`) : null)), h("div", { class: "rev" }, h("time", null, new Date(m.createdAt).toLocaleString()), h("span", null, "Created"), h("p", null, `Now: ${m.text}`))) });
  view();
  return row;
}

function addRow(d, section, rerender) {
  const input = h("input", { type: "text", placeholder: "Add something yourself…", "aria-label": `Add to ${section}` });
  const add = async () => {
    if (!input.value.trim()) return;
    try { await api.addMemory(d.id, { section, text: input.value }); await rerender(); } catch (e) { errToast(e); }
  };
  input.addEventListener("keydown", (e) => e.key === "Enter" && add());
  return h("div", { class: "add-row" }, input, h("button", { class: "btn small", onclick: add }, "Add"));
}

// ============================================================================
// TAB 3 — PLANS
// ============================================================================
const PLAN_STATUSES = ["proposed", "active", "paused", "completed", "archived"];

export async function plansTab(root, d) {
  const others = state.overview.directors.filter((x) => x.id !== d.id && x.lifecycle === "active");
  const render = async () => {
    const plans = await api.plans(d.id);
    clear(root);
    root.append(
      h("div", { class: "tab-head" },
        h("p", { class: "muted-p" }, "Everything this Director is developing or managing. Revising an active plan goes through your approval; a new draft only ever starts as proposed."),
        h("div", { class: "row-actions" },
          h("button", { class: "btn", onclick: async () => { const r = await promptDialog({ title: `Ask ${d.name} for a plan`, label: "What should the plan achieve?", placeholder: "Develop a six-week plan to become more explosive", confirmLabel: "Draft plan" }); if (!r) return; const wait = h("div", { class: "callout" }, spinner(`${d.name} is drafting`)); root.prepend(wait); try { const p = await api.generatePlan(d.id, r); await state.refresh(); await render(); editPlan(p); } catch (e) { wait.remove(); errToast(e); } } }, "Ask Director to develop a plan"),
          h("button", { class: "btn primary", onclick: () => editPlan(null) }, icon("plus", 16), "New plan"),
        ),
      ),
    );
    if (!plans.length) root.append(emptyState("No plans yet", "Ask the Director to develop one, or start your own."));
    const grid = h("div", { class: "cards" });
    for (const p of plans) {
      const done = p.tasks.filter((t) => t.done).length;
      grid.append(h("article", { class: "card plan", tabindex: "0", onclick: () => editPlan(p), onkeydown: (e) => e.key === "Enter" && editPlan(p) },
        h("div", { class: "card-top" }, h("h3", null, p.title), h("span", { class: `chip pl-${p.status}` }, p.status)),
        h("p", { class: "muted-p" }, p.objective || "No objective set."),
        p.tasks.length ? h("div", { class: "progress", "aria-label": `${done} of ${p.tasks.length} tasks done` }, h("i", { style: { width: `${(done / p.tasks.length) * 100}%` } })) : null,
        h("div", { class: "card-foot" }, h("span", null, `${done}/${p.tasks.length} tasks`), h("span", null, `${p.milestones.filter((m) => m.done).length}/${p.milestones.length} milestones`), h("span", null, `Updated ${ago(p.updatedAt)}`), p.origin !== "user" ? h("span", { class: "pill" }, p.origin === "collaboration" ? "From a meeting" : "Drafted by Director") : null),
      ));
    }
    root.append(grid);
  };

  function editPlan(plan) {
    const p = plan ? JSON.parse(JSON.stringify(plan)) : { title: "", objective: "", strategy: "", status: "active", milestones: [], tasks: [], timeline: { start: "", end: "" }, measurements: [], connectedDirectors: [] };
    const f = {
      title: h("input", { type: "text", value: p.title, placeholder: "Plan title" }),
      objective: h("textarea", { rows: 2, value: p.objective, placeholder: "What is this plan trying to achieve?" }),
      strategy: h("textarea", { rows: 5, value: p.strategy, placeholder: "Approach, reasoning, key principles" }),
      status: h("select", null, PLAN_STATUSES.map((s) => h("option", { value: s, selected: s === p.status }, s))),
      start: h("input", { type: "date", value: p.timeline.start }),
      end: h("input", { type: "date", value: p.timeline.end }),
    };
    const checklist = (arr, label) => {
      const wrap = h("div", { class: "checklist" });
      const draw = () => {
        clear(wrap);
        arr.forEach((it, i) => wrap.append(h("div", { class: "ck-row" }, h("input", { type: "checkbox", checked: it.done, "aria-label": "Done", onchange: (e) => (it.done = e.target.checked) }), h("input", { type: "text", value: it.text, "aria-label": label, oninput: (e) => (it.text = e.target.value) }), label === "Milestone" ? h("input", { type: "date", value: it.due || "", "aria-label": "Due", onchange: (e) => (it.due = e.target.value) }) : null, h("button", { class: "icon-btn", "aria-label": "Remove", onclick: () => { arr.splice(i, 1); draw(); } }, icon("close", 14)))));
        const add = h("input", { type: "text", placeholder: `Add ${label.toLowerCase()}…`, class: "le-add" });
        const commit = () => { if (add.value.trim()) { arr.push({ text: add.value.trim(), done: false, due: "" }); draw(); wrap.querySelector(".le-add")?.focus(); } };
        add.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), commit()));
        wrap.append(h("div", { class: "ck-row" }, add, h("button", { class: "btn small", onclick: commit }, "Add")));
      };
      draw();
      return wrap;
    };
    const ms = checklist(p.milestones, "Milestone");
    const tk = checklist(p.tasks, "Task");
    const meas = (() => {
      const wrap = h("div", { class: "checklist" });
      const draw = () => {
        clear(wrap);
        p.measurements.forEach((it, i) => wrap.append(h("div", { class: "ck-row" }, h("input", { type: "text", value: it.label, placeholder: "Measure", oninput: (e) => (it.label = e.target.value) }), h("input", { type: "text", value: it.value, placeholder: "Value / target", oninput: (e) => (it.value = e.target.value) }), h("input", { type: "date", value: it.date || "", onchange: (e) => (it.date = e.target.value) }), h("button", { class: "icon-btn", "aria-label": "Remove", onclick: () => { p.measurements.splice(i, 1); draw(); } }, icon("close", 14)))));
        wrap.append(h("button", { class: "btn small", onclick: () => { p.measurements.push({ label: "", value: "", date: "" }); draw(); } }, "Add measurement"));
      };
      draw();
      return wrap;
    })();
    const connected = chipSelect({ options: others.map((o) => ({ value: o.id, label: o.name.replace(" Director", "") })), selected: p.connectedDirectors, onChange: () => {} });

    const save = async () => {
      const body = { title: f.title.value, objective: f.objective.value, strategy: f.strategy.value, status: f.status.value, milestones: p.milestones, tasks: p.tasks, measurements: p.measurements.filter((x) => x.label.trim()), timeline: { start: f.start.value, end: f.end.value }, connectedDirectors: p.connectedDirectors };
      try { plan ? await api.updatePlan(d.id, plan.id, body) : await api.createPlan(d.id, body); await state.refresh(); m.close(); await render(); toast("Plan saved."); } catch (e) { errToast(e); }
    };
    const m = modal({
      title: plan ? "Plan" : "New plan",
      wide: true,
      body: h("div", { class: "form" },
        plan && plan.origin !== "user" ? h("p", { class: "muted-p small" }, plan.origin === "collaboration" ? "Created from an approved meeting decision." : "Drafted by the Director. Review it, then set it active when you're happy.") : null,
        field("Title", f.title), field("Objective", f.objective), field("Strategy", f.strategy),
        h("div", { class: "two" }, field("Status", f.status), h("div", { class: "two" }, field("Start", f.start), field("End", f.end))),
        field("Milestones", ms), field("Tasks", tk), field("Relevant measurements", meas),
        field("Connected Directors", connected, "Changes that affect these departments are coordinated through JARVIS."),
        plan ? h("p", { class: "muted-p small" }, `Last updated ${ago(plan.updatedAt)} · ${plan.revisions?.length || 0} revisions`) : null,
      ),
      actions: [
        plan ? h("button", { class: "btn danger", onclick: async () => { if (await confirmDialog({ title: "Delete this plan?", message: "This cannot be undone.", confirmLabel: "Delete", danger: true })) { await api.deletePlan(d.id, plan.id); m.close(); await state.refresh(); render(); } } }, "Delete") : null,
        plan && plan.status !== "proposed" ? h("button", { class: "btn", onclick: async () => { const r = await promptDialog({ title: `Ask ${d.name} to revise`, label: "What should change?", placeholder: "Add more contrast training and cut Friday's session", confirmLabel: "Request revision" }); if (!r) return; try { const out = await api.revisePlan(d.id, plan.id, r); if (out.status === "pending") toast("Sent to you for approval under Decisions."); else toast(out.reason || "Done."); await state.refresh(); m.close(); } catch (e) { errToast(e); } } }, "Ask Director to revise") : null,
        h("button", { class: "btn primary", onclick: save }, "Save plan"),
      ],
    });
  }
  await render();
}

export function field(label, control, hint) {
  return h("label", { class: "field" }, h("span", null, label), control, hint ? h("small", null, hint) : null);
}

// ============================================================================
// TAB 4 — ASSIGNMENTS
// ============================================================================
export async function assignmentsTab(root, d) {
  const others = state.overview.directors.filter((x) => x.id !== d.id && x.lifecycle === "active");
  let timer = null;
  onLeave(() => clearInterval(timer));

  const render = async () => {
    const list = await api.assignments(d.id);
    clear(root);
    const quick = h("input", { type: "text", placeholder: `Tell ${d.name.replace(" Director", "")} what you need. For example: Develop a six-week strength plan`, "aria-label": "New assignment" });
    const add = async () => { if (!quick.value.trim()) return; try { await api.createAssignment(d.id, { description: quick.value }); await state.refresh(); render(); } catch (e) { errToast(e); } };
    quick.addEventListener("keydown", (e) => e.key === "Enter" && add());
    root.append(h("div", { class: "quick-add" }, quick, h("button", { class: "btn primary", onclick: add }, "Assign"), h("button", { class: "btn", onclick: () => detailed() }, "With details…")));
    if (!list.length) root.append(emptyState("No assignments", "Hand the Director work: analyze a schedule, compare two approaches, prepare next week's recommendations."));
    const cards = h("div", { class: "cards" });
    for (const a of list) cards.append(assignmentCard(a));
    root.append(cards);
    clearInterval(timer);
    if (list.some((a) => a.status === "working")) timer = setInterval(render, 2500);
  };

  function assignmentCard(a) {
    const act = (fn) => async () => { try { await fn(); await state.refresh(); render(); } catch (e) { errToast(e); } };
    const rel = a.relatedDirectors.map((id) => state.director(id)?.name).filter(Boolean);
    return h("article", { class: `card asg st-${a.status}` },
      h("div", { class: "card-top" }, h("h3", null, a.description), h("span", { class: `chip asg-${a.status}` }, a.status === "review" ? "ready for review" : a.status)),
      h("div", { class: "kv" }, h("span", null, "Priority"), h("b", { class: `prio ${a.priority}` }, a.priority), a.deadline ? [h("span", null, "Deadline"), h("b", null, a.deadline)] : null, h("span", null, "Deliverable"), h("b", null, a.deliverable), rel.length ? [h("span", null, "Related"), h("b", null, rel.join(", "))] : null),
      a.status === "working" ? h("div", { class: "callout" }, spinner(`${d.name} is working`)) : null,
      a.status === "failed" ? h("p", { class: "error-text" }, `Couldn't finish: ${a.error || "unknown error"}`) : null,
      a.completionSummary ? h("p", { class: "muted-p" }, a.completionSummary) : null,
      h("div", { class: "row-actions" },
        ["queued", "failed", "review", "done"].includes(a.status) ? h("button", { class: "btn small primary", onclick: act(() => api.runAssignment(d.id, a.id)) }, a.status === "queued" ? "Run" : "Run again") : null,
        a.result ? h("button", { class: "btn small", onclick: () => modal({ title: "Deliverable", wide: true, body: h("div", null, h("p", { class: "muted-p" }, a.result.summary), renderText(a.result.content)) }) }, "View deliverable") : null,
        a.status === "review" ? h("button", { class: "btn small", onclick: act(() => api.updateAssignment(d.id, a.id, { status: "done" })) }, "Accept & complete") : null,
        h("button", { class: "icon-btn", "aria-label": "Delete assignment", onclick: async () => { if (await confirmDialog({ title: "Delete assignment?", message: "Its deliverable is removed too.", confirmLabel: "Delete", danger: true })) act(() => api.deleteAssignment(d.id, a.id))(); } }, icon("trash", 16)),
      ),
    );
  }

  function detailed() {
    const rel = [];
    const f = { description: h("textarea", { rows: 3, placeholder: "What should the Director do?" }), priority: h("select", null, ["low", "normal", "high"].map((p) => h("option", { value: p, selected: p === "normal" }, p))), deadline: h("input", { type: "date" }), deliverable: h("input", { type: "text", placeholder: "A written recommendation" }) };
    const m = modal({ title: "New assignment", body: h("div", { class: "form" }, field("Description", f.description), h("div", { class: "two" }, field("Priority", f.priority), field("Deadline", f.deadline)), field("Deliverable", f.deliverable), field("Related Directors", chipSelect({ options: others.map((o) => ({ value: o.id, label: o.name.replace(" Director", "") })), selected: rel, onChange: () => {} }), "They are named in the deliverable where their input is needed. The Director can't speak for them.")), actions: [h("button", { class: "btn primary", onclick: async () => { try { await api.createAssignment(d.id, { description: f.description.value, priority: f.priority.value, deadline: f.deadline.value, deliverable: f.deliverable.value, relatedDirectors: rel }); m.close(); await state.refresh(); render(); } catch (e) { errToast(e); } } }, "Assign")] });
  }
  await render();
}

// ============================================================================
// TAB 5 — KNOWLEDGE
// ============================================================================
export async function knowledgeTab(root, d) {
  const render = async () => {
    const items = await api.knowledge(d.id);
    clear(root);
    const personal = items.filter((k) => k.kind === "personal");
    const general = items.filter((k) => k.kind !== "personal");
    const col = (title, hint, list, kind) => h("section", { class: "panel kcol" },
      h("div", { class: "sec-head" }, h("div", null, h("h2", null, title), h("p", { class: "muted-p small" }, hint)), h("div", { class: "row-actions" }, kind === "general" && d.config.permissions.research ? h("button", { class: "btn small", onclick: research }, "Research…") : null, h("button", { class: "btn small primary", onclick: () => edit(null, kind) }, icon("plus", 14), "Add"))),
      list.length ? list.map((k) => h("article", { class: "know", onclick: () => edit(k) }, h("div", { class: "know-top" }, h("strong", null, k.title), h("span", { class: "pill" }, k.kind === "research" ? "research" : k.source || k.kind)), h("p", null, k.body.slice(0, 220) + (k.body.length > 220 ? "…" : "")))) : h("p", { class: "muted-p empty-line" }, "Empty."),
    );
    root.append(h("div", { class: "two-col" }, col("About you", "Your own notes and material. Kept separate from general knowledge, so the Director never confuses a principle with your philosophy.", personal, "personal"), col("General expertise", "Reference material, frameworks and research. Not about you.", general, "general")));
    if (!d.config.permissions.research) root.append(h("p", { class: "muted-p small" }, "Web research is switched off for this Director. Enable it in Settings → Permissions."));
  };
  async function research() {
    const q = await promptDialog({ title: "Research", label: "What should the Director look into?", placeholder: "Evidence on plyometric frequency for vertical jump", confirmLabel: "Research" });
    if (!q) return;
    toast("Researching. This can take a minute.");
    try { await api.research(d.id, q); await render(); toast("Research saved to General expertise."); } catch (e) { errToast(e); }
  }
  function edit(k, kind = "general") {
    const f = { title: h("input", { type: "text", value: k?.title || "" }), body: h("textarea", { rows: 9, value: k?.body || "" }), kind: h("select", null, [["personal", "About you"], ["general", "General"], ["reference", "Reference"]].map(([v, l]) => h("option", { value: v, selected: v === (k?.kind || kind) }, l))) };
    const file = h("input", { type: "file", accept: ".txt,.md,.csv,.json,text/*", class: "hidden-file", onchange: async (e) => { const fl = e.target.files[0]; if (!fl) return; if (fl.size > 200000) return toast("That file is too large (200 KB max).", "warn"); f.body.value = await fl.text(); if (!f.title.value) f.title.value = fl.name; } });
    const m = modal({ title: k ? "Knowledge item" : "Add knowledge", wide: true, body: h("div", { class: "form" }, field("Title", f.title), field("Type", f.kind), field("Content", f.body), h("div", null, h("button", { class: "btn small", onclick: () => file.click() }, icon("attach", 14), "Load a text file"), file)), actions: [k ? h("button", { class: "btn danger", onclick: async () => { await api.deleteKnowledge(d.id, k.id); m.close(); render(); } }, "Delete") : null, h("button", { class: "btn primary", onclick: async () => { try { const body = { title: f.title.value, body: f.body.value, kind: f.kind.value }; k ? await api.updateKnowledge(d.id, k.id, body) : await api.addKnowledge(d.id, body); m.close(); render(); } catch (e) { errToast(e); } } }, "Save")] });
  }
  await render();
}

// ============================================================================
// TAB 6 — HISTORY
// ============================================================================
const TYPE_LABEL = { conversation: "Conversation", onboarding: "Onboarding", profile: "Profile", plan: "Plan", assignment: "Assignment", decision: "Decision", collaboration: "Collaboration" };

export async function historyTab(root, d) {
  const list = h("div", { class: "timeline" });
  const search = h("input", { type: "search", placeholder: "Search conversations, decisions, plans…", "aria-label": "Search history" });
  let t = null;
  const load = async () => {
    const ev = await api.history(d.id, search.value);
    clear(list);
    if (!ev.length) return list.append(emptyState(search.value ? "No matches" : "Nothing in the record yet", search.value ? "Try different words." : "Conversations, profile changes, plans and decisions will appear here."));
    let day = "";
    for (const e of ev) {
      const dd = new Date(e.at).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
      if (dd !== day) { day = dd; list.append(h("h4", { class: "day" }, dd)); }
      const go2 = e.ref.sessionId ? () => { sessionStorage.setItem(`dir.session.${d.id}`, e.ref.sessionId); go(`#/d/${d.id}/conversation`); } : e.ref.planId ? () => go(`#/d/${d.id}/plans`) : e.ref.assignmentId ? () => go(`#/d/${d.id}/assignments`) : e.ref.memoryId ? () => go(`#/d/${d.id}/profile`) : e.ref.meetingId ? () => go(`#/meetings/${e.ref.meetingId}`) : null;
      list.append(h(go2 ? "button" : "div", { class: `ev ev-${e.type}`, onclick: go2 }, h("span", { class: "ev-type" }, TYPE_LABEL[e.type] || e.type), h("span", { class: "ev-main" }, h("strong", null, e.title), h("small", null, e.text)), h("time", null, new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))));
    }
  };
  search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(load, 250); });
  root.append(h("div", { class: "tab-head" }, search), list);
  await load();
}
