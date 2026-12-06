import { SECTIONS } from "./templates.js";
import { nowIso, newId } from "./store.js";
import { str } from "./schema.js";

// Director memory = the intelligence profile = one set of records. Each record
// belongs to ONE Director, sits in one of six sections, and carries:
//   - provenance: stated | confirmed | inferred | recommendation
//   - status:     proposed | confirmed | retired | rejected
//   - source:     where it came from (session, message, the user's own words)
//   - revisions:  every earlier value, who changed it, when
//
// The rule that holds the whole design together: an AI guess is never silently
// promoted to the user's belief. `stated` is only ever assigned to words the
// user actually typed or said (verified below against the transcript), and an
// inference only becomes `confirmed` when the user confirms it.

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Is `quote` really something the user said? The model proposes the quote; we
// check it, so a hallucinated "you told me..." cannot be recorded as stated.
export function quoteIsVerbatim(quote, userTexts) {
  const q = norm(quote);
  if (q.length < 8) return false;
  return userTexts.some((t) => norm(t).includes(q));
}

export function activeMemory(store, directorId) {
  return store.where("memory", (m) => m.directorId === directorId && (m.status === "confirmed" || m.status === "proposed"));
}

const ALLOWED_PROVENANCE = ["stated", "inferred", "recommendation"];

// Applies the structured result of an extraction pass. Returns what happened so
// the interface can tell the user, in plain terms, what changed and why.
//   applied:  recorded immediately (verified user statements)
//   proposed: waiting for the user to confirm, edit or dismiss
export function applyExtraction(store, director, ctx, result) {
  const applied = [];
  const proposed = [];
  const items = Array.isArray(result?.items) ? result.items.slice(0, 8) : [];
  const enabled = director.memory?.categories || {};

  for (const raw of items) {
    const op = ["add", "update", "retire"].includes(raw?.op) ? raw.op : "add";
    const section = SECTIONS.includes(raw?.section) ? raw.section : null;
    const text = str(raw?.text, 500);
    const quote = str(raw?.quote, 500);
    let provenance = ALLOWED_PROVENANCE.includes(raw?.provenance) ? raw.provenance : "inferred";
    if (!section && op === "add") continue;
    if (op !== "retire" && !text) continue;
    if (section && enabled[section] === false) continue; // user switched this category off

    const verified = provenance === "stated" && quoteIsVerbatim(quote, ctx.userTexts);
    if (provenance === "stated" && !verified) provenance = "inferred"; // never trust an unverifiable "you said"

    const source = { sessionId: ctx.sessionId, messageId: ctx.messageId || null, quote: verified ? quote : quote || null, at: nowIso() };

    if (op === "add") {
      const dup = activeMemory(store, director.id).find((m) => norm(m.text) === norm(text));
      if (dup) continue;
      const rec = store.insert("memory", {
        id: newId("mem"),
        directorId: director.id,
        section,
        text,
        provenance,
        status: verified ? "confirmed" : "proposed",
        source,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        revisions: [],
        autoRecorded: verified,
      });
      (verified ? applied : proposed).push({ op, memory: rec });
      continue;
    }

    // update / retire act on an existing record of THIS Director
    const target = store.get("memory", raw.id);
    if (!target || target.directorId !== director.id || (target.status !== "confirmed" && target.status !== "proposed")) continue;

    if (verified) {
      const patch = op === "retire" ? { status: "retired" } : { text, provenance: "stated", status: "confirmed", source };
      store.revise("memory", target.id, patch, { by: "director", note: `User said: "${quote}"` });
      applied.push({ op, memory: target });
    } else {
      target.pendingChange = { op, text: op === "retire" ? null : text, provenance, quote: quote || null, at: nowIso() };
      store.save();
      proposed.push({ op, memory: target });
    }
  }

  return { applied, proposed, explanation: str(result?.explanation, 600) };
}

export function confirmMemory(store, id) {
  const m = store.get("memory", id);
  if (!m) return null;
  if (m.pendingChange) {
    const c = m.pendingChange;
    const patch = c.op === "retire" ? { status: "retired" } : { text: c.text, provenance: "confirmed", status: "confirmed" };
    store.revise("memory", id, patch, { by: "user", note: "Confirmed a proposed change" });
    delete m.pendingChange;
    store.save();
    return m;
  }
  const provenance = m.provenance === "inferred" ? "confirmed" : m.provenance;
  return store.revise("memory", id, { status: "confirmed", provenance }, { by: "user", note: "Confirmed" });
}

export function dismissMemory(store, id) {
  const m = store.get("memory", id);
  if (!m) return null;
  if (m.pendingChange) {
    delete m.pendingChange;
    store.save();
    return m;
  }
  return store.revise("memory", id, { status: "rejected" }, { by: "user", note: "Dismissed" });
}

// The user typing into the profile is, by definition, the user stating it.
export function editMemory(store, id, { text, section }) {
  const m = store.get("memory", id);
  if (!m) return null;
  const patch = { status: "confirmed", provenance: "stated" };
  if (text !== undefined) patch.text = str(text, 500);
  if (section && SECTIONS.includes(section)) patch.section = section;
  delete m.pendingChange;
  return store.revise("memory", id, patch, { by: "user", note: "Edited by the user" });
}

export function retireMemory(store, id) {
  return store.revise("memory", id, { status: "retired" }, { by: "user", note: "Removed by the user" });
}

export function addUserMemory(store, directorId, { section, text }) {
  if (!SECTIONS.includes(section)) return null;
  const clean = str(text, 500);
  if (!clean) return null;
  return store.insert("memory", {
    id: newId("mem"),
    directorId,
    section,
    text: clean,
    provenance: "stated",
    status: "confirmed",
    source: { sessionId: null, messageId: null, quote: null, at: nowIso(), note: "Entered directly by the user" },
    createdAt: nowIso(),
    updatedAt: nowIso(),
    revisions: [],
  });
}
