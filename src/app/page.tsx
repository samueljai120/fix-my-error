"use client";

import { useState } from "react";

type Diagnosis = {
  summary: string;
  rootCause: string;
  fix: string;
  likelyFile: string | null;
  confidence: "high" | "medium" | "low";
  model?: string;
  matched?: { title: string; hint: string }[];
  trace?: { tokens: number | null; ms: number };
};

const EXAMPLES: { label: string; error: string }[] = [
  {
    label: "JS · TypeError",
    error: `TypeError: Cannot read properties of undefined (reading 'map')
    at UserList (app/users/page.tsx:14:22)
    at renderWithHooks (react-dom.development.js:16305:18)
    at mountIndeterminateComponent (react-dom.development.js:20074:13)`,
  },
  {
    label: "Python · KeyError",
    error: `Traceback (most recent call last):
  File "app/handlers.py", line 42, in process_order
    customer = data["customer"]
KeyError: 'customer'`,
  },
  {
    label: "Node · ECONNREFUSED",
    error: `Error: connect ECONNREFUSED 127.0.0.1:5432
    at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1595:16) {
  errno: -61,
  code: 'ECONNREFUSED',
  syscall: 'connect',
  address: '127.0.0.1',
  port: 5432
}`,
  },
];

const CONFIDENCE_STYLES: Record<Diagnosis["confidence"], string> = {
  high: "bg-[#9a8868]/15 text-[#5b7a3f] ring-[#9a8868]/30",
  medium: "bg-[#faeeda] text-[#854f0b] ring-[#e0b56a]",
  low: "bg-[#f3eee4] text-[#3a352e] ring-[#e6e0d6]",
};

export default function Home() {
  const [errorText, setErrorText] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Diagnosis | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function diagnose() {
    if (!errorText.trim()) {
      setError("Paste an error message or stack trace first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: errorText, code: code || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Something went wrong.");
        return;
      }
      setResult(data as Diagnosis);
    } catch (e) {
      setError((e as Error).message ?? "Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#9a8868]">
        LeumaStudio · AI Engineering demo
      </p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#171411] sm:text-5xl">
        Fix my <span className="gold-mark">error.</span>
      </h1>
      <p className="mt-3 text-base text-[#5b554d]">
        Paste a real error or stack trace. An LLM diagnoses the root cause and
        proposes a concrete fix — test it with your own bugs.
      </p>
      <p className="mt-2 text-xs text-[#8a8276]">
        <span className="font-medium uppercase tracking-widest text-[#9a8868]">
          Demonstrates
        </span>{" "}
        Known-issue retrieval · structured LLM output · root-cause diagnosis · token/latency trace
      </p>

      <div className="mt-10 space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="error"
              className="text-sm font-medium text-[#3a352e]"
            >
              Error message / stack trace
            </label>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setErrorText(ex.error);
                    setResult(null);
                    setError(null);
                  }}
                  className="rounded-md border border-[#ece6db] bg-white px-2.5 py-1 text-xs text-[#5b554d] transition-colors hover:border-[#9a8868] hover:text-[#5b7a3f]"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            id="error"
            value={errorText}
            onChange={(e) => setErrorText(e.target.value)}
            placeholder="TypeError: Cannot read properties of undefined (reading 'map') ..."
            rows={8}
            className="w-full resize-y rounded-lg border border-[#ece6db] bg-white px-4 py-3 font-mono text-sm text-[#171411] placeholder:text-[#a59c8d] focus:border-[#9a8868] focus:outline-none focus:ring-1 focus:ring-[#9a8868]/30"
          />
        </div>

        <div>
          <label
            htmlFor="code"
            className="mb-2 block text-sm font-medium text-[#3a352e]"
          >
            Relevant code{" "}
            <span className="font-normal text-[#8a8276]">(optional)</span>
          </label>
          <textarea
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste the function or lines the trace points to..."
            rows={5}
            className="w-full resize-y rounded-lg border border-[#ece6db] bg-white px-4 py-3 font-mono text-sm text-[#171411] placeholder:text-[#a59c8d] focus:border-[#9a8868] focus:outline-none focus:ring-1 focus:ring-[#9a8868]/30"
          />
        </div>

        <button
          type="button"
          onClick={diagnose}
          disabled={loading}
          className="inline-flex items-center justify-center rounded-lg bg-[#171411] px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] transition-colors hover:bg-[#2a241e] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Diagnosing…" : "Diagnose"}
        </button>
      </div>

      {error && (
        <div className="mt-8 rounded-lg border border-[#e2b4a4] bg-[#faece7] px-4 py-3 text-sm text-[#993c1d]">
          {error}
        </div>
      )}

      {result && (
        <section className="mt-10 space-y-6 rounded-xl border border-[#ece6db] bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#171411]">
              {result.summary}
            </h2>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium uppercase tracking-wide ring-1 ${
                CONFIDENCE_STYLES[result.confidence]
              }`}
            >
              {result.confidence} confidence
            </span>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8a8276]">
              Root cause
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3a352e]">
              {result.rootCause}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8a8276]">
              Fix
            </h3>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg border border-[#ece6db] bg-[#FAF8F3] px-4 py-3 font-mono text-sm leading-relaxed text-[#5b7a3f]">
              {result.fix}
            </pre>
          </div>

          {result.matched && result.matched.length > 0 && (
            <div className="rounded-lg border border-[#b5d4f4] bg-[#eef4fb] p-3">
              <p className="text-xs font-medium uppercase tracking-widest text-[#185fa5]">
                Matched {result.matched.length} known issue{result.matched.length > 1 ? "s" : ""} (retrieved)
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-[#185fa5]">
                {result.matched.map((m, i) => (
                  <li key={i}>
                    <span className="text-[#185fa5]">{m.title}</span> — {m.hint}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#ece6db] pt-4 text-xs text-[#8a8276]">
            {result.likelyFile && (
              <span>
                Likely file:{" "}
                <code className="font-mono text-[#3a352e]">{result.likelyFile}</code>
              </span>
            )}
            {result.model && (
              <span>
                Diagnosed by <code className="font-mono text-[#3a352e]">{result.model}</code>
              </span>
            )}
            {result.trace && (
              <span className="font-mono text-[#a59c8d]">
                {result.trace.tokens ? `${result.trace.tokens} tok · ` : ""}
                {result.trace.ms}ms
              </span>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
