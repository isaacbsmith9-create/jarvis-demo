import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomBytes } from "node:crypto";

// One JSON document on disk, loaded into memory, written atomically after every
// mutation. Each collection below is a table in the Director data model
// (directors, memory, sessions, messages, plans, ...). It is deliberately a thin
// layer: every caller goes through Store, so swapping the file for SQLite or the
// hub's database later changes this one file and nothing else.
//
// Records are structured and versioned (see `revise`) rather than folded into one
// ever-growing prompt: a Director's context is assembled per task from these
// rows, and only from rows it is authorized to see.

export const COLLECTIONS = [
  "departments", // director_departments
  "directors", // directors (+ responsibilities, instructions, permissions, collaboration embedded)
  "memory", // director_memory (+ sources and revision history embedded)
  "sessions", // director_sessions / director_conversations
  "messages", // director_messages
  "plans", // director_plans
  "assignments", // director_assignments
  "knowledge", // director knowledge base
  "meetings", // director_meetings / director_collaborations / participants
  "approvals", // pending + decided permission requests
  "activity", // director_activity
  "audit", // director_audit_logs
];

const emptyDb = () => ({ version: 1, ...Object.fromEntries(COLLECTIONS.map((c) => [c, []])) });

export const newId = (prefix) => `${prefix}_${randomBytes(6).toString("hex")}`;
export const nowIso = () => new Date().toISOString();

export class Store {
  constructor(path) {
    this.path = path;
    this.db = emptyDb();
    if (path && existsSync(path)) {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      this.db = { ...emptyDb(), ...raw };
    }
  }

  get isEmpty() {
    return this.db.directors.length === 0 && this.db.departments.length === 0;
  }

  save() {
    if (!this.path) return; // in-memory store (tests)
    mkdirSync(dirname(this.path), { recursive: true });
    const tmp = `${this.path}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    renameSync(tmp, this.path); // atomic on the same filesystem: never a half-written file
  }

  all(c) {
    return this.db[c];
  }

  get(c, id) {
    return this.db[c].find((r) => r.id === id) || null;
  }

  where(c, pred) {
    return this.db[c].filter(pred);
  }

  insert(c, record) {
    const rec = { id: record.id || newId(c.slice(0, 3)), ...record };
    this.db[c].push(rec);
    this.save();
    return rec;
  }

  // Shallow-merge patch. Returns the stored record.
  update(c, id, patch) {
    const rec = this.get(c, id);
    if (!rec) return null;
    Object.assign(rec, patch);
    this.save();
    return rec;
  }

  remove(c, id) {
    const i = this.db[c].findIndex((r) => r.id === id);
    if (i < 0) return false;
    this.db[c].splice(i, 1);
    this.save();
    return true;
  }

  removeWhere(c, pred) {
    const before = this.db[c].length;
    this.db[c] = this.db[c].filter((r) => !pred(r));
    if (this.db[c].length !== before) this.save();
    return before - this.db[c].length;
  }

  // Version history: before a record changes, its previous values for the named
  // fields are pushed onto `revisions` with who changed it and why. Nothing is
  // overwritten without a trace; this is what makes "edit everything the system
  // remembers" safe.
  revise(c, id, patch, { by = "user", note = "" } = {}) {
    const rec = this.get(c, id);
    if (!rec) return null;
    const before = {};
    for (const k of Object.keys(patch)) before[k] = rec[k];
    rec.revisions = rec.revisions || [];
    rec.revisions.push({ at: nowIso(), by, note, before });
    Object.assign(rec, patch, { updatedAt: nowIso() });
    this.save();
    return rec;
  }

  log(actor, type, text, refs = {}) {
    return this.insert("activity", { at: nowIso(), actor, type, text, refs });
  }

  audit(actor, action, detail = {}) {
    return this.insert("audit", { at: nowIso(), actor, action, detail });
  }
}
