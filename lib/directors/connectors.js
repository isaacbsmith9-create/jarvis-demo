import { APPS } from "./templates.js";

// The seam where the hub's apps attach.
//
// Each connector exposes `read({ scope, directorId })` and resolves to a short,
// plain-text summary a Director may be shown, or null. Nothing is connected yet:
// every app below reports `connected: false`, the UI says so, and no Director is
// ever told it has data it does not have.
//
// To attach an app (Athlete OS, Macro Lens, ...):
//   registerConnector({ id: "athlete-os", read: async ({ scope }) => "..." });
// from wherever the hub is composed. The permission engine already limits which
// Directors can call it (see readableApps in permissions.js), and context.js only
// calls read() for a Director that was granted the app in its configuration.
//
// Connectors are read-only by design. Writes into an app are a Level 2/3 action
// that goes through approvals, and are added per-app when that app is wired in.

const registry = new Map();

export function registerConnector(connector) {
  if (!connector || typeof connector.id !== "string" || typeof connector.read !== "function") {
    throw new Error("A connector needs an id and a read() function.");
  }
  registry.set(connector.id, { name: connector.id, ...connector });
}

export function unregisterConnector(id) {
  registry.delete(id);
}

export function listConnectors() {
  return APPS.map((app) => ({
    id: app.id,
    name: app.name,
    connected: registry.has(app.id),
  }));
}

export async function readConnector(id, ctx) {
  const c = registry.get(id);
  if (!c) return null;
  try {
    const out = await c.read(ctx);
    return typeof out === "string" && out.trim() ? out.trim().slice(0, 4000) : null;
  } catch {
    return null; // an app being down must never break a conversation
  }
}
