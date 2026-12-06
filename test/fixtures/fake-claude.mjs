#!/usr/bin/env node
// A stand-in for the `claude` CLI, for tests and offline demos. It reads the
// same arguments the real one gets, finds the "TASK:<name>" marker every
// Director prompt starts with, and prints a canned reply in the CLI's JSON
// envelope. Set FAKE_CLAUDE_FAIL=<TASK> to make that task exit non-zero.
const args = process.argv.slice(2);
const dash = args.indexOf("--");
const prompt = dash >= 0 ? args.slice(dash + 1).join(" ") : "";
const sysIdx = args.indexOf("--system-prompt");
const system = sysIdx >= 0 ? args[sysIdx + 1] : "";
const task = (prompt.match(/TASK:([A-Z_]+)/) || [])[1] || "CHAT";

if (process.env.FAKE_CLAUDE_FAIL === task) {
  console.error("simulated failure");
  process.exit(1);
}

const userLines = [...prompt.matchAll(/^(?:USER): (.*)$/gm)].map((m) => m[1]);
const lastUser = userLines[userLines.length - 1] || "";
const nameOf = (s) => (s.match(/You are ([^,.\n]+?)(?:,| part)/) || [])[1] || "Director";
const dirIds = [...prompt.matchAll(/\(id (dir_[a-f0-9]+)\)/g)].map((m) => m[1]);

const json = (o) => JSON.stringify(o);
const replies = {
  CHAT: () => {
    if (/ask the basketball/i.test(lastUser)) return `Good question. Let me check. [[CONSULT: Basketball Development Director | What should we prioritize this month?]]`;
    return `(${nameOf(system)}) I hear you. Tell me more about "${lastUser.slice(0, 60)}".`;
  },
  CONSULT: () => "From my lane: prioritize shot preparation before volume.",
  SUMMARIZE: () => "Discussed priorities and agreed to revisit next week.",
  EXTRACT: () => {
    const m = lastUser.match(/I (?:care more about|prefer|want) ([^.]+)/i);
    if (/don't want to prioritize muscle size/i.test(lastUser)) {
      const id = (prompt.match(/(mem_[a-f0-9]+) \[/) || [])[1];
      return json({ explanation: "You corrected me: muscle size is not a priority.", items: id ? [{ op: "update", id, section: "goals", text: "Does not prioritize muscle size; prioritizes explosiveness.", provenance: "stated", quote: "I don't want to prioritize muscle size" }] : [] });
    }
    if (m) return json({ explanation: "Recorded what you said.", items: [{ op: "add", section: "preferences", text: `Prefers ${m[1]}`, provenance: "stated", quote: m[0] }, { op: "add", section: "philosophy", text: "Probably values efficiency over volume.", provenance: "inferred", quote: "" }], plans: [], assignments: [] });
    if (/draft a plan/i.test(lastUser)) return json({ explanation: "", items: [], plans: [{ title: "Six-week explosiveness block", objective: "Improve vertical", strategy: "Plyometrics 2x/week" }], assignments: [] });
    return json({ explanation: "", items: [], plans: [], assignments: [] });
  },
  ONBOARD_FINISH: () => json({ summary: "You value explosiveness over size and train three days a week.", items: [{ op: "add", section: "goals", text: "Become more explosive", provenance: "stated", quote: "I want to become more explosive" }, { op: "add", section: "constraints", text: "Likely limited to weekday evenings", provenance: "inferred", quote: "" }], unanswered: ["Injury history"], recommendations: ["Start with a two-week assessment"], explanation: "" }),
  PLAN: () => json({ title: "Explosiveness plan", objective: "Increase vertical jump", strategy: "Plyometrics and heavy lower-body strength", milestones: [{ text: "Baseline test", due: "" }], tasks: [{ text: "Record current vertical" }], timeline: { start: "", end: "" }, measurements: [{ label: "Vertical jump", value: "" }] }),
  PLAN_REVISE: () => json({ title: "Explosiveness plan v2", strategy: "Add contrast training", why: "You asked for more power work." }),
  ASSIGNMENT: () => json({ summary: "Reviewed the schedule and found two conflicts.", deliverable: "1. Move Tuesday lift.\n2. Keep Thursday light." }),
  STUDIO_PROPOSE: () => json({ name: "Mental Performance Director", departmentName: "Athletic Department", description: "Builds confidence, composure and focus.", objective: "Learn how you handle pressure.", responsibilities: ["Confidence development", "Pre-game preparation", "Focus and concentration"], exclusions: ["Does not create physical training programs"], expertise: { strong: ["Sport psychology"], cautious: ["Clinical mental health"] }, personality: { communication: ["Direct"], traits: ["Analytical"], approach: ["Challenge weak reasoning"], custom: "Demanding and analytical.", instructions: "Be demanding and analytical. Do not just agree; challenge and explain why." }, dataAccess: ["athlete-os"], questions: ["How do you handle mistakes?"], icon: "brain" }),
  STUDIO_REFINE: () => json({ responsibilities: ["Confidence development", "Composure"], exclusions: ["Does not manage nutrition"] }),
  POSITION: () => json({ position: `${nameOf(system)} thinks balance matters.`, recommendations: ["Keep strength work to two sessions"], concerns: ["Schedule overload"], needsFromOthers: [] }),
  CHALLENGE: () => json({ agrees: [], disagrees: [{ director: "Basketball Development Director", point: "Too much skill volume", why: "Recovery cost" }], revised: "Two lifts a week, no more." }),
  SYNTHESIS: () => json({ summary: "Split the week: two lifts, three skill sessions.", agreements: ["Protect recovery"], disagreements: [{ topic: "Volume", positions: "Strength vs Basketball" }], tradeoffs: ["More skill time costs recovery"], resolution: "Two lifts, three skill sessions.", proposedActions: dirIds.slice(0, 1).map((id) => ({ directorId: id, title: "Adopt the split week", detail: "Two lifts and three skill sessions.", plan: { title: "Split week", objective: "Balance load", strategy: "2 lifts + 3 skill" } })) }),
  JARVIS_ROUTE: () => {
    const ids = [...prompt.matchAll(/id (dir_[a-f0-9]+)\)/g)].map((m) => m[1]);
    if (/guard|six months/i.test(prompt)) return json({ reply: "That spans departments. Convening the team.", route: { type: "collaborate", directorIds: ids.slice(0, 3), objective: "Become a significantly better guard in six months" } });
    return json({ reply: "Routing you.", route: { type: "director", directorId: ids[0] } });
  },
  RESEARCH: () => "Findings: plyometrics improve vertical (source: example).",
};

const out = (replies[task] || replies.CHAT)();
process.stdout.write(JSON.stringify({ type: "result", result: out, session_id: "fake-session" }));
