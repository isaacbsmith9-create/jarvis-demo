// HTTP surface for Director HQ. Transport only: parsing, routing, status codes.
// Behavior lives in service.js. Both the desktop and mobile interfaces call this
// same API, so they always see the same Director data.

const MAX_BODY = 512 * 1024;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new HttpError(413, "That request is too large.");
    chunks.push(c);
  }
  if (size === 0) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return v && typeof v === "object" ? v : {};
  } catch {
    throw new HttpError(400, "The request body was not valid JSON.");
  }
}

// [method, pattern, handler]. Order matters: fixed paths precede /:id paths.
function routes(svc, { tts }) {
  const D = "/api/directors";
  return [
    ["GET", `${D}/overview`, () => svc.overview()],
    ["GET", `${D}/oversight`, () => svc.oversight()],
    ["POST", `${D}/studio/propose`, ({ body }) => svc.studioPropose(body)],
    ["POST", `${D}/studio/refine`, ({ body }) => svc.studioRefine(body)],
    ["GET", `${D}/approvals`, ({ query }) => svc.listApprovals(query.get("status") || undefined)],
    ["POST", `${D}/approvals/:id`, ({ p, body }) => svc.decideApproval(p.id, body)],
    ["GET", `${D}/audit`, () => svc.listAudit()],
    ["GET", `${D}/meetings`, () => svc.listMeetings()],
    ["POST", `${D}/meetings`, ({ body }) => svc.createMeeting(body)],
    ["GET", `${D}/meetings/:id`, ({ p }) => svc.getMeeting(p.id)],
    ["POST", "/api/jarvis/ask", ({ body }) => svc.jarvisAsk(body.text)],
    ["POST", "/api/tts", async ({ body }) => {
      if (!tts) throw new HttpError(501, "Voice output is not configured.");
      const text = String(body.text || "").trim().slice(0, 700);
      if (!text) throw new HttpError(400, "Nothing to speak.");
      return tts(text);
    }],

    ["POST", D, ({ body }) => svc.createFromStudio(body.config || body)],
    ["GET", `${D}/:id`, ({ p }) => svc.detail(p.id)],
    ["PATCH", `${D}/:id`, ({ p, body }) => svc.updateDirector(p.id, body)],
    ["POST", `${D}/:id/status`, ({ p, body }) => svc.setLifecycle(p.id, body.status)],
    ["POST", `${D}/:id/duplicate`, ({ p }) => svc.duplicateDirector(p.id)],
    ["POST", `${D}/:id/delete`, ({ p, body }) => svc.deleteDirector(p.id, body)],
    ["GET", `${D}/:id/export`, ({ p }) => ({ __download: `${p.id}.json`, data: svc.exportDirector(p.id) })],

    ["GET", `${D}/:id/sessions`, ({ p }) => svc.listSessions(p.id)],
    ["POST", `${D}/:id/sessions`, ({ p, body }) => svc.newSession(p.id, body)],
    ["GET", `${D}/:id/sessions/:sid`, ({ p }) => svc.getSession(p.id, p.sid)],
    ["POST", `${D}/:id/sessions/:sid/messages`, ({ p, body }) => svc.sendMessage(p.id, p.sid === "new" ? null : p.sid, body)],
    ["POST", `${D}/:id/sessions/:sid/extract`, ({ p, body }) => svc.extractFromSession(p.id, p.sid, body)],
    ["POST", `${D}/:id/sessions/:sid/end`, ({ p }) => svc.endSession(p.id, p.sid)],
    ["POST", `${D}/:id/sessions/:sid/skip`, ({ p, body }) => svc.skipOnboardingQuestion(p.id, p.sid, body.question)],
    ["POST", `${D}/:id/sessions/:sid/finish-onboarding`, ({ p }) => svc.finishOnboarding(p.id, p.sid)],
    ["POST", `${D}/:id/profile/confirm`, ({ p }) => svc.confirmProfileDoc(p.id)],

    ["GET", `${D}/:id/memory`, ({ p, query }) => svc.listMemory(p.id, { includeRetired: query.get("all") === "1" })],
    ["POST", `${D}/:id/memory`, ({ p, body }) => svc.memoryAction.add(p.id, body)],
    ["PATCH", `${D}/:id/memory/:mid`, ({ p, body }) => svc.memoryAction.edit(p.id, p.mid, body)],
    ["POST", `${D}/:id/memory/:mid/confirm`, ({ p }) => svc.memoryAction.confirm(p.id, p.mid)],
    ["POST", `${D}/:id/memory/:mid/dismiss`, ({ p }) => svc.memoryAction.dismiss(p.id, p.mid)],
    ["DELETE", `${D}/:id/memory/:mid`, ({ p }) => svc.memoryAction.retire(p.id, p.mid)],

    ["GET", `${D}/:id/plans`, ({ p }) => svc.listPlans(p.id)],
    ["POST", `${D}/:id/plans`, ({ p, body }) => svc.createPlanByUser(p.id, body)],
    ["POST", `${D}/:id/plans/generate`, ({ p, body }) => svc.generatePlan(p.id, body.request)],
    ["PATCH", `${D}/:id/plans/:pid`, ({ p, body }) => svc.updatePlanByUser(p.id, p.pid, body)],
    ["DELETE", `${D}/:id/plans/:pid`, ({ p }) => ({ ok: svc.deletePlan(p.id, p.pid) })],
    ["POST", `${D}/:id/plans/:pid/revise`, ({ p, body }) => svc.requestPlanRevision(p.id, p.pid, body.request)],

    ["GET", `${D}/:id/assignments`, ({ p }) => svc.listAssignments(p.id)],
    ["POST", `${D}/:id/assignments`, ({ p, body }) => svc.createAssignment(p.id, body)],
    ["PATCH", `${D}/:id/assignments/:aid`, ({ p, body }) => svc.updateAssignment(p.id, p.aid, body)],
    ["DELETE", `${D}/:id/assignments/:aid`, ({ p }) => ({ ok: svc.deleteAssignment(p.id, p.aid) })],
    ["POST", `${D}/:id/assignments/:aid/run`, ({ p }) => svc.runAssignment(p.id, p.aid)],

    ["GET", `${D}/:id/knowledge`, ({ p }) => svc.listKnowledge(p.id)],
    ["POST", `${D}/:id/knowledge`, ({ p, body }) => svc.addKnowledge(p.id, body)],
    ["POST", `${D}/:id/research`, ({ p, body }) => svc.research(p.id, body.query)],
    ["PATCH", `${D}/:id/knowledge/:kid`, ({ p, body }) => svc.updateKnowledge(p.id, p.kid, body)],
    ["DELETE", `${D}/:id/knowledge/:kid`, ({ p }) => ({ ok: svc.deleteKnowledge(p.id, p.kid) })],

    ["GET", `${D}/:id/history`, ({ p, query }) => svc.history(p.id, query.get("q") || "")],
  ].map(([method, pattern, handler]) => {
    const keys = [];
    const re = new RegExp(`^${pattern.replace(/:([a-z]+)/g, (_, k) => (keys.push(k), "([^/]+)"))}$`);
    return { method, re, keys, handler };
  });
}

// `originAllowed(origin)` is the same check the WebSocket uses (server.js): a
// page on another origin must not be able to drive this API from the reader's
// browser, so every state-changing request has to carry an allowed Origin.
export function createApi(svc, { originAllowed, tts } = {}) {
  const table = routes(svc, { tts });

  return async function handle(req, res) {
    const url = new URL(req.url || "/", "http://local");
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers });
      res.end(JSON.stringify(body));
    };
    try {
      const method = req.method || "GET";
      const route = table.map((r) => ({ r, m: r.re.exec(url.pathname) })).find((x) => x.m && x.r.method === method);
      if (!route) {
        const pathExists = table.some((r) => r.re.test(url.pathname));
        throw new HttpError(pathExists ? 405 : 404, pathExists ? "Method not allowed." : "No such endpoint.");
      }
      if (method !== "GET") {
        if (!originAllowed || !originAllowed(req.headers.origin)) throw new HttpError(403, "Cross-origin requests are not allowed.");
        if (!String(req.headers["content-type"] || "").includes("application/json") && Number(req.headers["content-length"] || 0) > 0) {
          throw new HttpError(415, "Send JSON.");
        }
      }
      const p = {};
      route.r.keys.forEach((k, i) => (p[k] = decodeURIComponent(route.m[i + 1])));
      const body = method === "GET" ? {} : await readJson(req);
      const out = await route.r.handler({ p, body, query: url.searchParams });
      if (out && out.__download) {
        return send(200, out.data, { "Content-Disposition": `attachment; filename="${out.__download.replace(/[^\w.-]/g, "_")}"` });
      }
      send(200, out === undefined ? { ok: true } : out);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500 && status !== 502 && status !== 501) console.error("directors api error:", e);
      send(status, { error: e.message || "Something went wrong." });
    }
  };
}
