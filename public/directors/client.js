// API client + shared state. One place knows the URL shapes.

const base = "/api/directors";

async function req(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  overview: () => req("GET", `${base}/overview`),
  director: (id) => req("GET", `${base}/${id}`),
  updateDirector: (id, patch) => req("PATCH", `${base}/${id}`, patch),
  setStatus: (id, status) => req("POST", `${base}/${id}/status`, { status }),
  duplicate: (id) => req("POST", `${base}/${id}/duplicate`, {}),
  remove: (id, body) => req("POST", `${base}/${id}/delete`, body),
  exportUrl: (id) => `${base}/${id}/export`,

  studioPropose: (body) => req("POST", `${base}/studio/propose`, body),
  studioRefine: (body) => req("POST", `${base}/studio/refine`, body),
  create: (config) => req("POST", base, { config }),

  sessions: (id) => req("GET", `${base}/${id}/sessions`),
  newSession: (id, body = {}) => req("POST", `${base}/${id}/sessions`, body),
  session: (id, sid) => req("GET", `${base}/${id}/sessions/${sid}`),
  send: (id, sid, body) => req("POST", `${base}/${id}/sessions/${sid || "new"}/messages`, body),
  extract: (id, sid, body = {}) => req("POST", `${base}/${id}/sessions/${sid}/extract`, body),
  endSession: (id, sid) => req("POST", `${base}/${id}/sessions/${sid}/end`, {}),
  skipQuestion: (id, sid, question) => req("POST", `${base}/${id}/sessions/${sid}/skip`, { question }),
  finishOnboarding: (id, sid) => req("POST", `${base}/${id}/sessions/${sid}/finish-onboarding`, {}),
  confirmProfile: (id) => req("POST", `${base}/${id}/profile/confirm`, {}),

  memory: (id) => req("GET", `${base}/${id}/memory`),
  addMemory: (id, body) => req("POST", `${base}/${id}/memory`, body),
  editMemory: (id, mid, body) => req("PATCH", `${base}/${id}/memory/${mid}`, body),
  confirmMemory: (id, mid) => req("POST", `${base}/${id}/memory/${mid}/confirm`, {}),
  dismissMemory: (id, mid) => req("POST", `${base}/${id}/memory/${mid}/dismiss`, {}),
  retireMemory: (id, mid) => req("DELETE", `${base}/${id}/memory/${mid}`),

  plans: (id) => req("GET", `${base}/${id}/plans`),
  createPlan: (id, body) => req("POST", `${base}/${id}/plans`, body),
  updatePlan: (id, pid, body) => req("PATCH", `${base}/${id}/plans/${pid}`, body),
  deletePlan: (id, pid) => req("DELETE", `${base}/${id}/plans/${pid}`),
  generatePlan: (id, request) => req("POST", `${base}/${id}/plans/generate`, { request }),
  revisePlan: (id, pid, request) => req("POST", `${base}/${id}/plans/${pid}/revise`, { request }),

  assignments: (id) => req("GET", `${base}/${id}/assignments`),
  createAssignment: (id, body) => req("POST", `${base}/${id}/assignments`, body),
  updateAssignment: (id, aid, body) => req("PATCH", `${base}/${id}/assignments/${aid}`, body),
  deleteAssignment: (id, aid) => req("DELETE", `${base}/${id}/assignments/${aid}`),
  runAssignment: (id, aid) => req("POST", `${base}/${id}/assignments/${aid}/run`, {}),

  knowledge: (id) => req("GET", `${base}/${id}/knowledge`),
  addKnowledge: (id, body) => req("POST", `${base}/${id}/knowledge`, body),
  updateKnowledge: (id, kid, body) => req("PATCH", `${base}/${id}/knowledge/${kid}`, body),
  deleteKnowledge: (id, kid) => req("DELETE", `${base}/${id}/knowledge/${kid}`),
  research: (id, query) => req("POST", `${base}/${id}/research`, { query }),

  history: (id, q) => req("GET", `${base}/${id}/history?q=${encodeURIComponent(q || "")}`),

  meetings: () => req("GET", `${base}/meetings`),
  meeting: (id) => req("GET", `${base}/meetings/${id}`),
  createMeeting: (body) => req("POST", `${base}/meetings`, body),

  approvals: (status) => req("GET", `${base}/approvals${status ? `?status=${status}` : ""}`),
  decide: (id, body) => req("POST", `${base}/approvals/${id}`, body),
  audit: () => req("GET", `${base}/audit`),

  jarvis: (text) => req("POST", "/api/jarvis/ask", { text }),
  tts: (text) => req("POST", "/api/tts", { text }),
};

export const state = {
  overview: null,
  async refresh() {
    this.overview = await api.overview();
    return this.overview;
  },
  director(id) {
    return this.overview?.directors.find((d) => d.id === id) || null;
  },
};
