import { api, state } from "./client.js";
import { h, clear, icon, avatar, ago, toast, spinner, emptyState, chipSelect, confirmDialog } from "./ui.js";
import { go, onLeave } from "./app.js";
import { field } from "./tabs.js";

// ---- Director Meetings --------------------------------------------------------
export async function renderMeetings(root) {
  const list = await api.meetings();
  const dirs = state.overview.directors.filter((d) => d.lifecycle === "active");
  const picked = [];
  const objective = h("textarea", { rows: 3, placeholder: "Have the Strength Director and Basketball Director discuss how much time I should spend on physical development versus basketball skills.", "aria-label": "Meeting objective" });
  const start = h("button", { class: "btn primary", onclick: async () => {
    if (picked.length < 2) return toast("Invite at least two Directors.", "warn");
    start.disabled = true;
    try { const m = await api.createMeeting({ objective: objective.value, directorIds: picked }); await state.refresh(); go(`#/meetings/${m.id}`); } catch (e) { toast(e.message, "warn"); start.disabled = false; }
  } }, "Start meeting");
  root.append(h("div", { class: "page" },
    h("header", { class: "page-head" }, h("a", { class: "icon-btn back", href: "#/", "aria-label": "Back" }, icon("back", 22)), h("div", null, h("p", { class: "eyebrow" }, "Director network"), h("h1", null, "Director Meetings"), h("p", { class: "subtitle" }, "Directors state positions, challenge each other, and JARVIS reconciles them. Nothing is committed without your approval."))),
    h("section", { class: "panel" }, h("h2", null, "Convene a meeting"), h("div", { class: "form" }, field("What should they decide?", objective), field("Invite Directors", chipSelect({ options: dirs.map((d) => ({ value: d.id, label: d.name.replace(" Director", "") })), selected: picked, onChange: () => {} })), h("div", null, start))),
    h("section", null, h("h2", { class: "list-title" }, "Previous meetings"), list.length ? h("div", { class: "cards" }, list.map((m) => h("a", { class: "card", href: `#/meetings/${m.id}` }, h("div", { class: "card-top" }, h("h3", null, m.objective), h("span", { class: `chip mt-${m.status}` }, m.status)), h("div", { class: "faces" }, m.participants.map((p) => h("span", { class: "face" }, p.name.replace(" Director", "")))), h("small", { class: "muted-p" }, `${m.kind === "collaboration" ? "JARVIS collaboration" : "Meeting"} · ${ago(m.createdAt)}`)))) : emptyState("No meetings yet", "Convene one above, or ask JARVIS a cross-department question.")),
  ));
}

const PHASES = { positions: "Directors are stating their positions", challenges: "Directors are challenging each other", synthesis: "JARVIS is reconciling", done: "Complete" };

export async function renderMeeting(root, id) {
  let timer = null;
  onLeave(() => clearInterval(timer));
  const page = h("div", { class: "page" });
  root.append(page);
  const load = async () => {
    let m;
    try { m = await api.meeting(id); } catch (e) { clear(page).append(emptyState("Meeting not found", e.message, h("a", { class: "btn", href: "#/meetings" }, "All meetings"))); clearInterval(timer); return; }
    draw(m);
    if (m.status !== "running") { clearInterval(timer); await state.refresh(); }
  };
  const draw = (m) => {
    clear(page);
    page.append(h("header", { class: "page-head" }, h("a", { class: "icon-btn back", href: "#/meetings", "aria-label": "All meetings" }, icon("back", 22)), h("div", null, h("p", { class: "eyebrow" }, m.kind === "collaboration" ? "JARVIS collaboration" : "Director meeting"), h("h1", null, "Meeting"), h("p", { class: "subtitle" }, m.objective))));
    page.append(h("div", { class: "faces big" }, m.participants.map((p) => h("a", { class: "face", href: `#/d/${p.id}` }, avatar(p, 28), p.name))));
    if (m.status === "running") page.append(h("div", { class: "callout" }, spinner(PHASES[m.phase] || "Working")));
    if (m.status === "failed") page.append(h("div", { class: "callout warn" }, h("strong", null, "The meeting couldn't finish."), h("p", null, m.error || "Unknown error."), Object.keys(m.positions).length ? h("p", { class: "muted-p small" }, "Positions gathered before the failure are shown below.") : null));

    const nameOf = (id2) => m.participants.find((p) => p.id === id2)?.name || "Director";
    const positions = h("section", { class: "panel" }, h("h2", null, "Each Director's position"));
    for (const [pid, p] of Object.entries(m.positions)) {
      const ch = m.challenges[pid];
      positions.append(h("article", { class: "pos" }, h("h3", null, nameOf(pid)),
        p.error ? h("p", { class: "error-text" }, `Couldn't respond: ${p.error}`) : [
          h("p", null, p.position),
          p.recommendations?.length ? h("div", null, h("h4", null, "Recommends"), h("ul", null, p.recommendations.map((x) => h("li", null, x)))) : null,
          p.concerns?.length ? h("div", null, h("h4", null, "Concerns"), h("ul", null, p.concerns.map((x) => h("li", null, x)))) : null,
          ch && !ch.error ? h("div", { class: "challenge" }, ch.disagrees?.length ? ch.disagrees.map((x) => h("p", null, h("b", null, "Disagrees with ", x.director, ": "), x.point, x.why ? ` (${x.why})` : "")) : null, ch.agrees?.length ? ch.agrees.map((x) => h("p", { class: "agree" }, h("b", null, "Agrees with ", x.director, ": "), x.point)) : null, ch.revised ? h("p", { class: "muted-p" }, `After discussion: ${ch.revised}`) : null) : null,
        ]));
    }
    if (Object.keys(m.positions).length) page.append(positions);

    if (m.synthesis) {
      const s = m.synthesis;
      page.append(h("section", { class: "panel synth" }, h("p", { class: "eyebrow" }, "JARVIS synthesis"), h("p", { class: "synth-sum" }, s.summary),
        h("div", { class: "three" },
          s.agreements.length ? h("div", null, h("h4", null, "Agreements"), h("ul", null, s.agreements.map((x) => h("li", null, x)))) : null,
          s.disagreements.length ? h("div", null, h("h4", null, "Disagreements"), h("ul", null, s.disagreements.map((x) => h("li", null, h("b", null, x.topic), x.positions ? `: ${x.positions}` : "")))) : null,
          s.tradeoffs.length ? h("div", null, h("h4", null, "Trade-offs"), h("ul", null, s.tradeoffs.map((x) => h("li", null, x)))) : null),
        s.resolution ? h("div", { class: "resolution" }, h("h4", null, "Proposed resolution"), h("p", null, s.resolution)) : null,
        s.actions.length ? h("div", null, h("h4", null, "Needs your decision"), h("ul", { class: "acts" }, s.actions.map((a) => h("li", null, h("span", null, `${nameOf(a.directorId)}: ${a.title}`), a.status === "pending" ? h("a", { class: "btn small", href: "#/approvals" }, "Review") : h("em", null, a.status))))) : null));
    }
  };
  await load();
  timer = setInterval(load, 2500);
}

// ---- Decisions & audit ----------------------------------------------------------
export async function renderApprovals(root) {
  const page = h("div", { class: "page" });
  root.append(page);
  let tab = "pending";
  const draw = async () => {
    const [pending, decided, audit] = await Promise.all([api.approvals("pending"), api.approvals(), api.audit()]);
    clear(page);
    page.append(h("header", { class: "page-head" }, h("a", { class: "icon-btn back", href: "#/", "aria-label": "Back" }, icon("back", 22)), h("div", null, h("p", { class: "eyebrow" }, "JARVIS permission engine"), h("h1", null, "Decisions"), h("p", { class: "subtitle" }, "Directors propose. You decide. Every request and every decision is logged."))));
    page.append(h("div", { class: "tabs small-tabs" }, [["pending", `Pending (${pending.length})`], ["history", "Decided"], ["audit", "Audit log"]].map(([k, l]) => h("button", { class: `tab ${tab === k ? "on" : ""}`, onclick: () => { tab = k; draw(); } }, l))));
    const act = (a, decision, authorize) => async () => {
      if (decision === "deny" || a.level < 3 || authorize) { try { await api.decide(a.id, { decision, authorize }); await state.refresh(); import("./app.js").then((x) => x.renderTopbar()); draw(); } catch (e) { toast(e.message, "warn"); } return; }
    };
    if (tab === "pending") {
      if (!pending.length) page.append(emptyState("Nothing waiting", "When a Director wants to change a plan, commit across departments, or do anything consequential, it appears here first."));
      for (const a of pending) {
        const auth = a.level === 3 ? h("input", { type: "checkbox", id: `auth-${a.id}` }) : null;
        page.append(h("article", { class: `panel decision-card l${a.level}` }, h("div", { class: "card-top" }, h("h3", null, a.title), h("span", { class: `lvl l${a.level}` }, `Level ${a.level} · ${a.levelLabel}`)), h("p", { class: "muted-p" }, `${a.directorName}${a.origin === "meeting" ? " · from a meeting" : ""} · ${ago(a.createdAt)}`), a.detail ? h("p", null, a.detail) : null, a.payload?.plan ? h("div", { class: "payload" }, h("b", null, "Would create plan: "), a.payload.plan.title, a.payload.plan.objective ? ` — ${a.payload.plan.objective}` : "") : null, a.payload?.patch ? h("div", { class: "payload" }, h("b", null, "Would change: "), Object.keys(a.payload.patch).join(", ")) : null,
          auth ? h("label", { class: "authorize" }, auth, "I explicitly authorize this action.") : null,
          h("div", { class: "row-actions" }, h("button", { class: "btn primary", onclick: () => { if (a.level === 3 && !auth.checked) return toast("Tick the box to explicitly authorize a Level 3 action.", "warn"); act(a, "approve", a.level === 3)(); } }, "Approve"), h("button", { class: "btn", onclick: act(a, "deny") }, "Decline"))));
      }
    } else if (tab === "history") {
      const done = decided.filter((a) => a.status !== "pending");
      if (!done.length) page.append(emptyState("No decisions yet"));
      for (const a of done) page.append(h("article", { class: "panel" }, h("div", { class: "card-top" }, h("h3", null, a.title), h("span", { class: `chip ap-${a.status}` }, a.status)), h("p", { class: "muted-p" }, `${a.directorName} · decided ${ago(a.decidedAt)}`), a.result ? h("p", null, a.result) : null));
    } else {
      page.append(h("div", { class: "panel" }, audit.length ? h("table", { class: "audit" }, h("thead", null, h("tr", null, h("th", null, "When"), h("th", null, "Who"), h("th", null, "Action"), h("th", null, "Detail"))), h("tbody", null, audit.map((e) => h("tr", null, h("td", null, new Date(e.at).toLocaleString()), h("td", null, e.actor.startsWith("dir_") ? state.director(e.actor)?.name || e.actor : e.actor), h("td", null, e.action), h("td", null, JSON.stringify(e.detail).slice(0, 140)))))) : h("p", { class: "muted-p" }, "No entries yet.")));
    }
  };
  await draw();
}
