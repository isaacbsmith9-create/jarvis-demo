import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createLlm } from "./llm.js";
import { createService } from "./service.js";
import { createApi } from "./api.js";

const HERE = dirname(fileURLToPath(import.meta.url));

// One call wires the whole Director system. server.js (or, later, the hub that
// hosts it) passes in only what it already owns: the origin check and a speak
// function. Data lives in ./data/directors.json unless DIRECTORS_DATA says
// otherwise; point it at a shared volume when the hub is deployed.
export function createDirectors({ originAllowed, tts, dataPath, llm } = {}) {
  const path = dataPath || process.env.DIRECTORS_DATA || join(HERE, "..", "..", "data", "directors.json");
  const service = createService({ dataPath: path, llm: llm || createLlm() });
  return { service, handle: createApi(service, { originAllowed, tts }) };
}
