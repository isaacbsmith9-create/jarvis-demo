import { api, state } from "./client.js";
import { h, clear, icon, avatar, statusChip, ago, toast, confirmDialog, emptyState } from "./ui.js";
import { go, openJarvis } from "./app.js";

// ---- shared popover menu (used by cards and the workspace) -------------------
export function popMenu(anchor, items) {
  document.querySelectorAll(".popmenu").forEach((n) => n.remove());
  const menu = h(
    "div",
    { class: "popmenu", role: "menu" },
    items.filter(Boolean).map((it) =>
      h("button", { class: `popitem ${it.danger ? "danger" : ""}`, role: "menuitem", onclick: () => { menu.remove(); it.run(); } }, it.label),
    ),
  );
  document.body.append(menu);
  const r = anchor.getBoundingClientRect();
  const w = 210;
  menu.style.top = `${Math.min(window.innerHeight - menu.offsetHeight - 8, r.bottom + 6)}px`;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w))}px`;
  const off = (e) => {
    if (!menu.contains(e.target)) {
      menu.remove();
      document.removeEventListener("mousedown", off, true);
    }
  };
  setTimeout(() => document.addEventListener("mousedown", off, true), 0);
}

export async function directorMenuItems(d, refresh) {
  const live = d.lifecycle === "active";
  return [
    { label: "Settings", run: () => go(`#/d/${d.id}/settings`) },
    { label: "Duplicate configuration", run: async () => { try { const c = await api.duplicate(d.id); toast(`Created ${c.name}.`); await refresh(); } catch (e) { toast(e.message, "warn"); } } },
    { label: "Export profile", run: () => { location.href = api.exportUrl(d.id); } },
    d.lifecycle === "archived" ? null : { label: live ? "Pause Director" : "Resume Director", run: async () => { try { await api.setStatus(d.id, live ? "paused" : "active"); await refresh(); } catch (e) { toast(e.message, "warn"); } } },
    d.lifecycle === "archived" ? null : { label: "Archive Director", run: async () => { if (await confirmDialog({ title: `Archive ${d.name}?`, message: "It disappears from Headquarters but keeps all its memory, plans and history. Restore it any time from the Archived section.", confirmLabel: "Archive" })) { await api.setStatus(d.id, "archived"); await refresh(); } } },
  ];
}

// ---- Director card -----------------------------------------------------------
export function directorCard(d, refresh) {
  const open = (tab) => go(`#/d/${d.id}/${tab}`);
  const more = h("button", { class: "icon-btn", "aria-label": `More options for ${d.name}`, onclick: async (e) => { e.stopPropagation(); popMenu(e.currentTarget, await directorMenuItems(d, refresh)); } }, icon("more", 20));
  return h(
    "article",
    { class: `dcard ${d.lifecycle !== "active" ? "dim" : ""}`, style: { "--h": d.hue }, onclick: (e) => { if (window.matchMedia("(max-width: 760px)").matches && !e.target.closest("button, a")) open("conversation"); } },
    h("div", { class: "dcard-top" }, avatar(d, 48), h("div", { class: "dcard-id" }, h("h3", null, d.name), h("div", { class: "dept-line" }, d.department)), more),
    h("p", { class: "dcard-desc" }, d.description),
    h("div", { class: "dcard-meta" }, statusChip(d.status), h("span", { class: "meta-chip" }, `${d.activePlans} active plan${d.activePlans === 1 ? "" : "s"}`), h("span", { class: "meta-chip" }, `Last: ${ago(d.lastInteractionAt)}`)),
    h("div", { class: "dcard-obj" }, h("span", { class: "label" }, "Objective"), h("span", null, d.objective || "Not set")),
    h("div", { class: "dcard-intel" }, icon("brain", 16), h("span", null, d.summary)),
    h(
      "div",
      { class: "dcard-actions" },
      h("button", { class: "btn primary", onclick: (e) => { e.stopPropagation(); open("conversation"); } }, icon("mic", 16), "Talk"),
      h("button", { class: "btn", onclick: (e) => { e.stopPropagation(); open("plans"); } }, "Open Workspace"),
      h("button", { class: "btn ghost", onclick: (e) => { e.stopPropagation(); open("profile"); } }, "View Profile"),
    ),
  );
}

// ---- Headquarters ------------------------------------------------------------
export async function renderHQ(root) {
  const ov = await state.refresh();
  const refresh = async () => { await state.refresh(); await renderHQ(clear(root)); };
  const page = h("div", { class: "page hq" });
  const active = ov.counts.activeDirectors;

  // Desktop header
  page.append(
    h(
      "section",
      { class: "hq-head only-desktop" },
      h("div", null, h("p", { class: "eyebrow" }, "IRON JARVIS"), h("h1", null, "Director Headquarters"), h("p", { class: "subtitle" }, "Your personal network of specialized intelligence.")),
      h("div", { class: "hq-head-actions" }, h("button", { class: "btn", onclick: () => openJarvis() }, icon("mic", 16), "Talk to JARVIS"), h("a", { class: "btn", href: "#/meetings" }, icon("users", 16), "Director Meetings"), h("button", { class: "btn primary", onclick: () => go("#/create") }, icon("plus", 16), "Create Director")),
    ),
    h(
      "section",
      { class: "stats only-desktop" },
      stat(active, "Active Directors"),
      stat(ov.counts.ongoingPlans, "Ongoing plans"),
      stat(ov.counts.pendingRecommendations, "Pending recommendations", ov.counts.pendingRecommendations ? "warn" : ""),
      h("div", { class: "stat wide" }, h("span", { class: "stat-label" }, "Current activity"), h("span", { class: "stat-text" }, ov.currentActivity[0] || "All Directors idle. Nothing is running.")),
    ),
    // Mobile header: compact, with Talk to JARVIS prominent.
    h(
      "section",
      { class: "m-head only-mobile" },
      h("div", { class: "m-title" }, h("h1", null, "Directors"), h("span", { class: "pill" }, `${active} active`)),
      h("button", { class: "talk-jarvis", onclick: () => openJarvis() }, h("span", { class: "tj-mic" }, icon("mic", 26)), h("span", null, h("strong", null, "Talk to JARVIS"), h("small", null, "Route a request to the right Director"))),
    ),
  );

  // Department selector (mobile only)
  let selected = "all";
  const sections = [];
  const chips = h("div", { class: "dept-chips only-mobile", role: "tablist", "aria-label": "Departments" });
  const renderChips = () => {
    clear(chips);
    for (const [id, name] of [["all", "All"], ...ov.departments.map((d) => [d.id, d.name.replace(" Department", "")])]) {
      chips.append(h("button", { role: "tab", class: `dchip ${selected === id ? "on" : ""}`, "aria-selected": String(selected === id), onclick: () => { selected = id; renderChips(); sections.forEach((s) => s.el.classList.toggle("hidden-m", selected !== "all" && selected !== s.id)); } }, name));
    }
  };
  renderChips();
  page.append(chips);

  const main = h("div", { class: "hq-main" });
  const deptWrap = h("div", { class: "depts" });
  for (const dep of ov.departments) {
    const dirs = ov.directors.filter((d) => d.departmentId === dep.id && d.lifecycle !== "archived");
    if (!dirs.length) continue;
    const body = h("div", { class: "dept-grid" }, dirs.map((d) => directorCard(d, refresh)));
    const toggle = h("button", { class: "dept-toggle", "aria-expanded": "true", onclick: (e) => { const open = e.currentTarget.getAttribute("aria-expanded") === "true"; e.currentTarget.setAttribute("aria-expanded", String(!open)); body.classList.toggle("collapsed", open); } }, icon("down", 18), h("span", { class: "dept-name" }, dep.name), h("span", { class: "dept-count" }, `${dirs.length} Director${dirs.length === 1 ? "" : "s"}`), h("span", { class: "dept-desc" }, dep.description));
    const el = h("section", { class: "dept" }, toggle, body);
    sections.push({ id: dep.id, el });
    deptWrap.append(el);
  }
  const archived = ov.directors.filter((d) => d.lifecycle === "archived");
  if (archived.length) {
    deptWrap.append(h("section", { class: "dept archived" }, h("h2", { class: "dept-name" }, `Archived (${archived.length})`), h("div", { class: "archived-list" }, archived.map((d) => h("div", { class: "arch-row" }, avatar(d, 32), h("span", null, d.name), h("button", { class: "btn small", onclick: async () => { await api.setStatus(d.id, "active"); await refresh(); } }, "Restore"))))));
  }
  if (!ov.directors.some((d) => d.lifecycle !== "archived")) deptWrap.append(emptyState("No Directors yet", "Create the first one to get started.", h("button", { class: "btn primary", onclick: () => go("#/create") }, "Create Director")));
  main.append(deptWrap);

  const aside = h("aside", { class: "hq-aside" });
  if (ov.pendingDecisions.length) {
    aside.append(
      h("section", { class: "panel" }, h("h2", null, "Pending decisions"), ov.pendingDecisions.slice(0, 4).map((a) => h("div", { class: "decision" }, h("div", null, h("strong", null, a.title), h("p", null, `${a.directorName} · ${a.levelLabel}`)), h("a", { class: "btn small", href: "#/approvals" }, "Review"))), ov.pendingDecisions.length > 4 ? h("a", { class: "link", href: "#/approvals" }, `+${ov.pendingDecisions.length - 4} more`) : null),
    );
  }
  aside.append(
    h("section", { class: "panel" }, h("h2", null, "Recent activity"), ov.activity.length ? h("ul", { class: "feed" }, ov.activity.slice(0, 8).map((a) => h("li", null, h("strong", null, a.actorName), h("span", null, a.text), h("time", null, ago(a.at))))) : h("p", { class: "muted-p" }, "Nothing yet. Activity appears as you work with your Directors.")),
  );
  const notes = [...ov.oversight.overlaps.map((o) => `${o.a.name} and ${o.b.name} may overlap: "${o.a.responsibility}" / "${o.b.responsibility}".`), ...ov.oversight.attention.slice(0, 5).map((a) => `${a.name}: ${a.reason}`)];
  aside.append(
    h("section", { class: "panel" }, h("h2", null, "JARVIS oversight"), notes.length ? h("ul", { class: "notes" }, notes.slice(0, 7).map((n) => h("li", null, n))) : h("p", { class: "muted-p" }, "No overlaps or stale Directors detected.")),
    h("section", { class: "panel apps" }, h("h2", null, "Connected apps"), h("ul", { class: "app-list" }, ov.apps.map((a) => h("li", null, h("span", null, a.name), h("em", { class: a.connected ? "on" : "" }, a.connected ? "connected" : "not connected")))), h("p", { class: "muted-p small" }, "Directors only see data from apps you grant them. Apps attach through the hub as they are connected.")),
  );

  page.append(h("div", { class: "hq-body" }, main, aside));
  page.append(h("button", { class: "fab only-mobile", "aria-label": "Create Director", onclick: () => go("#/create") }, icon("plus", 26)));
  root.append(page);
}

function stat(n, label, tone = "") {
  return h("div", { class: `stat ${tone}` }, h("span", { class: "stat-n" }, String(n)), h("span", { class: "stat-label" }, label));
}
