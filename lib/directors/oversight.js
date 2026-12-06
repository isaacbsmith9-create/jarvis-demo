// JARVIS oversight that needs no model: deterministic checks over the registry,
// so the network can notice its own problems even when no AI call is made.

const STOP = new Set(["and", "the", "for", "with", "that", "this", "from", "your", "their", "does", "not", "all", "into", "over", "out", "work", "plan", "plans", "user"]);

const words = (s) =>
  new Set(
    String(s)
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/(ing|ion|ers|er|es|s)$/, ""))
      .filter((w) => w.length > 3 && !STOP.has(w)),
  );

const jaccard = (a, b) => {
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
};

// Two Directors claiming near-identical responsibilities is the failure the
// network is designed to prevent ("every Director must have a distinct
// responsibility"), so it is surfaced rather than left to chance.
export function findOverlaps(directors, threshold = 0.5) {
  const active = directors.filter((d) => d.status === "active");
  const out = [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      for (const ra of active[i].responsibilities) {
        for (const rb of active[j].responsibilities) {
          const s = jaccard(words(ra), words(rb));
          if (s >= threshold) {
            out.push({
              a: { id: active[i].id, name: active[i].name, responsibility: ra },
              b: { id: active[j].id, name: active[j].name, responsibility: rb },
              similarity: Math.round(s * 100) / 100,
            });
          }
        }
      }
    }
  }
  return out;
}

const DAY = 86400000;

// Directors that are working from thin or stale understanding of the user.
export function needsInformation(directors, memory, now = Date.now()) {
  const out = [];
  for (const d of directors) {
    if (d.status !== "active") continue;
    const mine = memory.filter((m) => m.directorId === d.id && (m.status === "confirmed" || m.status === "proposed"));
    const unconfirmed = mine.filter((m) => m.status === "proposed" || m.pendingChange).length;
    if (d.onboarding?.status !== "complete") {
      out.push({ directorId: d.id, name: d.name, reason: d.onboarding?.status === "in_progress" ? "Onboarding is unfinished." : "Has not been onboarded: knows nothing about you yet." });
    } else if (unconfirmed > 0) {
      out.push({ directorId: d.id, name: d.name, reason: `${unconfirmed} memory item${unconfirmed === 1 ? "" : "s"} waiting for your review.` });
    } else if (d.lastInteractionAt && now - Date.parse(d.lastInteractionAt) > 30 * DAY) {
      out.push({ directorId: d.id, name: d.name, reason: "No conversation in over a month; its profile may be out of date." });
    }
  }
  return out;
}

// Fallback creation proposal when no model is reachable: a clean skeleton so the
// Studio still works, clearly labeled as not AI-drafted.
export function skeletonFromDescription(description) {
  const text = String(description || "").trim();
  const m = text.match(/(?:a|an)\s+([A-Z][\w&' -]{2,50}?)\s+Director/);
  return { name: m ? `${m[1].trim()} Director` : "New Director", description: text.slice(0, 280) };
}
