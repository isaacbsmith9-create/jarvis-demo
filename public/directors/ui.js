// Small DOM toolkit for Director HQ. Everything that comes from data goes in
// through textContent / setAttribute, never innerHTML, so a Director's own words
// (or a pasted file) can never inject markup. The only innerHTML below is the
// static SVG icon table.

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") for (const [sk, sv] of Object.entries(v)) el.style.setProperty(sk, sv);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === "value") el.value = v;
      else if (k === "checked" || k === "disabled" || k === "selected" || k === "hidden") el[k] = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
  }
  append(el, kids);
  return el;
}

export function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}

export const clear = (el) => {
  while (el.firstChild) el.firstChild.remove();
  return el;
};

const ICONS = {
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-5 6-8 10-10"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5.7 1.5 1.5z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.8 3.4-6 7-6s6.4 2.2 7 6"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V4.5A2.5 2.5 0 0 0 9 4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  coins: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  send: '<path d="M4 12 20 4l-5 16-3.2-6.3z"/><path d="m11.8 13.7 3.4-4.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  attach: '<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.2 17.2a1.7 1.7 0 0 1-2.4-2.4L14.5 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  volume: '<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 19c.5-3.2 2.8-5 6-5s5.5 1.8 6 5M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.8.6 3 2.2 3.4 4.7"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
};

export function icon(name, size = 20) {
  const span = document.createElement("span");
  span.className = "ico";
  span.style.width = span.style.height = `${size}px`;
  span.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.spark}</svg>`;
  return span;
}

export const ICON_NAMES = Object.keys(ICONS).slice(0, 12);

export function avatar(d, size = 44) {
  const el = h("div", { class: "avatar", style: { "--h": d.hue ?? 190, width: `${size}px`, height: `${size}px` } }, icon(d.icon, Math.round(size * 0.5)));
  return el;
}

const STATUS_CLASS = { Active: "ok", Available: "idle", Working: "work", "Needs Attention": "warn", Paused: "off", Archived: "off" };
export const statusChip = (status) => h("span", { class: `chip st-${STATUS_CLASS[status] || "idle"}` }, h("i", { class: "dot" }), status);

export const PROVENANCE = {
  stated: ["Stated by you", "prov-stated"],
  confirmed: ["Confirmed", "prov-confirmed"],
  inferred: ["AI inference", "prov-inferred"],
  recommendation: ["AI recommendation", "prov-reco"],
};
export const provBadge = (p) => h("span", { class: `prov ${PROVENANCE[p]?.[1] || ""}` }, PROVENANCE[p]?.[0] || p);

export function ago(iso) {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 14) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Plain-text -> DOM with a tiny, safe subset of markdown: paragraphs, bullet and
// numbered lists, **bold**. Model output is never trusted as HTML.
export function renderText(text) {
  const root = h("div", { class: "rich" });
  const inline = (line) => {
    const parts = String(line).split(/\*\*(.+?)\*\*/g);
    return parts.map((p, i) => (i % 2 ? h("strong", null, p) : p));
  };
  for (const block of String(text).replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = block.split("\n").filter((l) => l.trim());
    if (!lines.length) continue;
    if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      root.append(h("ul", null, lines.map((l) => h("li", null, inline(l.replace(/^\s*[-*•]\s+/, ""))))));
    } else if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      root.append(h("ol", null, lines.map((l) => h("li", null, inline(l.replace(/^\s*\d+[.)]\s+/, ""))))));
    } else {
      root.append(h("p", null, ...lines.flatMap((l, i) => (i ? [h("br"), ...inline(l)] : inline(l)))));
    }
  }
  return root;
}

// ---- toasts, modals ---------------------------------------------------------

export function toast(message, kind = "info") {
  const t = h("div", { class: `toast ${kind}` }, message);
  document.getElementById("toasts").append(t);
  setTimeout(() => t.classList.add("out"), 3800);
  setTimeout(() => t.remove(), 4300);
}

export function modal({ title, body, actions = [], wide = false, onClose, sheet = false }) {
  const root = document.getElementById("overlay-root");
  const close = () => {
    back.remove();
    document.removeEventListener("keydown", onKey);
    onClose?.();
  };
  const onKey = (e) => e.key === "Escape" && close();
  const panel = h(
    "div",
    { class: `modal ${wide ? "wide" : ""} ${sheet ? "sheet" : ""}`, role: "dialog", "aria-modal": "true", "aria-label": title },
    h("div", { class: "modal-head" }, h("h2", null, title), h("button", { class: "icon-btn", "aria-label": "Close", onclick: close }, icon("close", 18))),
    h("div", { class: "modal-body" }, body),
    actions.length ? h("div", { class: "modal-actions" }, actions) : null,
  );
  const back = h("div", { class: "backdrop", onmousedown: (e) => e.target === back && close() }, panel);
  root.append(back);
  document.addEventListener("keydown", onKey);
  setTimeout(() => panel.querySelector("textarea, input, select, button.primary")?.focus(), 30);
  return { close, panel };
}

export function confirmDialog({ title, message, confirmLabel = "Confirm", danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };
    const m = modal({
      title,
      body: h("p", { class: "muted-p" }, message),
      onClose: () => finish(false),
      actions: [
        h("button", { class: "btn", onclick: () => m.close() }, "Cancel"),
        h("button", { class: `btn ${danger ? "danger" : "primary"}`, onclick: () => (finish(true), m.close()) }, confirmLabel),
      ],
    });
  });
}

// A text prompt in the app's own style (no window.prompt on a phone).
export function promptDialog({ title, label, placeholder = "", multiline = true, confirmLabel = "Send", initial = "" }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };
    const field = multiline ? h("textarea", { rows: 4, placeholder, value: initial }) : h("input", { type: "text", placeholder, value: initial });
    const m = modal({
      title,
      body: h("label", { class: "field" }, h("span", null, label), field),
      onClose: () => finish(null),
      actions: [
        h("button", { class: "btn", onclick: () => m.close() }, "Cancel"),
        h("button", { class: "btn primary", onclick: () => (finish(field.value.trim() || null), m.close()) }, confirmLabel),
      ],
    });
  });
}

export function emptyState(title, text, action) {
  return h("div", { class: "empty" }, h("strong", null, title), text ? h("p", null, text) : null, action || null);
}

export function spinner(label = "Thinking") {
  return h("span", { class: "thinking" }, label, h("i"), h("i"), h("i"));
}

// Chip list editor: add/remove short strings (responsibilities, expertise...).
export function listEditor({ items, onChange, placeholder = "Add…", ordered = false }) {
  const wrap = h("div", { class: "list-editor" });
  const render = () => {
    clear(wrap);
    items.forEach((it, i) =>
      wrap.append(
        h(
          "div",
          { class: "le-row" },
          ordered ? h("span", { class: "le-n" }, String(i + 1)) : null,
          h("input", { type: "text", value: it, "aria-label": "Item", oninput: (e) => { items[i] = e.target.value; onChange(items); } }),
          h("button", { class: "icon-btn", "aria-label": "Remove", onclick: () => { items.splice(i, 1); onChange(items); render(); } }, icon("close", 16)),
        ),
      ),
    );
    const add = h("input", { type: "text", placeholder, class: "le-add", "aria-label": placeholder });
    const commit = () => {
      const v = add.value.trim();
      if (!v) return;
      items.push(v);
      onChange(items);
      render();
      wrap.querySelector(".le-add")?.focus();
    };
    add.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), commit()));
    add.addEventListener("blur", commit);
    wrap.append(h("div", { class: "le-row" }, add, h("button", { class: "btn small", onclick: commit }, "Add")));
  };
  render();
  return wrap;
}

// Multi-select as toggle chips.
export function chipSelect({ options, selected, onChange, single = false }) {
  const wrap = h("div", { class: "chip-select" });
  const render = () => {
    clear(wrap);
    for (const o of options) {
      const val = typeof o === "string" ? o : o.value;
      const label = typeof o === "string" ? o : o.label;
      const on = selected.includes(val);
      wrap.append(
        h("button", { type: "button", class: `toggle ${on ? "on" : ""}`, "aria-pressed": String(on), onclick: () => {
          if (single) selected.splice(0, selected.length, val);
          else if (on) selected.splice(selected.indexOf(val), 1);
          else selected.push(val);
          onChange(selected);
          render();
        } }, label),
      );
    }
  };
  render();
  return wrap;
}
