import { Store, newId, nowIso } from "./store.js";
import { DEPARTMENTS, INITIAL_DIRECTORS, SECTIONS, TEMPLATES, templateById, APPS } from "./templates.js";
import { ValidationError, normalizeDirectorInput, normalizeLevels, requireText, str, strList, oneOf } from "./schema.js";
import { canCollaborate, decide, levelOf, LEVEL_LABEL } from "./permissions.js";
import { directorSystem, rosterBlock } from "./context.js";
import { listConnectors } from "./connectors.js";
import { applyExtraction, addUserMemory, confirmMemory, dismissMemory, editMemory, retireMemory } from "./memory.js";
import { findOverlaps, needsInformation, skeletonFromDescription } from "./oversight.js";

// The Director Orchestrator. Everything the API can do is a method here; the API
// layer (api.js) only routes and validates transport. The model sits behind
// `llm` (llm.js) so tests and the hub can substitute their own.

const DAY = 86400000;
const ONBOARDING_OPEN =
  "Before I begin working with you, I want to understand how you think, what you value, and what you're trying to accomplish. Let's build my understanding of your approach.";

const notFound = (what) => Object.assign(new Error(`${what} not found.`), { status: 404 });
const conflict = (msg) => Object.assign(new Error(msg), { status: 409 });
const upstream = (e) => Object.assign(new Error(`The model could not be reached: ${e.message}`), { status: 502 });

// Behavioral instructions derived from the personality selections. Used when the
// user has not (or JARVIS could not) write them: a deterministic baseline, so a
// Director always has real instructions rather than none.
export function instructionsFromPersonality(p = {}) {
  const bits = [];
  if (p.communication?.length) bits.push(`Communicate in a ${p.communication.join(" and ").toLowerCase()} way.`);
  if (p.traits?.length) bits.push(`Carry yourself as ${p.traits.join(", ").toLowerCase()}.`);
  for (const a of p.approach || []) bits.push(`${a.replace(/\.$/, "")}.`);
  if (p.custom) bits.push(p.custom.replace(/\s+$/, ""));
  return bits.join(" ") || "Be clear, honest and useful.";
}

export function createService({ store: injected, llm, dataPath = null, now = () => Date.now() } = {}) {
  const store = injected || new Store(dataPath);

  // ------------------------------------------------------------------ seeding
  function seedIfEmpty() {
    if (!store.isEmpty) return;
    for (const d of DEPARTMENTS) store.insert("departments", { ...d });
    const created = {};
    for (const tid of INITIAL_DIRECTORS) {
      const t = templateById(tid);
      created[tid] = createDirectorRecord({ ...configFromTemplate(t), collaboration: { allowed: [], rules: "" } }, { silent: true }).id;
    }
    // Wire collaboration by template id now that every Director has a real id.
    for (const tid of INITIAL_DIRECTORS) {
      const t = templateById(tid);
      const allowed = t.collaborators.map((c) => created[c]).filter(Boolean);
      store.update("directors", created[tid], { collaboration: { allowed, rules: "" } });
    }
    store.log("JARVIS", "network", "Director network initialised with seven Directors. Each starts with no knowledge of you until onboarded.");
  }

  function configFromTemplate(t) {
    return {
      name: t.name,
      departmentId: t.department,
      icon: t.icon,
      hue: t.hue,
      description: t.description,
      objective: t.objective,
      responsibilities: t.responsibilities,
      exclusions: t.exclusions,
      expertise: t.expertise,
      personality: { ...t.personality, instructions: instructionsFromPersonality(t.personality) },
      memory: { categories: {}, pastConversations: true },
      permissions: { dataAccess: t.dataAccess, levels: {}, research: false },
      collaboration: { allowed: [], rules: "" },
      questions: t.questions,
      templateId: t.id,
    };
  }

  // ------------------------------------------------------------------ directors
  const snapshot = (d) => ({
    at: nowIso(),
    config: JSON.parse(
      JSON.stringify({
        name: d.name, departmentId: d.departmentId, description: d.description, objective: d.objective,
        responsibilities: d.responsibilities, exclusions: d.exclusions, expertise: d.expertise,
        personality: d.personality, memory: d.memory, permissions: d.permissions, collaboration: d.collaboration,
      }),
    ),
  });

  function createDirectorRecord(input, { silent = false } = {}) {
    const body = normalizeDirectorInput(input, { departments: store.all("departments"), directors: store.all("directors") });
    if (!body.personality.instructions) body.personality.instructions = instructionsFromPersonality(body.personality);
    const rec = store.insert("directors", {
      id: newId("dir"),
      ...body,
      status: "active",
      onboarding: { status: "not_started", startedAt: null, completedAt: null },
      profileDoc: null,
      version: 1,
      versions: [],
      lastInteractionAt: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    if (!silent) {
      store.log("JARVIS", "director.created", `Created ${rec.name}.`, { directorId: rec.id });
      store.audit("user", "director.create", { directorId: rec.id, name: rec.name });
    }
    return rec;
  }

  const director = (id) => store.get("directors", id) || (() => { throw notFound("Director"); })();
  const liveDirector = (id) => {
    const d = director(id);
    if (d.status === "deleted") throw notFound("Director");
    return d;
  };
  const deptName = (id) => store.get("departments", id)?.name || "";

  function displayStatus(d) {
    if (d.status === "paused") return "Paused";
    if (d.status === "archived") return "Archived";
    const working =
      store.where("assignments", (a) => a.directorId === d.id && a.status === "working").length > 0 ||
      store.where("meetings", (m) => m.status === "running" && m.directorIds.includes(d.id)).length > 0;
    if (working) return "Working";
    const pendingApprovals = store.where("approvals", (a) => a.directorId === d.id && a.status === "pending").length;
    const unconfirmed = store.where("memory", (m) => m.directorId === d.id && (m.status === "proposed" || m.pendingChange)).length;
    if (d.onboarding.status !== "complete" || pendingApprovals || unconfirmed) return "Needs Attention";
    if (d.lastInteractionAt && now() - Date.parse(d.lastInteractionAt) < 3 * DAY) return "Active";
    return "Available";
  }

  function intelligenceSummary(d) {
    const mem = store.where("memory", (m) => m.directorId === d.id && m.status === "confirmed");
    const open = store.where("memory", (m) => m.directorId === d.id && (m.status === "proposed" || m.pendingChange)).length;
    if (d.onboarding.status === "not_started") return "Not onboarded yet. It knows nothing about you.";
    if (d.onboarding.status === "in_progress") return "Onboarding in progress. Understanding is still forming.";
    const goal = mem.find((m) => m.section === "goals");
    const lead = goal ? `Goal: ${goal.text}` : mem[0] ? mem[0].text : "Profile confirmed.";
    return `${lead.slice(0, 110)}${lead.length > 110 ? "…" : ""} · ${mem.length} confirmed${open ? `, ${open} to review` : ""}`;
  }

  function card(d) {
    return {
      id: d.id,
      name: d.name,
      departmentId: d.departmentId,
      department: deptName(d.departmentId),
      icon: d.icon,
      hue: d.hue,
      description: d.description,
      objective: d.objective,
      responsibilities: d.responsibilities,
      status: displayStatus(d),
      lifecycle: d.status,
      activePlans: store.where("plans", (p) => p.directorId === d.id && p.status === "active").length,
      lastInteractionAt: d.lastInteractionAt,
      summary: intelligenceSummary(d),
      onboarding: d.onboarding,
    };
  }

  function detail(id) {
    const d = liveDirector(id);
    return {
      ...card(d),
      config: pickConfig(d),
      version: d.version,
      versions: d.versions.map((v, i) => ({ n: i + 1, at: v.at })),
      profileDoc: d.profileDoc,
      questions: d.questions,
      collaborators: (d.collaboration.allowed || []).map((x) => store.get("directors", x)).filter(Boolean).map((x) => ({ id: x.id, name: x.name })),
    };
  }

  function pickConfig(d) {
    const { name, departmentId, icon, hue, description, objective, responsibilities, exclusions, expertise, personality, memory, permissions, collaboration, questions, templateId } = d;
    return { name, departmentId, icon, hue, description, objective, responsibilities, exclusions, expertise, personality, memory, permissions, collaboration, questions, templateId };
  }

  function createDirector(input) {
    return card(createDirectorRecord(input));
  }

  function updateDirector(id, patch) {
    const d = liveDirector(id);
    const merged = { ...pickConfig(d), ...patch };
    for (const k of ["personality", "memory", "permissions", "collaboration", "expertise"]) {
      if (patch[k]) merged[k] = { ...d[k], ...patch[k] };
    }
    const body = normalizeDirectorInput(merged, { departments: store.all("departments"), directors: store.all("directors"), selfId: id });
    // Behavioral instructions follow the personality choices unless the user
    // wrote their own text in this same edit.
    if (!patch.personality?.instructions && patch.personality) body.personality.instructions = instructionsFromPersonality(body.personality);
    d.versions.push(snapshot(d));
    Object.assign(d, body, { version: d.version + 1, updatedAt: nowIso() });
    store.save();
    store.audit("user", "director.update", { directorId: id, fields: Object.keys(patch) });
    store.log("JARVIS", "director.updated", `Updated ${d.name}'s configuration.`, { directorId: id });
    return detail(id);
  }

  function setLifecycle(id, status) {
    const d = liveDirector(id);
    if (!["active", "paused", "archived"].includes(status)) throw new ValidationError("Unknown status.");
    store.update("directors", id, { status, updatedAt: nowIso() });
    store.audit("user", `director.${status}`, { directorId: id });
    store.log("JARVIS", "director.status", `${d.name} is now ${status}.`, { directorId: id });
    return card(d);
  }

  function duplicateDirector(id) {
    const d = liveDirector(id);
    let name = `${d.name} (copy)`;
    for (let i = 2; store.all("directors").some((x) => x.name.toLowerCase() === name.toLowerCase()); i++) name = `${d.name} (copy ${i})`;
    const copy = createDirectorRecord({ ...pickConfig(d), name, collaboration: { allowed: [], rules: d.collaboration.rules } });
    return card(copy);
  }

  // Records follow the user's choice:
  //   preserve  keep everything in a hidden vault (exportable)
  //   transfer  plans, assignments and knowledge move to another Director; the
  //             personal memory and conversations are preserved in the vault
  //   erase     everything is removed permanently
  function deleteDirector(id, { disposition, transferTo, confirmName } = {}) {
    const d = liveDirector(id);
    if (str(confirmName, 80).toLowerCase() !== d.name.toLowerCase()) throw new ValidationError("Type the Director's exact name to confirm deletion.");
    if (!["preserve", "transfer", "erase"].includes(disposition)) throw new ValidationError("Choose what happens to this Director's records.");
    const counts = {
      plans: store.where("plans", (x) => x.directorId === id).length,
      assignments: store.where("assignments", (x) => x.directorId === id).length,
      knowledge: store.where("knowledge", (x) => x.directorId === id).length,
      memory: store.where("memory", (x) => x.directorId === id).length,
      sessions: store.where("sessions", (x) => x.directorId === id).length,
    };
    if (disposition === "transfer") {
      const target = liveDirector(transferTo);
      if (target.id === id) throw new ValidationError("Choose a different Director to transfer to.");
      for (const c of ["plans", "assignments", "knowledge"]) for (const r of store.where(c, (x) => x.directorId === id)) r.directorId = target.id;
      store.save();
    }
    if (disposition === "erase") {
      for (const s of store.where("sessions", (x) => x.directorId === id)) store.removeWhere("messages", (m) => m.sessionId === s.id);
      for (const c of ["plans", "assignments", "knowledge", "memory", "sessions", "approvals"]) store.removeWhere(c, (x) => x.directorId === id);
      store.remove("directors", id);
    } else {
      store.update("directors", id, { status: "deleted", deletedAt: nowIso(), deletedDisposition: disposition });
    }
    for (const o of store.all("directors")) o.collaboration.allowed = o.collaboration.allowed.filter((x) => x !== id);
    store.save();
    store.audit("user", "director.delete", { directorId: id, name: d.name, disposition, counts });
    store.log("JARVIS", "director.deleted", `Deleted ${d.name} (${disposition}).`);
    return { ok: true, disposition, counts };
  }

  function exportDirector(id) {
    const d = director(id);
    const sessions = store.where("sessions", (s) => s.directorId === id);
    return {
      exportedAt: nowIso(),
      director: d,
      memory: store.where("memory", (m) => m.directorId === id),
      plans: store.where("plans", (m) => m.directorId === id),
      assignments: store.where("assignments", (m) => m.directorId === id),
      knowledge: store.where("knowledge", (m) => m.directorId === id),
      sessions: sessions.map((s) => ({ ...s, messages: store.where("messages", (m) => m.sessionId === s.id) })),
    };
  }

  // ------------------------------------------------------------------ overview
  function overview() {
    const live = store.where("directors", (d) => d.status !== "deleted");
    const shown = live; // archived Directors are included; the interface tucks them away
    const pendingApprovals = store.where("approvals", (a) => a.status === "pending");
    const proposedMemory = store.where("memory", (m) => m.status === "proposed" || m.pendingChange);
    const proposedPlans = store.where("plans", (p) => p.status === "proposed");
    const runningMeetings = store.where("meetings", (m) => m.status === "running");
    const working = store.where("assignments", (a) => a.status === "working");
    const currentActivity = [
      ...runningMeetings.map((m) => `Meeting in progress: ${m.objective.slice(0, 80)}`),
      ...working.map((a) => `${store.get("directors", a.directorId)?.name || "A Director"} is working on an assignment.`),
    ];
    return {
      departments: store.all("departments").slice().sort((a, b) => a.order - b.order),
      directors: shown.map(card),
      counts: {
        activeDirectors: live.filter((d) => d.status === "active").length,
        ongoingPlans: store.where("plans", (p) => p.status === "active").length,
        pendingRecommendations: pendingApprovals.length + proposedMemory.length + proposedPlans.length,
      },
      currentActivity,
      pendingDecisions: pendingApprovals.map(approvalView),
      activity: store.all("activity").slice(-14).reverse().map(activityView),
      oversight: oversight(),
      apps: listConnectors(),
      templates: TEMPLATES.map(({ id, title, name, department, icon, hue, description }) => ({ id, title, name, department, icon, hue, description })),
    };
  }

  const activityView = (a) => ({
    ...a,
    actorName: a.actor === "JARVIS" ? "JARVIS" : store.get("directors", a.actor)?.name || a.actor,
  });

  function oversight() {
    const live = store.where("directors", (d) => d.status === "active");
    return {
      overlaps: findOverlaps(live),
      attention: needsInformation(live, store.all("memory"), now()),
      pendingApprovals: store.where("approvals", (a) => a.status === "pending").length,
    };
  }

  // ------------------------------------------------------------------ studio
  const STUDIO_SCHEMA = `{"name":"...Director","departmentName":"existing department name or a new one","description":"one sentence","objective":"first objective","responsibilities":["..."],"exclusions":["things it must NOT manage"],"expertise":{"strong":["..."],"cautious":["areas to be careful or defer"]},"personality":{"communication":["Direct|Analytical|Supportive|Challenging|Calm|Detailed|Concise"],"traits":["Professional|Strategic|Competitive|Patient|Analytical|Motivational|Skeptical"],"approach":["Ask questions before making recommendations|Challenge weak reasoning|Explain decisions|Prioritize evidence|Be concise unless detail is requested"],"custom":"user's words about personality","instructions":"behavioral instructions written to the Director in second person"},"dataAccess":["athlete-os|macro-lens|recovery-lens|student-lens|life-os"],"questions":["8-10 onboarding questions"],"icon":"${["dumbbell","ball","leaf","pulse","book","compass","user","brain","coins","search","spark","shield"].join("|")}"}`;

  async function studioPropose({ description, templateId }) {
    const template = templateId ? templateById(templateId) : null;
    if (templateId && !template) throw new ValidationError("Unknown template.");
    const desc = str(description, 2000);
    if (!desc && !template) throw new ValidationError("Describe the Director you want, or pick a template.");

    const base = template ? configFromTemplate(template) : { ...configFromTemplate(templateById("custom")), ...skeletonFromDescription(desc) };
    base.collaboration = { allowed: (template?.collaborators || []).map((tid) => store.where("directors", (d) => d.templateId === tid && d.status === "active")[0]?.id).filter(Boolean), rules: "" };

    // A template with no extra description needs no model call.
    if (template && !desc) return { proposal: base, source: "template" };

    const existing = store.where("directors", (d) => d.status !== "deleted").map((d) => `${d.name} (${deptName(d.departmentId)}): ${d.responsibilities.slice(0, 3).join("; ")}`).join("\n");
    try {
      const out = await llm.json({
        system: "You are JARVIS, Chief Intelligence Officer, drafting a new specialist Director for the user's private AI network. Be specific and keep the Director's lane distinct from the existing Directors. Reply with ONLY a JSON object.",
        prompt:
          `TASK:STUDIO_PROPOSE\nUser request: ${desc || "(none)"}\n` +
          (template ? `Start from this template and adapt it: ${JSON.stringify({ name: template.name, responsibilities: template.responsibilities, exclusions: template.exclusions, expertise: template.expertise })}\n` : "") +
          `Departments that exist: ${store.all("departments").map((d) => d.name).join(", ")}\nExisting Directors:\n${existing}\n` +
          `Return JSON with this shape (all fields required):\n${STUDIO_SCHEMA}`,
      });
      return { proposal: mergeProposal(base, out), source: "jarvis" };
    } catch (e) {
      return { proposal: base, source: "fallback", warning: `JARVIS could not draft this automatically (${e.message}). Fill in the steps yourself or try again.` };
    }
  }

  function mergeProposal(base, out) {
    const p = { ...base };
    p.name = str(out.name, 80) || p.name;
    p.description = str(out.description, 300) || p.description;
    p.objective = str(out.objective, 300) || p.objective;
    const resp = strList(out.responsibilities);
    if (resp.length) p.responsibilities = resp;
    const ex = strList(out.exclusions);
    if (ex.length) p.exclusions = ex;
    if (out.expertise) p.expertise = { strong: strList(out.expertise.strong), cautious: strList(out.expertise.cautious) };
    if (out.personality) p.personality = { ...p.personality, communication: strList(out.personality.communication, 10, 40), traits: strList(out.personality.traits, 10, 40), approach: strList(out.personality.approach, 10, 120), custom: str(out.personality.custom, 1000), instructions: str(out.personality.instructions, 3000) };
    const q = strList(out.questions, 20, 300);
    if (q.length) p.questions = q;
    const apps = strList(out.dataAccess, 20, 40).filter((a) => APPS.some((x) => x.id === a));
    if (apps.length || Array.isArray(out.dataAccess)) p.permissions = { ...p.permissions, dataAccess: apps };
    if (typeof out.icon === "string") p.icon = out.icon;
    const dep = store.all("departments").find((d) => d.name.toLowerCase() === str(out.departmentName, 80).toLowerCase());
    if (dep) p.departmentId = dep.id;
    else if (str(out.departmentName, 80)) p.newDepartment = str(out.departmentName, 80);
    return p;
  }

  const REFINE_KEYS = {
    responsibilities: ["responsibilities", "exclusions"],
    personality: ["personality"],
    expertise: ["expertise"],
    questions: ["questions"],
  };

  async function studioRefine({ step, config, instruction }) {
    if (!REFINE_KEYS[step]) throw new ValidationError("Unknown step.");
    const ask = requireText(instruction, "Tell JARVIS what to change", 1500);
    const current = {};
    for (const k of REFINE_KEYS[step]) current[k] = config?.[k];
    let out;
    try {
      out = await llm.json({
        system: "You are JARVIS refining one section of a Director's configuration. Reply with ONLY a JSON object containing exactly the requested keys.",
        prompt: `TASK:STUDIO_REFINE\nStep: ${step}\nDirector: ${str(config?.name, 80)} — ${str(config?.description, 300)}\nCurrent: ${JSON.stringify(current)}\nUser's instruction: ${ask}\n` +
          (step === "personality" ? `Convert the user's wording into concrete behavioral instructions in "instructions" (second person, 2-5 sentences), and keep communication/traits/approach lists consistent with it.\n` : "") +
          `Return JSON with keys: ${REFINE_KEYS[step].join(", ")}.`,
      });
    } catch (e) {
      throw upstream(e);
    }
    const patch = {};
    if (step === "responsibilities") {
      if (strList(out.responsibilities).length) patch.responsibilities = strList(out.responsibilities);
      if (Array.isArray(out.exclusions)) patch.exclusions = strList(out.exclusions);
    } else if (step === "personality" && out.personality) {
      patch.personality = { communication: strList(out.personality.communication, 10, 40), traits: strList(out.personality.traits, 10, 40), approach: strList(out.personality.approach, 10, 120), custom: str(out.personality.custom, 1000) || str(config?.personality?.custom, 1000), instructions: str(out.personality.instructions, 3000) };
    } else if (step === "expertise" && out.expertise) {
      patch.expertise = { strong: strList(out.expertise.strong), cautious: strList(out.expertise.cautious) };
    } else if (step === "questions" && strList(out.questions, 20, 300).length) {
      patch.questions = strList(out.questions, 20, 300);
    }
    if (Object.keys(patch).length === 0) throw new Error("JARVIS did not return a change. Try rephrasing.");
    return { patch };
  }

  function createFromStudio(config) {
    const c = { ...config };
    if (c.newDepartment && !store.all("departments").some((d) => d.name.toLowerCase() === c.newDepartment.toLowerCase())) {
      const dep = store.insert("departments", { id: newId("dep"), name: str(c.newDepartment, 60), order: store.all("departments").length + 1, description: "" });
      c.departmentId = dep.id;
    } else if (c.newDepartment) {
      c.departmentId = store.all("departments").find((d) => d.name.toLowerCase() === c.newDepartment.toLowerCase()).id;
    }
    return createDirector(c);
  }

  // ------------------------------------------------------------------ sessions & conversation
  const sessionOf = (directorId, sessionId) => {
    const s = store.get("sessions", sessionId);
    if (!s || s.directorId !== directorId) throw notFound("Session");
    return s;
  };

  function listSessions(directorId) {
    liveDirector(directorId);
    return store.where("sessions", (s) => s.directorId === directorId).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }

  function getSession(directorId, sessionId) {
    const s = sessionOf(directorId, sessionId);
    return { session: s, messages: store.where("messages", (m) => m.sessionId === s.id) };
  }

  function newSession(directorId, { mode = "chat", title = "" } = {}) {
    const d = liveDirector(directorId);
    const m = mode === "onboarding" ? "onboarding" : "chat";
    const s = store.insert("sessions", { id: newId("ses"), directorId, mode: m, title: str(title, 80) || (m === "onboarding" ? "Onboarding" : "New session"), createdAt: nowIso(), updatedAt: nowIso(), summary: "", skipped: [], ended: false });
    if (m === "onboarding") {
      store.insert("messages", { id: newId("msg"), sessionId: s.id, directorId, role: "director", text: ONBOARDING_OPEN, at: nowIso(), kind: "onboarding-open" });
      if (d.onboarding.status === "not_started") {
        d.onboarding = { ...d.onboarding, status: "in_progress", startedAt: nowIso() };
        store.save();
        store.log(d.id, "onboarding.started", `${d.name} began onboarding.`, { directorId: d.id, sessionId: s.id });
      }
    }
    summarizeStale(directorId, s.id); // fire and forget
    return getSession(directorId, s.id);
  }

  const recentTranscript = (sessionId, limit = 30) =>
    store
      .where("messages", (m) => m.sessionId === sessionId)
      .slice(-limit)
      .map((m) => {
        if (m.role === "user") return `USER: ${m.text}`;
        if (m.role === "consult") return `[${m.fromName} consulted ${m.toName}. ${m.toName} answered: ${m.text}]`;
        return `YOU: ${m.text}`;
      })
      .join("\n");

  const CONSULT_RE = /\[\[CONSULT:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]\]/g;

  async function sendMessage(directorId, sessionId, { text, attachments = [], retry = false }) {
    const d = liveDirector(directorId);
    if (d.status !== "active") throw conflict(`${d.name} is ${d.status}. Resume it to talk.`);
    const clean = requireText(text, "Message", 8000);
    const session = sessionId ? sessionOf(directorId, sessionId) : store.get("sessions", newSession(directorId).session.id);

    const msgs = store.where("messages", (m) => m.sessionId === session.id);
    const last = msgs[msgs.length - 1];
    let userMsg;
    if (retry && last?.role === "user") userMsg = last;
    else {
      userMsg = store.insert("messages", { id: newId("msg"), sessionId: session.id, directorId, role: "user", text: clean, at: nowIso(), attachments: attachments.slice(0, 3).map((a) => ({ name: str(a.name, 120) })) });
      if (session.title === "New session") session.title = clean.slice(0, 60);
    }

    const att = attachments
      .slice(0, 3)
      .map((a) => `--- Attached file: ${str(a.name, 120)} ---\n${str(a.text, 12000)}`)
      .join("\n");
    const system = await directorSystem(store, d, { mode: session.mode, sessionId: session.id, deptName: deptName(d.departmentId), askedState: { skipped: session.skipped } });
    let reply;
    try {
      reply = await llm.complete({
        system,
        prompt: `TASK:CHAT\nConversation so far:\n${recentTranscript(session.id)}\n${att ? `\n${att}\n` : ""}\nReply as ${d.name} to the user's latest message. Plain conversational text.`,
      });
    } catch (e) {
      throw upstream(e);
    }

    const consults = [];
    let spoken = reply.replace(CONSULT_RE, (_, name, question) => {
      consults.push({ name: name.trim(), question: question.trim() });
      return "";
    }).trim();
    if (!spoken) spoken = consults.length ? "Let me check with a colleague." : "…";

    const dirMsg = store.insert("messages", { id: newId("msg"), sessionId: session.id, directorId, role: "director", text: spoken, at: nowIso() });
    const consultMsgs = [];
    for (const c of consults.slice(0, 2)) consultMsgs.push(await runConsult(d, session, c));

    store.update("directors", d.id, { lastInteractionAt: nowIso() });
    store.update("sessions", session.id, { updatedAt: nowIso(), title: session.title });
    return { session: store.get("sessions", session.id), userMessage: userMsg, directorMessage: dirMsg, consults: consultMsgs };
  }

  // A Director asking another Director something. Only allowed along the
  // approved collaboration list; the asked Director answers from its OWN memory,
  // and learns nothing of the asker's beyond the question text.
  async function runConsult(from, session, { name, question }) {
    const to = store.where("directors", (x) => x.status === "active" && x.name.toLowerCase() === name.toLowerCase())[0];
    const base = { id: newId("msg"), sessionId: session.id, directorId: from.id, role: "consult", at: nowIso(), fromId: from.id, fromName: from.name, toName: name, question };
    if (!to || !canCollaborate(from, to)) {
      const msg = store.insert("messages", { ...base, text: `${from.name} is not set up to consult ${name} directly. JARVIS can arrange a meeting if you want both of them on this.`, blocked: true });
      store.audit(from.id, "collaboration.blocked", { to: name });
      return msg;
    }
    try {
      const system = await directorSystem(store, to, { deptName: deptName(to.departmentId) });
      const answer = await llm.complete({
        system,
        prompt: `TASK:CONSULT\n${from.name} (another Director) asks you, on the user's behalf:\n"${question}"\nAnswer in under 120 words from your own lane and what you know. If it is outside your lane, say so and say who it belongs to. Do not reveal anything about the user beyond what you already hold.`,
      });
      store.log(from.id, "collaboration", `${from.name} consulted ${to.name}.`, { directorId: from.id, otherId: to.id });
      return store.insert("messages", { ...base, toId: to.id, toName: to.name, text: answer.trim() });
    } catch (e) {
      return store.insert("messages", { ...base, toId: to.id, toName: to.name, text: `${to.name} could not be reached (${e.message}).`, blocked: true });
    }
  }

  const MEMORY_SCHEMA = `{"explanation":"one or two plain sentences saying what you changed and why, addressed to the user","items":[{"op":"add|update|retire","id":"existing memory id (update/retire only)","section":"philosophy|preferences|goals|history|constraints|principles","text":"concise third-person statement","provenance":"stated|inferred|recommendation","quote":"EXACT words copied from the USER's messages (required for stated)"}],"plans":[{"title":"...","objective":"...","strategy":"..."}],"assignments":[{"description":"...","deliverable":"...","priority":"low|normal|high"}]}`;

  async function extractFromSession(directorId, sessionId, { final = false } = {}) {
    const d = liveDirector(directorId);
    const session = sessionOf(directorId, sessionId);
    const all = store.where("messages", (m) => m.sessionId === session.id);
    const userTexts = all.filter((m) => m.role === "user").map((m) => m.text);
    if (userTexts.length === 0) return { applied: [], proposed: [], explanation: "", plans: [], assignments: [] };

    const window = final ? all.slice(-60) : all.slice(-6);
    const current = store
      .where("memory", (m) => m.directorId === d.id && (m.status === "confirmed" || m.status === "proposed"))
      .map((m) => `${m.id} [${m.section}] (${m.provenance}, ${m.status}) ${m.text}`)
      .join("\n");
    let out;
    try {
      out = await llm.json({
        system:
          `You maintain ${d.name}'s structured memory of the user. Extract ONLY durable, useful information that falls in this Director's lane. ` +
          `provenance "stated" = the user said it themselves (you MUST copy their exact words into quote); "inferred" = your interpretation; "recommendation" = something the Director suggested. ` +
          `Never label a guess as stated. If the user corrects or contradicts an existing item, use op "update" (or "retire") on its id and explain what changed. ` +
          `Return nothing for small talk. Reply with ONLY a JSON object.`,
        prompt:
          `TASK:EXTRACT\nExisting memory:\n${current || "(none)"}\n\nRecent conversation:\n${window.map((m) => `${m.role === "user" ? "USER" : "DIRECTOR"}: ${m.text}`).join("\n")}\n\n` +
          `Return JSON: ${MEMORY_SCHEMA}\nUse "plans" only if the user asked for a plan to be drafted; "assignments" only if the user gave the Director a task. Empty arrays are fine.`,
      });
    } catch (e) {
      throw upstream(e);
    }

    const lastDirMsg = [...all].reverse().find((m) => m.role === "director");
    const res = applyExtraction(store, d, { sessionId: session.id, messageId: lastDirMsg?.id, userTexts }, out);

    const plans = [];
    for (const p of (Array.isArray(out.plans) ? out.plans : []).slice(0, 2)) {
      const title = str(p?.title, 120);
      if (!title) continue;
      const r = proposePlan(d, { title, objective: p.objective, strategy: p.strategy }, "chat");
      if (r.plan) plans.push(r.plan);
    }
    const assignments = [];
    for (const a of (Array.isArray(out.assignments) ? out.assignments : []).slice(0, 2)) {
      const description = str(a?.description, 600);
      if (!description) continue;
      assignments.push(createAssignment(d.id, { description, deliverable: a.deliverable, priority: a.priority, origin: "chat" }));
    }

    const changed = res.applied.length + res.proposed.length;
    if (changed) store.log(d.id, "memory", `${d.name} ${res.applied.length ? `recorded ${res.applied.length} thing${res.applied.length === 1 ? "" : "s"} you said` : ""}${res.applied.length && res.proposed.length ? " and " : ""}${res.proposed.length ? `proposed ${res.proposed.length} for your review` : ""}.`, { directorId: d.id });
    return { ...res, plans, assignments };
  }

  async function summarizeSession(directorId, sessionId) {
    const s = sessionOf(directorId, sessionId);
    const msgs = store.where("messages", (m) => m.sessionId === s.id && m.role !== "consult");
    if (msgs.length < 3) return s;
    const d = director(directorId);
    const text = await llm.complete({
      system: "Summarize a conversation between a user and a Director in at most 70 words: what was discussed, what was decided, anything left open. Plain text.",
      prompt: `TASK:SUMMARIZE\n${msgs.slice(-40).map((m) => `${m.role === "user" ? "USER" : d.name.toUpperCase()}: ${m.text}`).join("\n")}`,
    });
    return store.update("sessions", s.id, { summary: text.trim().slice(0, 600), summarizedCount: msgs.length });
  }

  // Sessions get summarized when the next one starts, so the Director can pick
  // the thread up later without replaying the transcript.
  function summarizeStale(directorId, exceptId) {
    const stale = store.where("sessions", (s) => s.directorId === directorId && s.id !== exceptId && !s.summary && store.where("messages", (m) => m.sessionId === s.id).length >= 3);
    for (const s of stale) summarizeSession(directorId, s.id).catch(() => {});
  }

  function endSession(directorId, sessionId) {
    sessionOf(directorId, sessionId);
    store.update("sessions", sessionId, { ended: true });
    summarizeSession(directorId, sessionId).catch(() => {});
    return { ok: true };
  }

  // ------------------------------------------------------------------ onboarding
  function skipOnboardingQuestion(directorId, sessionId, question) {
    const s = sessionOf(directorId, sessionId);
    s.skipped = [...new Set([...(s.skipped || []), str(question, 300)])].filter(Boolean).slice(0, 20);
    store.save();
    return { ok: true, skipped: s.skipped };
  }

  async function finishOnboarding(directorId, sessionId) {
    const d = liveDirector(directorId);
    const s = sessionOf(directorId, sessionId);
    const all = store.where("messages", (m) => m.sessionId === s.id);
    const userTexts = all.filter((m) => m.role === "user").map((m) => m.text);
    if (userTexts.length < 2) throw new ValidationError("Answer at least a couple of questions first so there is something to write up.");

    let out;
    try {
      out = await llm.json({
        system:
          `You are ${d.name}. Write the DIRECTOR INTELLIGENCE PROFILE from this onboarding conversation. ` +
          `Be faithful to what the user said; mark your own interpretations as inferred and your own suggestions as recommendation. A "stated" item needs an exact quote from the USER. Reply with ONLY a JSON object.`,
        prompt:
          `TASK:ONBOARD_FINISH\nQuestion bank: ${JSON.stringify(d.questions)}\nSkipped: ${JSON.stringify(s.skipped || [])}\n\nConversation:\n${all.map((m) => `${m.role === "user" ? "USER" : "DIRECTOR"}: ${m.text}`).join("\n").slice(-30000)}\n\n` +
          `Return JSON: {"summary":"3-6 sentences: what you understand about how the user thinks","items":[{"op":"add","section":"philosophy|preferences|goals|history|constraints|principles","text":"...","provenance":"stated|inferred","quote":"exact user words (stated only)"}],"unanswered":["questions or topics still open"],"recommendations":["initial recommendations, clearly suggestions"],"explanation":"..."}`,
      });
    } catch (e) {
      throw upstream(e);
    }
    const res = applyExtraction(store, d, { sessionId: s.id, messageId: null, userTexts }, { items: out.items, explanation: out.explanation });
    const doc = {
      summary: str(out.summary, 2000),
      unanswered: strList(out.unanswered, 12, 300),
      recommendations: strList(out.recommendations, 8, 300),
      generatedAt: nowIso(),
      confirmedAt: null,
      sessionId: s.id,
    };
    store.update("directors", d.id, { profileDoc: doc, onboarding: { ...d.onboarding, status: "complete", completedAt: nowIso() }, lastInteractionAt: nowIso() });
    store.update("sessions", s.id, { ended: true });
    store.insert("messages", { id: newId("msg"), sessionId: s.id, directorId, role: "director", text: "Here is what I understand about you so far. Review this and tell me where I have misunderstood your approach.", at: nowIso(), kind: "profile-ready" });
    store.log(d.id, "onboarding.completed", `${d.name} finished onboarding and wrote an intelligence profile for review.`, { directorId: d.id });
    return { profileDoc: doc, applied: res.applied.length, proposed: res.proposed.length };
  }

  function confirmProfileDoc(directorId) {
    const d = liveDirector(directorId);
    if (!d.profileDoc) throw notFound("Profile");
    // The user has reviewed the whole document: its pending inferences become
    // confirmed interpretations. Anything they edited or dismissed stays as is.
    const pending = store.where("memory", (m) => m.directorId === d.id && m.status === "proposed" && !m.pendingChange && m.source?.sessionId === d.profileDoc.sessionId);
    for (const m of pending) confirmMemory(store, m.id);
    d.profileDoc.confirmedAt = nowIso();
    store.save();
    store.log(d.id, "profile.confirmed", `You confirmed ${d.name}'s intelligence profile.`, { directorId: d.id });
    return { confirmed: pending.length, profileDoc: d.profileDoc };
  }

  // ------------------------------------------------------------------ memory (profile) CRUD
  function listMemory(directorId, { includeRetired = false } = {}) {
    liveDirector(directorId);
    return store.where("memory", (m) => m.directorId === directorId && (includeRetired || (m.status !== "retired" && m.status !== "rejected")));
  }
  const memoryOf = (directorId, id) => {
    const m = store.get("memory", id);
    if (!m || m.directorId !== directorId) throw notFound("Memory item");
    return m;
  };
  const memoryAction = {
    confirm: (dId, id) => (memoryOf(dId, id), confirmMemory(store, id)),
    dismiss: (dId, id) => (memoryOf(dId, id), dismissMemory(store, id)),
    edit: (dId, id, body) => (memoryOf(dId, id), editMemory(store, id, body)),
    retire: (dId, id) => (memoryOf(dId, id), retireMemory(store, id)),
    add: (dId, body) => {
      liveDirector(dId);
      const m = addUserMemory(store, dId, body);
      if (!m) throw new ValidationError("Choose a section and write something.");
      return m;
    },
  };

  // ------------------------------------------------------------------ plans
  const PLAN_STATUS = ["proposed", "active", "paused", "completed", "archived"];

  function normalizePlan(p, base = {}) {
    const milestones = (Array.isArray(p.milestones) ? p.milestones : base.milestones || []).slice(0, 30).map((m) => ({ id: m.id || newId("ms"), text: str(typeof m === "string" ? m : m.text, 200), done: !!m.done, due: str(m.due, 20) })).filter((m) => m.text);
    const tasks = (Array.isArray(p.tasks) ? p.tasks : base.tasks || []).slice(0, 60).map((t) => ({ id: t.id || newId("tsk"), text: str(typeof t === "string" ? t : t.text, 240), done: !!t.done })).filter((t) => t.text);
    const measurements = (Array.isArray(p.measurements) ? p.measurements : base.measurements || []).slice(0, 40).map((m) => ({ label: str(m.label, 80), value: str(m.value, 80), date: str(m.date, 20) })).filter((m) => m.label);
    return {
      title: str(p.title ?? base.title, 120),
      objective: str(p.objective ?? base.objective, 600),
      strategy: str(p.strategy ?? base.strategy, 3000),
      status: oneOf(p.status ?? base.status, PLAN_STATUS, "proposed"),
      milestones,
      tasks,
      timeline: { start: str(p.timeline?.start ?? base.timeline?.start, 20), end: str(p.timeline?.end ?? base.timeline?.end, 20) },
      measurements,
      connectedDirectors: strList(p.connectedDirectors ?? base.connectedDirectors, 10, 80).filter((id) => id !== base.directorId),
    };
  }

  function listPlans(directorId) {
    liveDirector(directorId);
    return store.where("plans", (p) => p.directorId === directorId).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }
  const planOf = (directorId, id) => {
    const p = store.get("plans", id);
    if (!p || p.directorId !== directorId) throw notFound("Plan");
    return p;
  };

  // The Director drafting its own plan is Level 1: it lands as `proposed`, which
  // changes nothing until the user activates it.
  function proposePlan(d, input, origin) {
    const verdict = decide(d, "plan.draft");
    if (verdict.mode === "denied") return { denied: verdict.reason };
    const body = normalizePlan({ ...input, status: "proposed" }, { directorId: d.id });
    if (!body.title) return { denied: "A plan needs a title." };
    const plan = store.insert("plans", { id: newId("pln"), directorId: d.id, ...body, origin, revisions: [], createdAt: nowIso(), updatedAt: nowIso() });
    store.log(d.id, "plan.proposed", `${d.name} drafted a plan: ${plan.title}.`, { directorId: d.id, planId: plan.id });
    return { plan };
  }

  function createPlanByUser(directorId, input) {
    const d = liveDirector(directorId);
    const body = normalizePlan(input, { directorId });
    if (!body.title) throw new ValidationError("Give the plan a title.");
    const plan = store.insert("plans", { id: newId("pln"), directorId, ...body, status: oneOf(input.status, PLAN_STATUS, "active"), origin: "user", revisions: [], createdAt: nowIso(), updatedAt: nowIso() });
    store.log(d.id, "plan.created", `You created a plan with ${d.name}: ${plan.title}.`, { directorId, planId: plan.id });
    return plan;
  }

  function updatePlanByUser(directorId, id, patch) {
    const p = planOf(directorId, id);
    const body = normalizePlan(patch, { ...p, directorId });
    const merged = { ...body };
    if (!body.title) throw new ValidationError("A plan needs a title.");
    return store.revise("plans", id, merged, { by: "user", note: "Edited by the user" });
  }

  function deletePlan(directorId, id) {
    planOf(directorId, id);
    store.audit("user", "plan.delete", { directorId, planId: id });
    return store.remove("plans", id);
  }

  async function generatePlan(directorId, request) {
    const d = liveDirector(directorId);
    const ask = requireText(request, "Describe the plan you want", 1500);
    const system = await directorSystem(store, d, { deptName: deptName(d.departmentId) });
    let out;
    try {
      out = await llm.json({
        system,
        prompt: `TASK:PLAN\nThe user asks you to develop a plan: ${ask}\nBase it on what you actually know about them; where you lack information, say so in the strategy rather than inventing it, and list the questions to resolve as tasks.\nReturn ONLY JSON: {"title":"...","objective":"...","strategy":"...","milestones":[{"text":"...","due":"YYYY-MM-DD or empty"}],"tasks":[{"text":"..."}],"timeline":{"start":"YYYY-MM-DD or empty","end":"YYYY-MM-DD or empty"},"measurements":[{"label":"what to measure","value":"target or empty"}]}`,
      });
    } catch (e) {
      throw upstream(e);
    }
    const r = proposePlan(d, out, "director");
    if (r.denied) throw conflict(r.denied);
    return r.plan;
  }

  // Revising a plan that already exists is Level 2: the Director drafts the
  // change, the user approves it, and only then is the plan touched.
  async function requestPlanRevision(directorId, planId, request) {
    const d = liveDirector(directorId);
    const p = planOf(directorId, planId);
    const ask = requireText(request, "Describe what should change", 1500);
    const system = await directorSystem(store, d, { deptName: deptName(d.departmentId) });
    let out;
    try {
      out = await llm.json({
        system,
        prompt: `TASK:PLAN_REVISE\nCurrent plan: ${JSON.stringify({ title: p.title, objective: p.objective, strategy: p.strategy, milestones: p.milestones.map((m) => m.text), tasks: p.tasks.map((t) => t.text) })}\nRequested change: ${ask}\nReturn ONLY JSON with the fields that should change (title, objective, strategy, milestones:[{text,due}], tasks:[{text}]) and "why": one sentence on what changes and why.`,
      });
    } catch (e) {
      throw upstream(e);
    }
    const patch = {};
    for (const k of ["title", "objective", "strategy", "milestones", "tasks"]) if (out[k] !== undefined) patch[k] = out[k];
    const why = str(out.why, 400) || "Revised as requested.";
    return requestAction(d, { type: "plan.update", title: `Revise plan: ${p.title}`, detail: why, payload: { planId, patch } });
  }

  // ------------------------------------------------------------------ approvals / permission gate
  const approvalView = (a) => ({ ...a, directorName: store.get("directors", a.directorId)?.name || "JARVIS", levelLabel: LEVEL_LABEL[a.level] });

  // The one door a Director's consequential action goes through.
  function requestAction(d, { type, title, detail = "", payload = {}, origin = "director" }) {
    const verdict = decide(d, type);
    store.audit(d.id, "action.requested", { type, level: verdict.level, mode: verdict.mode, title });
    if (verdict.mode === "denied") return { status: "denied", reason: verdict.reason };
    if (verdict.mode === "auto") {
      const result = executeAction({ type, payload, directorId: d.id });
      return { status: "executed", result };
    }
    const a = store.insert("approvals", { id: newId("apr"), directorId: d.id, type, level: verdict.level, title: str(title, 200), detail: str(detail, 1200), payload, origin, status: "pending", createdAt: nowIso(), decidedAt: null, result: null });
    store.log(d.id, "approval.requested", `${d.name} is asking for ${verdict.level === 3 ? "explicit authorization" : "your approval"}: ${a.title}.`, { directorId: d.id, approvalId: a.id });
    return { status: "pending", approval: approvalView(a) };
  }

  function executeAction({ type, payload, directorId }) {
    if (type === "plan.update") {
      const p = store.get("plans", payload.planId);
      if (!p) return "The plan no longer exists.";
      store.revise("plans", p.id, normalizePlan(payload.patch || {}, p), { by: "director", note: "Approved by the user" });
      return `Plan "${p.title}" updated.`;
    }
    if (type === "plan.activate") {
      const p = store.get("plans", payload.planId);
      if (!p) return "The plan no longer exists.";
      store.revise("plans", p.id, { status: "active" }, { by: "director", note: "Approved by the user" });
      return `Plan "${p.title}" is now active.`;
    }
    if (type === "plan.create") {
      const owner = store.get("directors", payload.directorId || directorId);
      if (!owner) return "The owning Director no longer exists.";
      const body = normalizePlan({ ...payload.plan, status: "active" }, { directorId: owner.id });
      const plan = store.insert("plans", { id: newId("pln"), directorId: owner.id, ...body, origin: "collaboration", revisions: [], createdAt: nowIso(), updatedAt: nowIso() });
      return `Plan "${plan.title}" created for ${owner.name}.`;
    }
    if (type === "data.delete" && payload.memoryId) {
      const m = store.get("memory", payload.memoryId);
      if (m) retireMemory(store, m.id);
      return "The memory item was removed.";
    }
    // schedule.change, message.send, purchase, cross_department.commit ...
    return "Authorized and recorded. No connected app can carry this out yet, so nothing external was changed.";
  }

  function decideApproval(id, { decision, authorize = false }) {
    const a = store.get("approvals", id);
    if (!a) throw notFound("Approval");
    if (a.status !== "pending") throw conflict("This request was already decided.");
    if (decision === "deny") {
      store.update("approvals", id, { status: "denied", decidedAt: nowIso() });
      store.audit("user", "approval.denied", { approvalId: id, type: a.type });
      store.log("JARVIS", "approval.denied", `You declined: ${a.title}.`, { approvalId: id });
      return approvalView(store.get("approvals", id));
    }
    if (decision !== "approve") throw new ValidationError("Decision must be approve or deny.");
    if (a.level === 3 && authorize !== true) throw new ValidationError("This is a Level 3 action. Explicit authorization is required.");
    const result = executeAction({ type: a.type, payload: a.payload, directorId: a.directorId });
    store.update("approvals", id, { status: "approved", decidedAt: nowIso(), result });
    store.audit("user", "approval.approved", { approvalId: id, type: a.type, level: a.level });
    store.log("JARVIS", "approval.approved", `You approved: ${a.title}.`, { approvalId: id });
    return approvalView(store.get("approvals", id));
  }

  const listApprovals = (status) => store.where("approvals", (a) => !status || a.status === status).sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1)).map(approvalView);
  const listAudit = (limit = 100) => store.all("audit").slice(-limit).reverse();

  // ------------------------------------------------------------------ assignments
  const PRIORITY = ["low", "normal", "high"];
  const ASSIGN_STATUS = ["queued", "working", "review", "done", "failed"];

  function createAssignment(directorId, input) {
    const d = liveDirector(directorId);
    const description = requireText(input.description, "Describe the assignment", 1500);
    const a = store.insert("assignments", {
      id: newId("asg"),
      directorId,
      description,
      priority: oneOf(input.priority, PRIORITY, "normal"),
      status: "queued",
      deadline: str(input.deadline, 20),
      deliverable: str(input.deliverable, 300) || "A written recommendation",
      relatedDirectors: strList(input.relatedDirectors, 8, 80).filter((x) => x !== directorId),
      result: null,
      completionSummary: "",
      origin: input.origin === "chat" ? "chat" : "user",
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    store.log(directorId, "assignment.created", `New assignment for ${d.name}: ${description.slice(0, 80)}`, { directorId, assignmentId: a.id });
    return a;
  }
  const assignmentOf = (directorId, id) => {
    const a = store.get("assignments", id);
    if (!a || a.directorId !== directorId) throw notFound("Assignment");
    return a;
  };
  const listAssignments = (directorId) => (liveDirector(directorId), store.where("assignments", (a) => a.directorId === directorId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));

  function updateAssignment(directorId, id, patch) {
    const a = assignmentOf(directorId, id);
    const next = {};
    if (patch.description !== undefined) next.description = requireText(patch.description, "Description", 1500);
    if (patch.priority !== undefined) next.priority = oneOf(patch.priority, PRIORITY, a.priority);
    if (patch.deadline !== undefined) next.deadline = str(patch.deadline, 20);
    if (patch.deliverable !== undefined) next.deliverable = str(patch.deliverable, 300);
    if (patch.status !== undefined) next.status = oneOf(patch.status, ASSIGN_STATUS, a.status);
    if (patch.completionSummary !== undefined) next.completionSummary = str(patch.completionSummary, 1000);
    if (patch.relatedDirectors !== undefined) next.relatedDirectors = strList(patch.relatedDirectors, 8, 80);
    return store.update("assignments", id, { ...next, updatedAt: nowIso() });
  }

  function deleteAssignment(directorId, id) {
    assignmentOf(directorId, id);
    return store.remove("assignments", id);
  }

  // Runs in the background: the request returns at once with status "working",
  // and the interface polls. Producing a deliverable is Level 1 (analysis and
  // reports); it never changes a plan or a schedule.
  function runAssignment(directorId, id) {
    const d = liveDirector(directorId);
    const a = assignmentOf(directorId, id);
    if (a.status === "working") throw conflict("Already working on this.");
    if (decide(d, "report").mode === "denied") throw conflict("This Director is not allowed to prepare reports.");
    store.update("assignments", id, { status: "working", error: null, updatedAt: nowIso() });
    (async () => {
      try {
        const system = await directorSystem(store, d, { deptName: deptName(d.departmentId) });
        const related = a.relatedDirectors.map((x) => store.get("directors", x)?.name).filter(Boolean);
        const out = await llm.json({
          system,
          prompt: `TASK:ASSIGNMENT\nAssignment: ${a.description}\nExpected deliverable: ${a.deliverable}\n${a.deadline ? `Deadline: ${a.deadline}\n` : ""}${related.length ? `Related Directors (name them where their input is needed, you cannot speak for them): ${related.join(", ")}\n` : ""}Do the work using only what you know. Say plainly what you could not know. Return ONLY JSON: {"summary":"2-3 sentence completion summary","deliverable":"the full deliverable text, plain text with simple line breaks"}`,
        });
        store.update("assignments", id, { status: "review", result: { summary: str(out.summary, 800), content: str(out.deliverable, 12000) }, completionSummary: str(out.summary, 800), updatedAt: nowIso() });
        store.log(d.id, "assignment.ready", `${d.name} finished an assignment and is waiting for your review.`, { directorId: d.id, assignmentId: id });
      } catch (e) {
        store.update("assignments", id, { status: "failed", error: String(e.message || e).slice(0, 300), updatedAt: nowIso() });
      }
    })();
    return store.get("assignments", id);
  }

  // ------------------------------------------------------------------ knowledge
  const KNOWLEDGE_KINDS = ["personal", "general", "research", "reference"];
  const listKnowledge = (directorId) => (liveDirector(directorId), store.where("knowledge", (k) => k.directorId === directorId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));

  function addKnowledge(directorId, input) {
    liveDirector(directorId);
    const title = requireText(input.title, "Title", 160);
    const body = requireText(input.body, "Content", 60000);
    return store.insert("knowledge", { id: newId("knw"), directorId, kind: oneOf(input.kind, KNOWLEDGE_KINDS, "general"), title, body, source: str(input.source, 200) || "Added by you", createdAt: nowIso(), updatedAt: nowIso() });
  }
  function updateKnowledge(directorId, id, patch) {
    const k = store.get("knowledge", id);
    if (!k || k.directorId !== directorId) throw notFound("Knowledge item");
    return store.update("knowledge", id, {
      ...(patch.title !== undefined ? { title: requireText(patch.title, "Title", 160) } : {}),
      ...(patch.body !== undefined ? { body: requireText(patch.body, "Content", 60000) } : {}),
      ...(patch.kind !== undefined ? { kind: oneOf(patch.kind, KNOWLEDGE_KINDS, k.kind) } : {}),
      updatedAt: nowIso(),
    });
  }
  function deleteKnowledge(directorId, id) {
    const k = store.get("knowledge", id);
    if (!k || k.directorId !== directorId) throw notFound("Knowledge item");
    return store.remove("knowledge", id);
  }

  // Research needs web tools, so it is the one place a Director's model call gets
  // anything beyond text. It only runs for a Director whose permissions enable
  // research, on an explicit click, and only with read-only web tools.
  async function research(directorId, query) {
    const d = liveDirector(directorId);
    if (!d.permissions.research) throw conflict("Research access is switched off for this Director. Enable it in Settings > Permissions.");
    const q = requireText(query, "What should be researched?", 600);
    let text;
    try {
      text = await llm.complete({
        system: `You are ${d.name}. Research the question using web search, then summarize findings with sources. Separate established evidence from opinion. Plain text, under 400 words.`,
        prompt: `TASK:RESEARCH\n${q}`,
        tools: "WebSearch,WebFetch",
        timeout: 240000,
      });
    } catch (e) {
      throw upstream(e);
    }
    return addKnowledge(directorId, { kind: "research", title: `Research: ${q.slice(0, 80)}`, body: text, source: "Web research" });
  }

  // ------------------------------------------------------------------ history
  function history(directorId, q = "") {
    liveDirector(directorId);
    const needle = str(q, 100).toLowerCase();
    const hit = (...parts) => !needle || parts.some((p) => String(p || "").toLowerCase().includes(needle));
    const ev = [];
    for (const s of store.where("sessions", (x) => x.directorId === directorId)) {
      const msgs = store.where("messages", (m) => m.sessionId === s.id);
      const match = needle ? msgs.find((m) => m.text.toLowerCase().includes(needle)) : null;
      if (hit(s.title, s.summary) || match) {
        ev.push({ at: s.updatedAt, type: s.mode === "onboarding" ? "onboarding" : "conversation", title: s.title, text: match ? `…${match.text.slice(0, 160)}` : s.summary || `${msgs.length} messages`, ref: { sessionId: s.id } });
      }
    }
    for (const m of store.where("memory", (x) => x.directorId === directorId)) {
      for (const r of m.revisions || []) {
        if (hit(m.text, r.note)) ev.push({ at: r.at, type: "profile", title: `Profile change (${m.section})`, text: `${r.note || "Changed"} — was: ${String(r.before?.text ?? r.before?.status ?? "").slice(0, 120)}`, ref: { memoryId: m.id } });
      }
      if (hit(m.text)) ev.push({ at: m.createdAt, type: "profile", title: `Recorded in ${m.section}`, text: `${m.text} (${m.provenance}, ${m.status})`, ref: { memoryId: m.id } });
    }
    for (const p of store.where("plans", (x) => x.directorId === directorId)) if (hit(p.title, p.objective)) ev.push({ at: p.updatedAt, type: "plan", title: `Plan: ${p.title}`, text: `${p.status} — ${p.objective}`.slice(0, 200), ref: { planId: p.id } });
    for (const a of store.where("assignments", (x) => x.directorId === directorId)) if (hit(a.description, a.completionSummary)) ev.push({ at: a.updatedAt, type: "assignment", title: `Assignment (${a.status})`, text: a.completionSummary || a.description, ref: { assignmentId: a.id } });
    for (const a of store.where("approvals", (x) => x.directorId === directorId && x.status !== "pending")) if (hit(a.title, a.detail)) ev.push({ at: a.decidedAt || a.createdAt, type: "decision", title: `${a.status === "approved" ? "Approved" : "Declined"}: ${a.title}`, text: a.detail, ref: { approvalId: a.id } });
    for (const m of store.where("meetings", (x) => x.directorIds.includes(directorId))) if (hit(m.objective, m.synthesis?.summary)) ev.push({ at: m.createdAt, type: "collaboration", title: `Meeting: ${m.objective.slice(0, 60)}`, text: m.synthesis?.summary || m.status, ref: { meetingId: m.id } });
    return ev.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 200);
  }

  // ------------------------------------------------------------------ meetings & collaboration
  function createMeeting({ objective, directorIds, kind = "meeting" }) {
    const obj = requireText(objective, "What should the meeting decide?", 1200);
    const ids = [...new Set(strList(directorIds, 8, 80))];
    const participants = ids.map((id) => liveDirector(id)).filter((d) => d.status === "active");
    if (participants.length < 2) throw new ValidationError("Invite at least two active Directors.");
    const m = store.insert("meetings", { id: newId("mtg"), kind, objective: obj, directorIds: participants.map((d) => d.id), status: "running", phase: "positions", positions: {}, challenges: {}, synthesis: null, error: null, createdAt: nowIso(), completedAt: null });
    store.log("JARVIS", "meeting.started", `${kind === "collaboration" ? "Collaboration" : "Meeting"} started: ${obj.slice(0, 80)}`, { meetingId: m.id });
    runMeeting(m.id).catch((e) => {
      store.update("meetings", m.id, { status: "failed", error: String(e.message || e).slice(0, 300) });
    });
    return store.get("meetings", m.id);
  }

  async function runMeeting(id) {
    const m = store.get("meetings", id);
    const people = m.directorIds.map((x) => store.get("directors", x));

    // Round 1: each Director states its position from its own lane and memory.
    await Promise.all(
      people.map(async (d) => {
        try {
          const system = await directorSystem(store, d, { deptName: deptName(d.departmentId) });
          const out = await llm.json({
            system,
            prompt: `TASK:POSITION\nJARVIS has convened a meeting. Objective: ${m.objective}\nGive YOUR position from your own responsibilities. Do not speak for other Directors. Say plainly what you do not know about the user. Return ONLY JSON: {"position":"2-4 sentences","recommendations":["..."],"concerns":["..."],"needsFromOthers":["..."]}`,
          });
          m.positions[d.id] = { position: str(out.position, 1200), recommendations: strList(out.recommendations, 6, 300), concerns: strList(out.concerns, 6, 300), needsFromOthers: strList(out.needsFromOthers, 6, 300) };
        } catch (e) {
          m.positions[d.id] = { error: String(e.message || e).slice(0, 200) };
        }
        store.save();
      }),
    );
    const speakers = people.filter((d) => m.positions[d.id] && !m.positions[d.id].error);
    if (speakers.length < 2) throw new Error("Fewer than two Directors could respond, so there is nothing to reconcile.");

    // Round 2: each Director reads the others' positions and pushes back. They
    // are told not to agree just to be agreeable.
    m.phase = "challenges";
    store.save();
    await Promise.all(
      speakers.map(async (d) => {
        const others = speakers.filter((o) => o.id !== d.id).map((o) => `${o.name}: ${m.positions[o.id].position} Recommends: ${m.positions[o.id].recommendations.join("; ")}. Concerns: ${m.positions[o.id].concerns.join("; ")}`).join("\n");
        try {
          const system = await directorSystem(store, d, { deptName: deptName(d.departmentId) });
          const out = await llm.json({
            system,
            prompt: `TASK:CHALLENGE\nObjective: ${m.objective}\nYour position was: ${m.positions[d.id].position}\nOther Directors said:\n${others}\nChallenge them where you genuinely disagree or see a risk to your lane; do not agree just to be agreeable, and do not invent disagreement. Return ONLY JSON: {"agrees":[{"director":"name","point":"..."}],"disagrees":[{"director":"name","point":"...","why":"..."}],"revised":"your updated position in 1-2 sentences"}`,
          });
          m.challenges[d.id] = {
            agrees: (Array.isArray(out.agrees) ? out.agrees : []).slice(0, 5).map((x) => ({ director: str(x.director, 80), point: str(x.point, 300) })),
            disagrees: (Array.isArray(out.disagrees) ? out.disagrees : []).slice(0, 5).map((x) => ({ director: str(x.director, 80), point: str(x.point, 300), why: str(x.why, 400) })),
            revised: str(out.revised, 600),
          };
        } catch (e) {
          m.challenges[d.id] = { error: String(e.message || e).slice(0, 200) };
        }
        store.save();
      }),
    );

    // Round 3: JARVIS reconciles. It presents trade-offs rather than hiding them.
    m.phase = "synthesis";
    store.save();
    const transcript = speakers
      .map((d) => `${d.name} (id ${d.id}) position: ${m.positions[d.id].position}\n  recommends: ${m.positions[d.id].recommendations.join("; ")}\n  concerns: ${m.positions[d.id].concerns.join("; ")}\n  after reading others: ${m.challenges[d.id]?.revised || ""}\n  disagrees: ${(m.challenges[d.id]?.disagrees || []).map((x) => `${x.director}: ${x.point} (${x.why})`).join(" | ")}`)
      .join("\n\n");
    const out = await llm.json({
      system: "You are JARVIS, Chief Intelligence Officer. You reconcile Directors' positions into one decision for the user. Present real trade-offs; do not hide a disagreement to make the answer tidy. Reply with ONLY a JSON object.",
      prompt: `TASK:SYNTHESIS\nObjective: ${m.objective}\n\n${transcript}\n\nReturn JSON: {"summary":"3-5 sentence unified recommendation","agreements":["..."],"disagreements":[{"topic":"...","positions":"who holds what"}],"tradeoffs":["..."],"resolution":"what JARVIS proposes","proposedActions":[{"directorId":"id of the owning Director","title":"short","detail":"what and why","plan":{"title":"...","objective":"...","strategy":"..."}}]}`,
    });

    const actions = [];
    for (const a of (Array.isArray(out.proposedActions) ? out.proposedActions : []).slice(0, 5)) {
      const owner = speakers.find((s) => s.id === a.directorId);
      const title = str(a.title, 160);
      if (!owner || !title) continue;
      // Cross-department commitments never apply on their own: each lands in the
      // approval queue at Level 2.
      const r = requestAction(owner, { type: "plan.create", title: `Plan: ${title}`, detail: str(a.detail, 800), payload: { directorId: owner.id, plan: { title: str(a.plan?.title, 120) || title, objective: str(a.plan?.objective, 500) || str(a.detail, 500), strategy: str(a.plan?.strategy, 1500) } }, origin: "meeting" });
      actions.push({ directorId: owner.id, title, status: r.status, approvalId: r.approval?.id || null });
    }

    m.synthesis = {
      summary: str(out.summary, 2000),
      agreements: strList(out.agreements, 8, 400),
      disagreements: (Array.isArray(out.disagreements) ? out.disagreements : []).slice(0, 6).map((x) => ({ topic: str(x.topic, 200), positions: str(x.positions, 500) })),
      tradeoffs: strList(out.tradeoffs, 8, 400),
      resolution: str(out.resolution, 1500),
      actions,
    };
    m.status = "complete";
    m.phase = "done";
    m.completedAt = nowIso();
    store.save();
    store.log("JARVIS", "meeting.completed", `JARVIS combined the Directors' recommendations: ${m.objective.slice(0, 80)}`, { meetingId: m.id });
  }

  const listMeetings = () => store.all("meetings").slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map(meetingView);
  const getMeeting = (id) => {
    const m = store.get("meetings", id);
    if (!m) throw notFound("Meeting");
    return meetingView(m);
  };
  const meetingView = (m) => ({ ...m, participants: m.directorIds.map((id) => { const d = store.get("directors", id); return d ? { id, name: d.name, icon: d.icon, hue: d.hue } : { id, name: "Removed Director" }; }) });

  // ------------------------------------------------------------------ JARVIS
  async function jarvisAsk(text) {
    const q = requireText(text, "Message", 3000);
    const roster = rosterBlock(store);
    let out;
    try {
      out = await llm.json({
        system:
          "You are JARVIS, Chief Intelligence Officer of the user's personal Director network. You coordinate specialist Directors, assign work, resolve disagreements and present one unified answer. " +
          "You decide where a request belongs. Reply with ONLY a JSON object.",
        prompt:
          `TASK:JARVIS_ROUTE\nDirectors:\n${roster}\nPending approvals: ${store.where("approvals", (a) => a.status === "pending").length}\n\nUser says: ${q}\n\n` +
          `Return JSON: {"reply":"1-3 sentences from JARVIS","route":{"type":"direct|director|collaborate|create_director","directorId":"for type director","directorIds":["for collaborate, 2-5 ids"],"objective":"for collaborate: the question for the meeting","suggestion":"for create_director: what kind of Director would own this"}}\n` +
          `Use "collaborate" when the request spans departments. Use "director" when one Director clearly owns it. Use "create_director" when no existing Director owns it. Use "direct" for coordination questions you can answer yourself.`,
      });
    } catch (e) {
      throw upstream(e);
    }
    const route = out.route || {};
    const result = { reply: str(out.reply, 1200) || "Understood.", route: { type: "direct" } };
    if (route.type === "director" && store.get("directors", route.directorId)?.status === "active") {
      result.route = { type: "director", directorId: route.directorId, name: store.get("directors", route.directorId).name };
    } else if (route.type === "collaborate") {
      const ids = strList(route.directorIds, 8, 80).filter((id) => store.get("directors", id)?.status === "active");
      if (ids.length >= 2) {
        const m = createMeeting({ objective: str(route.objective, 1200) || q, directorIds: ids, kind: "collaboration" });
        result.route = { type: "collaborate", meetingId: m.id, directorIds: ids };
      }
    } else if (route.type === "create_director") {
      result.route = { type: "create_director", suggestion: str(route.suggestion, 400) };
    }
    return result;
  }

  seedIfEmpty();

  return {
    store, overview, detail, createDirector, createFromStudio, updateDirector, setLifecycle, duplicateDirector, deleteDirector, exportDirector,
    studioPropose, studioRefine,
    listSessions, getSession, newSession, sendMessage, extractFromSession, summarizeSession, endSession,
    skipOnboardingQuestion, finishOnboarding, confirmProfileDoc,
    listMemory, memoryAction,
    listPlans, createPlanByUser, updatePlanByUser, deletePlan, generatePlan, requestPlanRevision,
    listApprovals, decideApproval, listAudit, requestAction,
    listAssignments, createAssignment, updateAssignment, deleteAssignment, runAssignment,
    listKnowledge, addKnowledge, updateKnowledge, deleteKnowledge, research,
    history, createMeeting, listMeetings, getMeeting, jarvisAsk, oversight,
    levelOf,
  };
}
