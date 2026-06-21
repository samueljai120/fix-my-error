/**
 * A small curated knowledge base of common error classes. We retrieve the
 * matching entries by keyword overlap and feed them to the model as grounding —
 * a lightweight RAG over known issues, so the diagnosis isn't a cold single
 * call. (Keyless on purpose; embeddings would be the production upgrade.)
 */
export type KBEntry = { id: string; title: string; keywords: string[]; hint: string };

export const KB: KBEntry[] = [
  { id: "undefined-access", title: "Method on undefined/null", keywords: ["cannot read propert", "of undefined", "of null", "undefined is not"], hint: "A value expected to be an object/array is undefined — guard it, or fix where it should have been assigned." },
  { id: "keyerror", title: "Python KeyError", keywords: ["keyerror"], hint: "A dict key is missing — use .get() with a default or validate input keys before access." },
  { id: "econnrefused", title: "Connection refused", keywords: ["econnrefused", "connection refused"], hint: "Nothing is listening at that host:port — service down, wrong port, or not started yet." },
  { id: "cors", title: "CORS blocked", keywords: ["cors", "access-control-allow-origin", "blocked by cors"], hint: "The server must send Access-Control-Allow-Origin; configure CORS on the API, not the browser." },
  { id: "module-not-found", title: "Module not found", keywords: ["cannot find module", "modulenotfounderror", "no module named", "module not found"], hint: "Dependency not installed or wrong path/casing — check the install and the import path." },
  { id: "index-range", title: "Index out of range", keywords: ["index out of range", "indexerror", "out of bounds"], hint: "Accessing an index beyond the collection length — check bounds / off-by-one." },
  { id: "type-mismatch", title: "Type mismatch", keywords: ["typeerror", "unsupported operand", "is not callable", "not a function"], hint: "An operation got the wrong type — log what the value actually is at that point." },
  { id: "null-pointer", title: "Null/nil dereference", keywords: ["nullpointerexception", "nil pointer", "segmentation fault"], hint: "Dereferencing null/nil — ensure the value is initialized before use." },
  { id: "rate-limit", title: "Rate limited (429)", keywords: ["429", "too many requests", "rate limit"], hint: "Back off and retry with exponential backoff; respect the Retry-After header." },
  { id: "timeout", title: "Timeout", keywords: ["etimedout", "timed out", "timeout"], hint: "The operation exceeded its deadline — raise the timeout or fix the slow/blocked call." },
];

export function retrieve(errorText: string, k = 3): KBEntry[] {
  const t = errorText.toLowerCase();
  return KB.map((e) => ({ e, score: e.keywords.filter((kw) => t.includes(kw)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.e);
}
