import { APPS, ICONS, SECTIONS } from "./templates.js";

// Input validation for everything the API accepts. Directors are configured by
// non-technical users through the Studio, but the same endpoints take whatever
// is posted to them, so shape and size are enforced here, once.

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

export const str = (v, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const strList = (v, maxItems = 30, maxLen = 200) =>
  Array.isArray(v) ? [...new Set(v.map((x) => str(x, maxLen)).filter(Boolean))].slice(0, maxItems) : [];

const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);

export const MEMORY_CATEGORIES = [...SECTIONS];

const APP_IDS = APPS.map((a) => a.id);

// Level 1/2/3 behavior. Level 1 may be switched off; level 2 can only require
// approval or be denied; level 3 can only require explicit authorization or be
// denied. There is deliberately no value that turns a gate into "automatic":
// Directors cannot bypass JARVIS permissions.
export const DEFAULT_LEVELS = { l1: "auto", l2: "approval", l3: "explicit" };

export function normalizeLevels(v = {}) {
  return {
    l1: oneOf(v.l1, ["auto", "deny"], DEFAULT_LEVELS.l1),
    l2: oneOf(v.l2, ["approval", "deny"], DEFAULT_LEVELS.l2),
    l3: oneOf(v.l3, ["explicit", "deny"], DEFAULT_LEVELS.l3),
  };
}

// Takes a loose config object (from the Studio, a template, an import) and
// returns a clean director record body, or throws a ValidationError that names
// the problem in plain language.
export function normalizeDirectorInput(input, { departments, directors, selfId = null }) {
  if (!input || typeof input !== "object") throw new ValidationError("A Director configuration is required.");

  const name = str(input.name, 80);
  if (!name) throw new ValidationError("Give the Director a name.");
  const clash = directors.find((d) => d.id !== selfId && d.status !== "deleted" && d.name.toLowerCase() === name.toLowerCase());
  if (clash) throw new ValidationError(`A Director named "${clash.name}" already exists.`);

  const departmentId = str(input.departmentId, 80);
  if (!departments.some((d) => d.id === departmentId)) throw new ValidationError("Choose a department for this Director.");

  const responsibilities = strList(input.responsibilities);
  if (responsibilities.length === 0) throw new ValidationError("Add at least one responsibility so this Director has a clear lane.");

  const p = input.personality || {};
  const m = input.memory || {};
  const cats = {};
  for (const c of MEMORY_CATEGORIES) cats[c] = m.categories ? m.categories[c] !== false : true;

  const perm = input.permissions || {};
  const collabAllowed = strList(input.collaboration?.allowed, 40, 80).filter((id) => id !== selfId);

  return {
    name,
    departmentId,
    icon: oneOf(input.icon, ICONS, "spark"),
    hue: Number.isFinite(+input.hue) ? Math.max(0, Math.min(360, Math.round(+input.hue))) : 190,
    description: str(input.description, 300),
    objective: str(input.objective, 300),
    responsibilities,
    exclusions: strList(input.exclusions),
    expertise: { strong: strList(input.expertise?.strong), cautious: strList(input.expertise?.cautious) },
    personality: {
      communication: strList(p.communication, 10, 40),
      traits: strList(p.traits, 10, 40),
      approach: strList(p.approach, 10, 120),
      custom: str(p.custom, 1000),
      // The behavioral instructions JARVIS derives from the fields above (or the
      // user writes directly). This is what the Director is actually told.
      instructions: str(p.instructions, 3000),
    },
    memory: { categories: cats, pastConversations: m.pastConversations !== false },
    permissions: {
      dataAccess: strList(perm.dataAccess, 20, 40).filter((id) => APP_IDS.includes(id)),
      levels: normalizeLevels(perm.levels),
      research: perm.research === true,
    },
    collaboration: { allowed: collabAllowed, rules: str(input.collaboration?.rules, 600) },
    questions: strList(input.questions, 20, 300),
    templateId: str(input.templateId, 40) || null,
  };
}

export function requireText(v, label, max = 4000) {
  const t = str(v, max);
  if (!t) throw new ValidationError(`${label} is required.`);
  return t;
}

export { oneOf };
