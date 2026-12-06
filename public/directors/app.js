import { NAV } from "/nav.js";
import { state, api } from "./client.js";
import { h, clear, icon, toast, modal, spinner } from "./ui.js";
import { renderHQ } from "./hq.js";
import { renderWorkspace } from "./workspace.js";
import { renderStudio } from "./studio.js";
import { renderMeetings, renderMeeting, renderApprovals } from "./meetings.js";
import { createDictation, voiceInputSupported } from "./voice.js";

const view = document.getElementById("view");
const topbar = document.getElementById("topbar");

// A view may register cleanup (timers, listeners) that runs on the next route.
let cleanups = [];
export const onLeave = (fn) => cleanups.push(fn);

export function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

function parse() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  return parts;
}

async function route() {
  for (const c of cleanups.splice(0)) c();
  const [a, b, c] = parse();
  clear(view);
  view.className = "";
  window.scrollTo(0, 0);
  try {
    if (!state.overview) await state.refresh();
    renderTopbar();
    if (!a) await renderHQ(view);
    else if (a === "d" && b) await renderWorkspace(view, b, c);
    else if (a === "create") await renderStudio(view);
    else if (a === "meetings" && b) await renderMeeting(view, b);
    else if (a === "meetings") await renderMeetings(view);
    else if (a === "approvals") await renderApprovals(view);
    else await renderHQ(view);
  } catch (e) {
    clear(view);
    view.append(
      h("div", { class: "page" }, h("div", { class: "empty" }, h("strong", null, "Couldn't load this screen"), h("p", null, e.message), h("button", { class: "btn", onclick: route }, "Try again"))),
    );
  }
  document.body.dataset.route = a || "hq";
  view.focus({ preventScroll: true });
}

export function renderTopbar() {
  clear(topbar);
  const pending = state.overview?.counts.pendingRecommendations ?? 0;
  const approvals = state.overview?.pendingDecisions.length ?? 0;
  const navLinks = NAV.map((n) =>
    n.href
      ? h("a", { class: `nav-item ${n.id === "directors" ? "active" : ""}`, href: n.href, "aria-current": n.id === "directors" ? "page" : null }, n.label)
      : h("span", { class: "nav-item disabled", title: "Not part of this build yet", "aria-disabled": "true" }, n.label),
  );
  topbar.append(
    h("a", { class: "brand", href: "#/", "aria-label": "Director Headquarters" }, h("i", { class: "brand-orb" }), h("span", null, "IRON JARVIS")),
    h("nav", { class: "nav", "aria-label": "JARVIS" }, navLinks),
    h(
      "div",
      { class: "top-right" },
      approvals ? h("a", { class: "pill warn", href: "#/approvals" }, `${approvals} decision${approvals === 1 ? "" : "s"}`) : null,
      h("button", { class: "icon-btn menu-btn", "aria-label": "Menu", onclick: openMenu }, icon("menu", 22)),
    ),
  );
  void pending;
}

function openMenu() {
  const m = modal({
    title: "IRON JARVIS",
    sheet: true,
    body: h(
      "div",
      { class: "menu-list" },
      NAV.map((n) =>
        n.href
          ? h("a", { class: `menu-item ${n.id === "directors" ? "active" : ""}`, href: n.href, onclick: () => m.close() }, n.label, n.id === "directors" ? h("span", { class: "tag" }, "here") : null)
          : h("span", { class: "menu-item disabled" }, n.label, h("span", { class: "tag" }, "not built yet")),
      ),
      h("a", { class: "menu-item", href: "#/meetings", onclick: () => m.close() }, "Director Meetings"),
      h("a", { class: "menu-item", href: "#/approvals", onclick: () => m.close() }, "Decisions & audit log"),
    ),
  });
}

// ---- Talk to JARVIS ---------------------------------------------------------
// JARVIS decides where a request belongs: answer, hand to one Director, convene
// several, or propose a new Director. Shared by desktop and mobile.

export function openJarvis(prefill = "") {
  const out = h("div", { class: "jarvis-out" });
  const input = h("textarea", { rows: 3, placeholder: "Tell JARVIS what you need. For example: I want to become a significantly better guard over the next six months.", value: prefill });
  let mic = null;
  const send = h("button", { class: "btn primary", onclick: ask }, "Send to JARVIS");
  const dictation = voiceInputSupported
    ? createDictation({
        onInterim: (t) => (input.value = t),
        onFinal: (t) => {
          input.value = t;
          ask();
        },
        onState: (on) => mic.classList.toggle("live", on),
      })
    : null;
  mic = dictation ? h("button", { class: "mic-btn", "aria-label": "Speak to JARVIS", onclick: () => (dictation.listening ? dictation.stop() : dictation.start()) }, icon("mic", 22)) : null;

  async function ask() {
    const text = input.value.trim();
    if (!text) return;
    send.disabled = true;
    clear(out).append(spinner("JARVIS is thinking"));
    try {
      const r = await api.jarvis(text);
      clear(out).append(h("p", { class: "jarvis-reply" }, r.reply));
      const t = r.route.type;
      if (t === "director") {
        out.append(h("a", { class: "btn primary", href: `#/d/${r.route.directorId}`, onclick: () => m.close() }, `Open ${r.route.name}`));
      } else if (t === "collaborate") {
        out.append(h("p", { class: "muted-p" }, "JARVIS convened the Directors involved. Their positions, disagreements and the combined recommendation will appear in the meeting."), h("a", { class: "btn primary", href: `#/meetings/${r.route.meetingId}`, onclick: () => m.close() }, "Watch the meeting"));
        await state.refresh();
      } else if (t === "create_director") {
        out.append(
          h("p", { class: "muted-p" }, r.route.suggestion || "No existing Director owns this."),
          h("button", { class: "btn primary", onclick: () => { sessionStorage.setItem("studioPrefill", r.route.suggestion || text); m.close(); go("#/create"); } }, "Draft this Director"),
        );
      }
    } catch (e) {
      clear(out).append(h("p", { class: "error-text" }, e.message));
    } finally {
      send.disabled = false;
    }
  }
  input.addEventListener("keydown", (e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && ask());
  const m = modal({
    title: "Talk to JARVIS",
    sheet: true,
    wide: true,
    onClose: () => dictation?.stop(),
    body: h(
      "div",
      { class: "jarvis-panel" },
      h("p", { class: "muted-p" }, "JARVIS is the Chief Intelligence Officer. It routes your request to the right Director, or convenes several."),
      h("div", { class: "composer-row" }, input, mic),
      out,
      h("a", { class: "link", href: "/" }, "Open the voice command center →"),
    ),
    actions: [send],
  });
  if (prefill) setTimeout(ask, 50);
}

window.addEventListener("hashchange", route);
route();
