// The Permission Engine. Every consequential thing a Director wants to do passes
// through decide(); nothing in the system lets a Director write to plans,
// schedules or other departments directly. JARVIS (and the user) own the gate.
//
//   Level 1  automatic    analyze, recommend, prepare reports, organize own drafts
//   Level 2  approval     change an existing plan, modify a schedule,
//                         commit something that touches another department
//   Level 3  explicit     delete information, send communications, purchases,
//                         anything else consequential
//
// An action type the engine does not recognise is treated as Level 3. Unknown
// means unreviewed, and unreviewed means the person decides.

export const ACTION_LEVELS = {
  analyze: 1,
  recommend: 1,
  report: 1,
  "plan.draft": 1, // a new plan in `proposed` status, owned by the Director
  "assignment.complete": 1,
  "plan.update": 2, // change to an existing (active/paused) plan
  "plan.activate": 2,
  "plan.create": 2, // a plan created from a cross-Director decision
  "schedule.change": 2,
  "cross_department.commit": 2,
  "data.delete": 3,
  "message.send": 3,
  purchase: 3,
};

export const LEVEL_LABEL = { 1: "Automatic", 2: "Approval required", 3: "Explicit authorization" };

export function levelOf(type) {
  return ACTION_LEVELS[type] || 3;
}

// -> { level, mode: "auto" | "approval" | "explicit" | "denied", reason }
export function decide(director, type) {
  const level = levelOf(type);
  const setting = director?.permissions?.levels?.[`l${level}`];
  if (!director || director.status !== "active") {
    return { level, mode: "denied", reason: "This Director is not active." };
  }
  if (setting === "deny") {
    return { level, mode: "denied", reason: `Level ${level} actions are switched off for this Director.` };
  }
  if (level === 1) return { level, mode: "auto", reason: "" };
  if (level === 2) return { level, mode: "approval", reason: "Needs your approval." };
  return { level, mode: "explicit", reason: "Needs your explicit authorization." };
}

// May `from` consult `to` directly? JARVIS may always coordinate; a Director may
// only open a line to a Director on its approved collaboration list, and the
// target must be active.
export function canCollaborate(from, to) {
  if (!from || !to || from.id === to.id) return false;
  if (to.status !== "active") return false;
  return (from.collaboration?.allowed || []).includes(to.id);
}

// Which connected apps may this Director read? Intersection of what was granted
// and what is actually attached. See connectors.js.
export function readableApps(director, connectors) {
  const granted = new Set(director?.permissions?.dataAccess || []);
  return connectors.filter((c) => granted.has(c.id) && c.connected);
}
