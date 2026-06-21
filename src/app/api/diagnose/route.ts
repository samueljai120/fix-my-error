import { NextResponse } from "next/server";
import { z } from "zod";
import { chat, LlmError } from "@/lib/llm";
import { retrieve } from "@/lib/knowledge";

export const runtime = "nodejs";

const RequestSchema = z.object({
  error: z.string().trim().min(1, "Paste an error message or stack trace.").max(8000),
  code: z.string().max(20000).optional(),
});

const DiagnosisSchema = z.object({
  summary: z.string(),
  rootCause: z.string(),
  fix: z.string(),
  likelyFile: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
});

export type Diagnosis = z.infer<typeof DiagnosisSchema>;

const SYSTEM_PROMPT = `You are an expert software engineer who diagnoses runtime errors and stack traces across all languages and frameworks (JavaScript/TypeScript, Python, Go, Rust, Java, Ruby, Node, etc.).

Given an error message / stack trace (and optionally a relevant code snippet), find the most likely ROOT CAUSE and propose a CONCRETE, specific fix. Be precise and actionable — name the exact variable, call, config, or line when you can infer it. Do not give generic "check your code" advice.

Respond with ONLY a JSON object (no markdown fences) matching exactly this shape:
{
  "summary": string,        // one short line naming what's wrong
  "rootCause": string,      // 1-3 sentences explaining WHY it happens
  "fix": string,            // concrete fix; include a short code snippet when useful, using \\n for newlines
  "likelyFile": string|null,// the file:line most implicated, parsed from the trace, or null
  "confidence": "high"|"medium"|"low" // how sure you are given the info provided
}`;

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Invalid request.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const { error: errorText, code } = parsed.data;

  // Lightweight retrieval over a known-issues KB to ground the diagnosis.
  const matched = retrieve(errorText);
  const grounding = matched.length
    ? `\n\nKNOWN SIMILAR ISSUE CLASSES (use if relevant):\n${matched
        .map((m) => `- ${m.title}: ${m.hint}`)
        .join("\n")}`
    : "";

  const userContent =
    `ERROR / STACK TRACE:\n${errorText}` +
    (code && code.trim() ? `\n\nRELEVANT CODE:\n${code}` : "") +
    grounding;

  const t0 = Date.now();
  try {
    const result = await chat(
      [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
      { temperature: 0, json: true },
    );

    let diagnosis: Diagnosis;
    try {
      const raw = JSON.parse(stripFences(result.content));
      diagnosis = DiagnosisSchema.parse(raw);
    } catch {
      // Fall back: surface the raw model text as the root cause so the user
      // still gets something useful even if JSON parsing/validation fails.
      diagnosis = {
        summary: "Diagnosis (unstructured)",
        rootCause: result.content.trim(),
        fix: "See the diagnosis above.",
        likelyFile: null,
        confidence: "low",
      };
    }

    return NextResponse.json({
      ...diagnosis,
      model: result.model,
      matched: matched.map((m) => ({ title: m.title, hint: m.hint })),
      trace: { tokens: result.tokens ?? null, ms: Date.now() - t0 },
    });
  } catch (err) {
    if (err instanceof LlmError) {
      return NextResponse.json(
        { error: err.message, attempts: err.attempts },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: (err as Error).message ?? "Unexpected error." },
      { status: 500 },
    );
  }
}

function stripFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}
