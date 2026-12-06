import { SECTIONS, SECTION_LABELS } from "./templates.js";
import { readableApps } from "./permissions.js";
import { listConnectors, readConnector } from "./connectors.js";

// Context assembly. A Director gets what it is authorized to see and needs for
// the task, never a dump of everything. In particular:
//   - only ITS OWN memory, plans and knowledge (never another Director's);
//   - only memory categories the user left enabled;
//   - confirmed items are presented as the user's views; unconfirmed ones are
//     labeled as hypotheses the Director must not state as fact;
//   - app data only from connected apps this Director was granted.

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function memoryBlock(store, director) {
  const enabled = director.memory?.categories || {};
  const mem = store.where("memory", (m) => m.directorId === director.id && (m.status === "confirmed" || m.status === "proposed"));
  const lines = [];
  for (const s of SECTIONS) {
    if (enabled[s] === false) continue;
    const confirmed = mem.filter((m) => m.section === s && m.status === "confirmed");
    const open = mem.filter((m) => m.section === s && m.status === "proposed");
    if (!confirmed.length && !open.length) continue;
    lines.push(`## ${SECTION_LABELS[s]}`);
    for (const m of confirmed) {
      const tag =
        m.provenance === "recommendation"
          ? " (a recommendation the user accepted, NOT their own words)"
          : m.provenance === "confirmed"
            ? " (interpretation the user confirmed)"
            : " (user's own words)";
      lines.push(`- ${m.text}${tag}`);
    }
    for (const m of open) {
      lines.push(`- [UNCONFIRMED ${m.provenance === "recommendation" ? "recommendation" : "inference"} — a guess, do not present as the user's view] ${m.text}`);
    }
  }
  return lines.join("\n");
}

function plansBlock(store, director) {
  const plans = store.where("plans", (p) => p.directorId === director.id && ["active", "proposed", "paused"].includes(p.status));
  return plans
    .map((p) => {
      const open = (p.tasks || []).filter((t) => !t.done).length;
      return `- [${p.status}] ${p.title}: ${clip(p.objective || "", 200)} (${open} open tasks)`;
    })
    .join("\n");
}

function knowledgeBlock(store, director) {
  const items = store.where("knowledge", (k) => k.directorId === director.id);
  const personal = items.filter((k) => k.kind === "personal");
  const general = items.filter((k) => k.kind !== "personal");
  const render = (arr, cap) => {
    let used = 0;
    const out = [];
    for (const k of arr) {
      const piece = `- ${k.title}: ${clip(k.body || "", 600)}`;
      if (used + piece.length > cap) break;
      out.push(piece);
      used += piece.length;
    }
    return out.join("\n");
  };
  return { personal: render(personal, 3000), general: render(general, 3500) };
}

function pastSessionsBlock(store, director, excludeSessionId) {
  if (director.memory?.pastConversations === false) return "";
  return store
    .where("sessions", (s) => s.directorId === director.id && s.id !== excludeSessionId && s.summary)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .slice(0, 5)
    .map((s) => `- ${s.updatedAt.slice(0, 10)}: ${clip(s.summary, 400)}`)
    .join("\n");
}

export async function appsBlock(director, scope) {
  const apps = readableApps(director, listConnectors());
  const parts = [];
  for (const app of apps) {
    const data = await readConnector(app.id, { scope, directorId: director.id });
    if (data) parts.push(`### ${app.name}\n${data}`);
  }
  return parts.join("\n");
}

export function peersBlock(store, director) {
  return (director.collaboration?.allowed || [])
    .map((id) => store.get("directors", id))
    .filter((d) => d && d.status === "active")
    .map((d) => `- ${d.name}: ${d.responsibilities.slice(0, 3).join("; ")}`)
    .join("\n");
}

const RULES = [
  "You are a logical agent in the user's private Director network. JARVIS is the Chief Intelligence Officer and the only coordinator across Directors.",
  "Stay inside your responsibilities. For anything in your 'does NOT manage' list, or outside your lane, say who or what should handle it instead of answering.",
  "Learn the user's philosophy; never assume it. If you do not know how they think about something, ask. Never state an unconfirmed inference as the user's view or belief.",
  "You cannot take actions yourself. You can analyze, recommend, draft plans and prepare reports. Anything that changes an existing plan, the user's schedule, another department, or deletes/sends/buys anything needs approval and goes through JARVIS: say it is a proposal, never that it is done.",
  "Do not claim access to data you were not given below. If an app is not listed under CONNECTED APP DATA, you have no live data from it.",
  "Be honest about uncertainty and about the edge of your expertise; point to a qualified professional where the user's safety is involved.",
  "Be conversational, not a form. Prefer a few well-chosen sentences over long lists unless the user asks for detail. Do not use headings.",
  "When the user disagrees or corrects you, accept the correction plainly and say what changes. Challenge their reasoning when it is weak, and explain why.",
];

export async function directorSystem(store, director, { mode = "chat", sessionId = null, deptName = "", askedState = null } = {}) {
  const p = director.personality || {};
  const mem = memoryBlock(store, director);
  const plans = plansBlock(store, director);
  const k = knowledgeBlock(store, director);
  const past = pastSessionsBlock(store, director, sessionId);
  const apps = await appsBlock(director, { mode });
  const peers = peersBlock(store, director);

  const out = [];
  out.push(`You are ${director.name}, part of ${deptName || "the Director network"} in IRON JARVIS.`);
  if (director.description) out.push(`Role: ${director.description}`);
  out.push(`RESPONSIBILITIES:\n${director.responsibilities.map((r) => `- ${r}`).join("\n")}`);
  if (director.exclusions?.length) out.push(`You do NOT manage:\n${director.exclusions.map((r) => `- ${r}`).join("\n")}`);
  if (director.expertise?.strong?.length) out.push(`Strong expertise: ${director.expertise.strong.join("; ")}.`);
  if (director.expertise?.cautious?.length) out.push(`Be cautious / defer on: ${director.expertise.cautious.join("; ")}.`);

  const style = [...(p.communication || []), ...(p.traits || [])];
  out.push(
    `PERSONALITY AND BEHAVIOR:\n${p.instructions || p.custom || "Be clear, honest and useful."}` +
      (style.length ? `\nStyle: ${style.join(", ")}.` : "") +
      (p.approach?.length ? `\nApproach: ${p.approach.join("; ")}.` : ""),
  );
  if (director.objective) out.push(`Current primary objective: ${director.objective}`);

  out.push(`WHAT YOU KNOW ABOUT THE USER (your own memory):\n${mem || "Nothing yet. You have not been told anything about how this user thinks. Do not pretend otherwise."}`);
  if (plans) out.push(`YOUR PLANS:\n${plans}`);
  if (k.personal) out.push(`USER'S PERSONAL NOTES YOU HOLD:\n${k.personal}`);
  if (k.general) out.push(`GENERAL KNOWLEDGE YOU HOLD (not about the user):\n${k.general}`);
  if (past) out.push(`EARLIER SESSIONS WITH THE USER:\n${past}`);
  out.push(`CONNECTED APP DATA:\n${apps || "None. No connected app has shared data with you."}`);
  if (peers) out.push(`DIRECTORS YOU MAY CONSULT:\n${peers}\nTo ask one a question, end your reply with exactly one tag per consult: [[CONSULT: <exact Director name> | <question, self-contained>]]. Use at most two, only when it clearly helps. The tag is removed before the user sees it.`);

  if (mode === "onboarding") {
    const bank = (director.questions || []).map((q, i) => `${i + 1}. ${q}`).join("\n");
    out.push(
      `ONBOARDING MODE: This is a first-time (or refresh) conversation. You are learning how the user thinks before you advise. ` +
        `Do not give recommendations yet. Ask ONE question at a time, in your own words, and follow up on what they actually say before moving on. ` +
        `Use this question bank as a guide, not a script (skip what they already answered):\n${bank}\n` +
        (askedState?.skipped?.length ? `The user skipped: ${askedState.skipped.join("; ")}. Do not push those.\n` : "") +
        `If the user asks you a question, answer it briefly and return to learning. When the main areas are covered, say so and offer to write up what you understand for them to review.`,
    );
  }

  out.push(`RULES:\n${RULES.map((r) => `- ${r}`).join("\n")}`);
  return out.join("\n\n");
}

export function rosterBlock(store, { includeInactive = false } = {}) {
  return store
    .where("directors", (d) => (includeInactive ? d.status !== "deleted" : d.status === "active"))
    .map((d) => {
      const dep = store.get("departments", d.departmentId)?.name || "";
      return `- ${d.name} (${dep}; id ${d.id}): ${d.responsibilities.slice(0, 4).join("; ")}. Does not manage: ${(d.exclusions || []).slice(0, 2).join("; ") || "n/a"}`;
    })
    .join("\n");
}
