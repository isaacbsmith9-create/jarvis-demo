import { ask } from "../brain.js";

// The Directors' shared intelligence. Directors are logical agents: separate
// instructions, memory and permissions, one underlying model reached through this
// file. Replace this module to point the whole network at another model or at the
// hub's own orchestration service; nothing else in lib/directors talks to a model.
//
// Every call is stateless: the full, permission-scoped context travels in the
// prompt, because a Director's memory lives in our records, not in a CLI session.

const MAX_PROMPT = 60000; // the prompt is one argv entry; stay far below the OS limit
const MAX_PARALLEL = 3;

let active = 0;
const waiting = [];

function acquire() {
  if (active < MAX_PARALLEL) {
    active++;
    return Promise.resolve();
  }
  return new Promise((res) => waiting.push(res));
}

function release() {
  const next = waiting.shift();
  if (next) next(); // hand the slot straight over
  else active--;
}

export function createLlm(options = {}) {
  const bin = options.bin || process.env.JARVIS_CLAUDE_BIN || "claude";
  const model = options.model || process.env.DIRECTOR_MODEL || "sonnet";
  const timeoutMs = options.timeoutMs || 120000;

  async function complete({ system, prompt, tools, timeout }) {
    await acquire();
    try {
      const text = prompt.length > MAX_PROMPT ? prompt.slice(prompt.length - MAX_PROMPT) : prompt;
      const { reply } = await ask(text, null, { persona: system, model, bin, tools, timeoutMs: timeout || timeoutMs });
      return reply;
    } finally {
      release();
    }
  }

  // A JSON answer. Models wrap JSON in prose or code fences often enough that
  // parsing is forgiving; one retry asks again with the failure spelled out.
  async function json(args) {
    let last;
    for (let attempt = 0; attempt < 2; attempt++) {
      const prompt = attempt === 0 ? args.prompt : `${args.prompt}\n\nYour previous answer was not valid JSON. Reply with ONLY the JSON object.`;
      const text = await complete({ ...args, prompt });
      try {
        return parseJsonLoose(text);
      } catch (e) {
        last = e;
      }
    }
    throw new Error(`The model did not return usable JSON (${last.message}).`);
  }

  return { complete, json, model };
}

export function parseJsonLoose(text) {
  const t = String(text || "").trim();
  const candidates = [t];
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) candidates.push(fence[1]);
  const first = t.indexOf("{");
  const last = t.lastIndexOf("}");
  if (first >= 0 && last > first) candidates.push(t.slice(first, last + 1));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === "object") return v;
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error("no JSON object found");
}
