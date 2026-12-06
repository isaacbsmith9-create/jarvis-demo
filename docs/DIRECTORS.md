# Director Headquarters

A network of specialist AI Directors inside the JARVIS hub. Open `/directors`
(linked from the voice page's nav).

## Layout
- `lib/directors/` backend: `store.js` (JSON file, atomic writes, revision history),
  `service.js` (orchestrator), `permissions.js` (3-level gate), `memory.js`
  (provenance + verified quotes), `context.js` (per-Director scoped prompts),
  `connectors.js` (**where hub apps attach**), `llm.js` (the only model seam), `api.js`.
- `public/directors/` the UI (desktop + dedicated mobile layout); `public/nav.js` is the shared hub nav.
- Data: `data/directors.json` (gitignored). Override with `DIRECTORS_DATA`.
- Model: `DIRECTOR_MODEL` (default `sonnet`), `JARVIS_CLAUDE_BIN` to swap the CLI.

## Attaching hub apps (Athlete OS, Macro Lens, ...)
```js
import { registerConnector } from "./lib/directors/connectors.js";
registerConnector({ id: "athlete-os", read: async ({ scope, directorId }) => "plain-text summary" });
```
Only Directors granted that app in their permissions ever see it. When the apps are
deployed separately, replace `store.js` with the hub database and `llm.js` with the
hub's orchestration; nothing else changes. Not built yet: nav sections other than
Command/Directors, proactive/background autonomy, voice-orb routing to Directors.

## Rules enforced in code
- Only user-verbatim quotes become "stated"; AI guesses stay labeled until confirmed.
- Directors only receive their own memory; disabled categories are excluded.
- Level 2/3 actions create approvals; Level 3 needs explicit authorization; gates can't be set to "auto".
- Tests: `npm test` (uses `test/fixtures/fake-claude.mjs`, no network).
