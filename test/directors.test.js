import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createLlm, parseJsonLoose } from "../lib/directors/llm.js";
import { createService } from "../lib/directors/service.js";
import { createApi } from "../lib/directors/api.js";
import { Store } from "../lib/directors/store.js";
import { decide, canCollaborate, levelOf } from "../lib/directors/permissions.js";
import { quoteIsVerbatim } from "../lib/directors/memory.js";
import { findOverlaps } from "../lib/directors/oversight.js";
import { directorSystem } from "../lib/directors/context.js";
import { registerConnector, unregisterConnector } from "../lib/directors/connectors.js";

const FAKE = fileURLToPath(new URL("./fixtures/fake-claude.mjs", import.meta.url));
const llm = createLlm({ bin: FAKE, timeoutMs: 20000 });
const make = () => createService({ store: new Store(null), llm });
const byTemplate = (svc, t) => svc.store.all("directors").find((d) => d.templateId === t);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 8000) {
  const t = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t > ms) throw new Error("timed out");
    await sleep(40);
  }
}

test("seeds the seven-Director network with honest empty memory", () => {
  const svc = make();
  const ov = svc.overview();
  assert.equal(ov.directors.length, 7);
  assert.equal(ov.counts.activeDirectors, 7);
  assert.equal(svc.store.all("memory").length, 0);
  assert.ok(ov.directors.every((d) => d.summary.startsWith("Not onboarded")));
  assert.ok(ov.directors.every((d) => d.status === "Needs Attention"));
  const strength = byTemplate(svc, "strength");
  assert.equal(strength.questions.length, 10);
  assert.ok(strength.collaboration.allowed.includes(byTemplate(svc, "basketball").id));
});

test("seeding is idempotent against an existing store", () => {
  const store = new Store(null);
  createService({ store, llm });
  createService({ store, llm });
  assert.equal(store.all("directors").length, 7);
});

test("permission levels: unknown actions are Level 3, and gates cannot be turned into auto", () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  assert.equal(levelOf("totally.new.action"), 3);
  assert.equal(decide(d, "recommend").mode, "auto");
  assert.equal(decide(d, "plan.update").mode, "approval");
  assert.equal(decide(d, "purchase").mode, "explicit");
  const paused = { ...d, status: "paused" };
  assert.equal(decide(paused, "recommend").mode, "denied");
  // normalizeLevels refuses an "auto" value on level 2
  const updated = svc.updateDirector(d.id, { permissions: { levels: { l2: "auto", l3: "auto" } } });
  assert.equal(updated.config.permissions.levels.l2, "approval");
  assert.equal(updated.config.permissions.levels.l3, "explicit");
});

test("collaboration follows the approved list only", () => {
  const svc = make();
  const strength = byTemplate(svc, "strength");
  const basketball = byTemplate(svc, "basketball");
  const college = byTemplate(svc, "college");
  assert.equal(canCollaborate(strength, basketball), true);
  assert.equal(canCollaborate(strength, college), false);
  assert.equal(canCollaborate(strength, strength), false);
});

test("quote verification: only real user words count as stated", () => {
  const user = ["I want to become more explosive, not bigger."];
  assert.equal(quoteIsVerbatim("I want to become more explosive", user), true);
  assert.equal(quoteIsVerbatim("i WANT to become more explosive!", user), true);
  assert.equal(quoteIsVerbatim("I love heavy squats", user), false);
  assert.equal(quoteIsVerbatim("hi", ["hi"]), false); // too short to count
});

test("chat → extraction: verified statements are recorded, guesses wait for confirmation", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const { session } = svc.newSession(d.id);
  await svc.sendMessage(d.id, session.id, { text: "I prefer explosive plyometric work over bodybuilding." });
  const res = await svc.extractFromSession(d.id, session.id);
  assert.equal(res.applied.length, 1);
  assert.equal(res.applied[0].memory.provenance, "stated");
  assert.equal(res.applied[0].memory.status, "confirmed");
  assert.equal(res.proposed.length, 1);
  assert.equal(res.proposed[0].memory.provenance, "inferred");
  assert.equal(res.proposed[0].memory.status, "proposed");

  // The unconfirmed inference is labeled as a guess in the Director's own prompt.
  const sys = await directorSystem(svc.store, svc.store.get("directors", d.id));
  assert.match(sys, /UNCONFIRMED inference/);
  assert.match(sys, /user's own words/);

  // Confirming promotes an inference to a confirmed interpretation, not "stated".
  const confirmed = svc.memoryAction.confirm(d.id, res.proposed[0].memory.id);
  assert.equal(confirmed.status, "confirmed");
  assert.equal(confirmed.provenance, "confirmed");
  assert.ok(confirmed.revisions.length >= 1);
});

test("a fabricated 'stated' quote is downgraded to an unconfirmed inference", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const { session } = svc.newSession(d.id);
  svc.store.insert("messages", { id: "m1", sessionId: session.id, directorId: d.id, role: "user", text: "Hello there, nice to meet you.", at: "x" });
  const fake = { json: async () => ({ items: [{ op: "add", section: "goals", text: "Wants a 40 inch vertical", provenance: "stated", quote: "I want a forty inch vertical" }] }), complete: async () => "" };
  const svc2 = createService({ store: svc.store, llm: fake });
  const res = await svc2.extractFromSession(d.id, session.id);
  assert.equal(res.applied.length, 0);
  assert.equal(res.proposed[0].memory.provenance, "inferred");
});

test("user corrections update the existing item with revision history", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const m = svc.memoryAction.add(d.id, { section: "goals", text: "Gain muscle size" });
  const { session } = svc.newSession(d.id);
  await svc.sendMessage(d.id, session.id, { text: "Actually, I don't want to prioritize muscle size. Explosiveness matters more." });
  const res = await svc.extractFromSession(d.id, session.id);
  assert.equal(res.applied.length, 1);
  const now = svc.store.get("memory", m.id);
  assert.match(now.text, /muscle size/);
  assert.equal(now.revisions.at(-1).before.text, "Gain muscle size");
  assert.match(res.explanation, /corrected/);
});

test("a Director's context never includes another Director's memory", async () => {
  const svc = make();
  const strength = byTemplate(svc, "strength");
  const nutrition = byTemplate(svc, "nutrition");
  svc.memoryAction.add(strength.id, { section: "philosophy", text: "SECRET-STRENGTH-BELIEF" });
  const sys = await directorSystem(svc.store, svc.store.get("directors", nutrition.id));
  assert.equal(sys.includes("SECRET-STRENGTH-BELIEF"), false);
  assert.match(sys, /Nothing yet/);
});

test("disabled memory categories are not shown to the Director", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  svc.memoryAction.add(d.id, { section: "constraints", text: "HIDDEN-CONSTRAINT" });
  svc.updateDirector(d.id, { memory: { categories: { constraints: false } } });
  const sys = await directorSystem(svc.store, svc.store.get("directors", d.id));
  assert.equal(sys.includes("HIDDEN-CONSTRAINT"), false);
});

test("app data reaches only Directors granted that app, and only when connected", async () => {
  const svc = make();
  const strength = svc.store.get("directors", byTemplate(svc, "strength").id); // granted athlete-os
  const nutrition = svc.store.get("directors", byTemplate(svc, "nutrition").id); // not granted
  let sys = await directorSystem(svc.store, strength);
  assert.match(sys, /None\. No connected app/);
  registerConnector({ id: "athlete-os", read: async () => "Vertical: 28in" });
  try {
    sys = await directorSystem(svc.store, strength);
    assert.match(sys, /Vertical: 28in/);
    sys = await directorSystem(svc.store, nutrition);
    assert.equal(sys.includes("Vertical: 28in"), false);
  } finally {
    unregisterConnector("athlete-os");
  }
});

test("director consults follow collaboration permissions", async () => {
  const svc = make();
  const strength = byTemplate(svc, "strength");
  const { session } = svc.newSession(strength.id);
  const r = await svc.sendMessage(strength.id, session.id, { text: "Please ask the basketball director what matters." });
  assert.equal(r.consults.length, 1);
  assert.match(r.consults[0].text, /shot preparation/);
  assert.equal(r.directorMessage.text.includes("[[CONSULT"), false);

  // college is not on strength's approved list: the consult is refused
  const college = byTemplate(svc, "college");
  svc.updateDirector(byTemplate(svc, "basketball").id, { collaboration: { allowed: [] } });
  svc.store.update("directors", strength.id, { collaboration: { allowed: [college.id].filter(() => false), rules: "" } });
  const r2 = await svc.sendMessage(strength.id, session.id, { text: "Now ask the basketball director again." });
  assert.equal(r2.consults[0].blocked, true);
});

test("onboarding: opens with the framing line, finishes into a reviewable profile", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const { session, messages } = svc.newSession(d.id, { mode: "onboarding" });
  assert.match(messages[0].text, /Before I begin working with you/);
  assert.equal(svc.store.get("directors", d.id).onboarding.status, "in_progress");
  await assert.rejects(svc.finishOnboarding(d.id, session.id), /Answer at least a couple/);
  await svc.sendMessage(d.id, session.id, { text: "I want to become more explosive for basketball." });
  await svc.sendMessage(d.id, session.id, { text: "I can train three weekday evenings." });
  const out = await svc.finishOnboarding(d.id, session.id);
  assert.equal(out.applied, 1);
  assert.equal(out.proposed, 1);
  const det = svc.detail(d.id);
  assert.equal(det.onboarding.status, "complete");
  assert.equal(det.profileDoc.unanswered[0], "Injury history");
  assert.equal(det.profileDoc.confirmedAt, null);
  const c = svc.confirmProfileDoc(d.id);
  assert.equal(c.confirmed, 1);
  assert.ok(svc.store.get("directors", d.id).profileDoc.confirmedAt);
});

test("plans: a Director draft is only proposed; revising an active plan needs approval", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const draft = await svc.generatePlan(d.id, "Explosiveness plan please");
  assert.equal(draft.status, "proposed");
  const active = svc.updatePlanByUser(d.id, draft.id, { status: "active" });
  assert.equal(active.status, "active");
  const r = await svc.requestPlanRevision(d.id, draft.id, "Add contrast training");
  assert.equal(r.status, "pending");
  assert.equal(svc.store.get("plans", draft.id).title, "Explosiveness plan"); // untouched until approved
  const apr = svc.decideApproval(r.approval.id, { decision: "approve" });
  assert.equal(apr.status, "approved");
  assert.equal(svc.store.get("plans", draft.id).title, "Explosiveness plan v2");
  assert.ok(svc.store.get("plans", draft.id).revisions.length >= 2);
  assert.throws(() => svc.decideApproval(r.approval.id, { decision: "approve" }), /already decided/);
});

test("level 3 approvals need explicit authorization; denied levels refuse outright", () => {
  const svc = make();
  const d = svc.store.get("directors", byTemplate(svc, "strength").id);
  const r = svc.requestAction(d, { type: "message.send", title: "Email the coach" });
  assert.equal(r.status, "pending");
  assert.equal(r.approval.level, 3);
  assert.throws(() => svc.decideApproval(r.approval.id, { decision: "approve" }), /explicit authorization/i);
  const done = svc.decideApproval(r.approval.id, { decision: "approve", authorize: true });
  assert.match(done.result, /nothing external was changed/);
  svc.updateDirector(d.id, { permissions: { levels: { l3: "deny" } } });
  assert.equal(svc.requestAction(d, { type: "purchase", title: "Buy shoes" }).status, "denied");
  assert.ok(svc.listAudit().some((a) => a.action === "action.requested"));
});

test("assignments run in the background and land for review", async () => {
  const svc = make();
  const d = byTemplate(svc, "academic");
  const a = svc.createAssignment(d.id, { description: "Review my academic workload", priority: "high" });
  assert.equal(a.status, "queued");
  svc.runAssignment(d.id, a.id);
  const done = await waitFor(() => svc.store.get("assignments", a.id).status === "review" && svc.store.get("assignments", a.id));
  assert.match(done.result.content, /Move Tuesday lift/);
});

test("meetings: positions, challenges, synthesis; cross-department plans wait for approval", async () => {
  const svc = make();
  const ids = [byTemplate(svc, "strength").id, byTemplate(svc, "basketball").id];
  assert.throws(() => svc.createMeeting({ objective: "x", directorIds: [ids[0]] }), /at least two/);
  const m = svc.createMeeting({ objective: "How much strength vs skill?", directorIds: ids });
  const done = await waitFor(() => ["complete", "failed"].includes(svc.getMeeting(m.id).status) && svc.getMeeting(m.id));
  assert.equal(done.status, "complete", done.error);
  assert.equal(Object.keys(done.positions).length, 2);
  assert.ok(done.synthesis.disagreements.length >= 1);
  assert.equal(done.synthesis.actions[0].status, "pending");
  assert.equal(svc.store.where("plans", (p) => p.origin === "collaboration").length, 0); // not committed yet
  svc.decideApproval(done.synthesis.actions[0].approvalId, { decision: "approve" });
  assert.equal(svc.store.where("plans", (p) => p.origin === "collaboration").length, 1);
});

test("JARVIS routes cross-department asks into a collaboration", async () => {
  const svc = make();
  const r = await svc.jarvisAsk("I want to become a significantly better guard over six months");
  assert.equal(r.route.type, "collaborate");
  assert.ok(svc.getMeeting(r.route.meetingId));
  await waitFor(() => svc.getMeeting(r.route.meetingId).status !== "running");
});

test("studio: proposal from a description, template-only proposal, and fallback on model failure", async () => {
  const svc = make();
  const p = await svc.studioPropose({ description: "I want a Mental Performance Director for confidence and focus." });
  assert.equal(p.source, "jarvis");
  assert.equal(p.proposal.name, "Mental Performance Director");
  assert.equal(p.proposal.departmentId, "dep_athletic");
  const t = await svc.studioPropose({ templateId: "financial" });
  assert.equal(t.source, "template");
  const bad = createService({ store: svc.store, llm: createLlm({ bin: FAKE, timeoutMs: 15000 }) });
  process.env.FAKE_CLAUDE_FAIL = "STUDIO_PROPOSE";
  try {
    const f = await bad.studioPropose({ description: "I need a Career Director" });
    assert.equal(f.source, "fallback");
    assert.ok(f.warning);
  } finally {
    delete process.env.FAKE_CLAUDE_FAIL;
  }
  const created = svc.createFromStudio({ ...p.proposal, newDepartment: undefined });
  assert.equal(created.name, "Mental Performance Director");
  assert.equal(svc.overview().directors.length, 8);
  assert.throws(() => svc.createFromStudio({ ...p.proposal }), /already exists/);
});

test("validation: a Director needs a lane", () => {
  const svc = make();
  assert.throws(() => svc.createDirector({ name: "Empty", departmentId: "dep_athletic", responsibilities: [] }), /responsibility/);
  assert.throws(() => svc.createDirector({ name: "X", departmentId: "nope", responsibilities: ["a"] }), /department/);
});

test("delete: requires the name; preserve keeps records, transfer moves plans, erase removes all", async () => {
  const svc = make();
  const a = byTemplate(svc, "strength");
  const b = byTemplate(svc, "basketball");
  svc.createPlanByUser(a.id, { title: "Plan A" });
  svc.memoryAction.add(a.id, { section: "goals", text: "Goal" });
  assert.throws(() => svc.deleteDirector(a.id, { disposition: "preserve", confirmName: "nope" }), /exact name/);
  svc.deleteDirector(a.id, { disposition: "transfer", transferTo: b.id, confirmName: a.name });
  assert.equal(svc.store.where("plans", (p) => p.directorId === b.id).length, 1);
  assert.equal(svc.store.where("memory", (m) => m.directorId === a.id).length, 1); // preserved in the vault
  assert.equal(svc.overview().directors.some((d) => d.id === a.id), false);
  assert.ok(svc.exportDirector(a.id).memory.length === 1);
  const c = byTemplate(svc, "nutrition");
  svc.memoryAction.add(c.id, { section: "goals", text: "x" });
  svc.deleteDirector(c.id, { disposition: "erase", confirmName: c.name });
  assert.equal(svc.store.all("memory").some((m) => m.directorId === c.id), false);
  assert.equal(svc.store.get("directors", c.id), null);
});

test("duplicate copies configuration but never memory", () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  svc.memoryAction.add(d.id, { section: "goals", text: "private" });
  const copy = svc.duplicateDirector(d.id);
  assert.match(copy.name, /\(copy\)/);
  assert.equal(svc.store.where("memory", (m) => m.directorId === copy.id).length, 0);
});

test("config edits keep version history", () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const out = svc.updateDirector(d.id, { description: "New description" });
  assert.equal(out.version, 2);
  assert.equal(out.versions.length, 1);
});

test("history is searchable across conversations, profile changes and plans", async () => {
  const svc = make();
  const d = byTemplate(svc, "strength");
  const { session } = svc.newSession(d.id);
  await svc.sendMessage(d.id, session.id, { text: "Let's talk about kettlebell swings." });
  svc.createPlanByUser(d.id, { title: "Swing plan", objective: "kettlebell power" });
  const h = svc.history(d.id, "kettlebell");
  assert.ok(h.some((e) => e.type === "conversation"));
  assert.ok(h.some((e) => e.type === "plan"));
  assert.equal(svc.history(d.id, "zzzz-nothing").length, 0);
});

test("oversight finds overlapping responsibilities", () => {
  const a = { id: "a", name: "A", status: "active", responsibilities: ["Sleep and recovery routines"] };
  const b = { id: "b", name: "B", status: "active", responsibilities: ["Recovery and sleep routine"] };
  const c = { id: "c", name: "C", status: "active", responsibilities: ["College application timelines"] };
  const o = findOverlaps([a, b, c]);
  assert.equal(o.length, 1);
  assert.equal(o[0].a.id, "a");
});

test("llm helpers: loose JSON parsing and model failure surfaces as 502", async () => {
  assert.deepEqual(parseJsonLoose('Sure!\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonLoose('prefix {"a":{"b":2}} suffix'), { a: { b: 2 } });
  assert.throws(() => parseJsonLoose("nothing"), /no JSON/);
  const svc = make();
  const d = byTemplate(svc, "strength");
  process.env.FAKE_CLAUDE_FAIL = "CHAT";
  try {
    const { session } = svc.newSession(d.id);
    await assert.rejects(svc.sendMessage(d.id, session.id, { text: "hello" }), (e) => e.status === 502);
    // the user's message was kept so a retry does not duplicate it
    assert.equal(svc.store.where("messages", (m) => m.role === "user").length, 1);
  } finally {
    delete process.env.FAKE_CLAUDE_FAIL;
  }
});

// ---- HTTP layer ------------------------------------------------------------

let base;
before(async () => {
  const svc = make();
  const api = createApi(svc, { originAllowed: (o) => o === "http://localhost:1", tts: async () => ({ format: "mp3", data: "AAA" }) });
  const server = createServer((req, res) => api(req, res));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
  server.unref();
});

const call = (path, { method = "GET", body, origin = "http://localhost:1" } = {}) =>
  fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) }, body: body ? JSON.stringify(body) : undefined });

test("api: overview, detail, 404s and method errors", async () => {
  const ov = await (await call("/api/directors/overview")).json();
  assert.equal(ov.directors.length, 7);
  const id = ov.directors[0].id;
  assert.equal((await call(`/api/directors/${id}`)).status, 200);
  assert.equal((await call("/api/directors/dir_missing")).status, 404);
  assert.equal((await call("/api/nope")).status, 404);
  assert.equal((await call(`/api/directors/overview`, { method: "DELETE" })).status, 405);
});

test("api: state-changing requests need an allowed Origin", async () => {
  const id = (await (await call("/api/directors/overview")).json()).directors[0].id;
  const evil = await call(`/api/directors/${id}/status`, { method: "POST", body: { status: "paused" }, origin: "http://evil.example" });
  assert.equal(evil.status, 403);
  const none = await call(`/api/directors/${id}/status`, { method: "POST", body: { status: "paused" }, origin: null });
  assert.equal(none.status, 403);
  const ok = await call(`/api/directors/${id}/status`, { method: "POST", body: { status: "paused" } });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).status, "Paused");
  const talk = await call(`/api/directors/${id}/sessions/new/messages`, { method: "POST", body: { text: "hi" } });
  assert.equal(talk.status, 409); // paused Directors do not talk
  await call(`/api/directors/${id}/status`, { method: "POST", body: { status: "active" } });
});

test("api: full conversation round trip with validation errors", async () => {
  const id = (await (await call("/api/directors/overview")).json()).directors[1].id;
  const bad = await call(`/api/directors/${id}/sessions/new/messages`, { method: "POST", body: { text: "  " } });
  assert.equal(bad.status, 400);
  const res = await (await call(`/api/directors/${id}/sessions/new/messages`, { method: "POST", body: { text: "I prefer shooting off the dribble." } })).json();
  assert.ok(res.directorMessage.text);
  const sid = res.session.id;
  const ex = await (await call(`/api/directors/${id}/sessions/${sid}/extract`, { method: "POST", body: {} })).json();
  assert.equal(ex.applied.length, 1);
  const mem = await (await call(`/api/directors/${id}/memory`)).json();
  assert.equal(mem.length, 2);
  const exp = await call(`/api/directors/${id}/export`);
  assert.match(exp.headers.get("content-disposition"), /attachment/);
  assert.equal((await call("/api/tts", { method: "POST", body: { text: "hello" } })).status, 200);
});

test("api: malformed JSON is a 400, not a crash", async () => {
  const r = await fetch(base + "/api/jarvis/ask", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:1" }, body: "{nope" });
  assert.equal(r.status, 400);
});
