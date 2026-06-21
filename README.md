# Fix My Error

Paste a real error message or stack trace (plus an optional code snippet) and an LLM returns a **structured diagnosis**: a one-line summary, the root cause, a concrete fix, the most likely file, and a confidence rating. Before the model is called, a lightweight retrieval step matches the pasted error against a built-in catalog of known issue classes and feeds them in as grounding.

**Live demo:** https://fix-my-error-hazel.vercel.app
**Part of:** [LeumaStudio.com](https://leumastudio.com) portfolio

---

## Why this exists

A bare "ask the LLM to explain my error" wrapper is a toy. The interesting engineering is everything around the model call: forcing a typed output shape, validating it, grounding it against known failure modes, surviving a flaky free-tier provider, and exposing the cost/latency of each call. This demo is small on purpose so each of those concerns is legible.

| Concern | How it's handled | Where |
|---|---|---|
| **Structured LLM output** | The model is asked for a JSON object, called with `response_format: { type: "json_object" }`, then the response is fence-stripped, `JSON.parse`d, and validated against a **Zod** schema (`summary`, `rootCause`, `fix`, `likelyFile: string\|null`, `confidence: "high"\|"medium"\|"low"`). If parse or validation fails it falls back to surfacing the raw model text rather than 500-ing. | [`src/app/api/diagnose/route.ts`](src/app/api/diagnose/route.ts) (`DiagnosisSchema`, `stripFences`) |
| **Known-issue retrieval** | A curated in-memory catalog of ~10 error classes (undefined access, `KeyError`, `ECONNREFUSED`, CORS, module-not-found, etc.). `retrieve()` lowercases the pasted error and scores each entry by how many of its keywords are substring-matched, sorts by score, and returns the top *k* (default 3). Matched hints are injected into the prompt and echoed back to the UI. Keyword overlap, not embeddings — deliberately keyless; embeddings would be the production upgrade. | [`src/lib/knowledge.ts`](src/lib/knowledge.ts) (`KB`, `retrieve`) |
| **Root-cause diagnosis** | A system prompt instructs the model to name the exact variable/call/config and propose a specific fix (no "check your code" advice), parsing `likelyFile` from the trace when inferable. Called at `temperature: 0` for deterministic output. | [`src/app/api/diagnose/route.ts`](src/app/api/diagnose/route.ts) (`SYSTEM_PROMPT`) |
| **Confidence scoring** | The model self-rates `high\|medium\|low` based on how much the input supports a diagnosis; the enum is enforced by Zod and rendered as a colored badge in the UI. | [`route.ts`](src/app/api/diagnose/route.ts) + [`src/app/page.tsx`](src/app/page.tsx) (`CONFIDENCE_STYLES`) |
| **Provider resilience** | The OpenRouter client rotates through an ordered model list (fast paid primary → free fallbacks). On 429 / 5xx / empty completion it advances to the next model; it records every attempt and reports which model actually answered. | [`src/lib/llm.ts`](src/lib/llm.ts) (`chat`, `getModels`) |
| **Token / latency trace** | The route stamps `Date.now()` around the call and reads `usage.total_tokens` from the provider, returning `{ tokens, ms }` so the UI shows the real cost and round-trip time of each diagnosis. | [`route.ts`](src/app/api/diagnose/route.ts) (`trace`) + [`page.tsx`](src/app/page.tsx) |

Input is also validated with Zod on the way in (`error` required, ≤8000 chars; `code` optional, ≤20000), so malformed requests get a clean 400 instead of reaching the model.

## Architecture

```
error text (+ optional code)
      │
      ▼
[ retrieve() ] ── keyword-match against built-in known-issue catalog (top 3)
      │ matched hints injected as grounding
      ▼
[ chat() ] ── OpenRouter, JSON mode, temp 0, model fallback rotation
      │ raw completion
      ▼
[ stripFences → JSON.parse → Zod DiagnosisSchema ]  (fallback: raw text)
      │
      ▼
{ summary, rootCause, fix, likelyFile, confidence }
  + model · matched[] · trace{ tokens, ms }
      │
      ▼
     UI  ── confidence badge, fix block, matched-issues panel, trace line
```

## Run locally

```bash
pnpm install
cp .env.example .env.local   # then set OPENROUTER_API_KEY
pnpm dev
```

Open http://localhost:3000. Without a key the API returns a clear error instead of crashing.

> Note: the `dev` / `build` / `start` scripts run through `scripts/vault-guard.sh`, which can inject `OPENROUTER_API_KEY` from the macOS Keychain instead of a dotfile — convenient on the author's machine, optional for everyone else. A plain `.env.local` works the same way.

## Tech

- **Next.js 16** (App Router) + **React 19** — single page, one `nodejs`-runtime API route
- **Zod 4** — request validation and structured-output schema enforcement
- **OpenRouter** — model access with a fast-primary / free-fallback chain (no SDK; plain `fetch`)
- **Tailwind CSS 4** — styling
- **TypeScript**, **pnpm**
