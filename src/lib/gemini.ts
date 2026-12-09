import {
  GenerateContentConfig,
  GenerateContentResponse,
  GoogleGenAI,
  Schema,
  ThinkingConfig,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { scoreToCefr } from "./tcf-rubric";
import { TcfEvaluation } from "./types";

export const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const FALLBACK_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.8-flash"] as const;
const RETRY_BACKOFF_MS = [800, 1600, 2500] as const;

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class GeminiTransientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GeminiTransientError";
    this.status = status;
  }
}

export function getGeminiClient(): { ai: GoogleGenAI; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new GeminiConfigError(
      "GEMINI_API_KEY manquante ou non configurée dans .env.local. Ajoutez votre clé API Google Gemini puis redémarrez le serveur."
    );
  }
  const model = process.env.GEMINI_MODEL?.trim() || PRIMARY_GEMINI_MODEL;
  return { ai: new GoogleGenAI({ apiKey }), model };
}

function getErrorStatusCode(error: unknown): number | null {
  if (error instanceof GeminiTransientError) return error.status;
  if (typeof error === "object" && error !== null) {
    const maybeStatus = (error as { status?: unknown; code?: unknown }).status;
    if (typeof maybeStatus === "number") return maybeStatus;
    const maybeCode = (error as { code?: unknown }).code;
    if (typeof maybeCode === "number") return maybeCode;
  }
  const msg = error instanceof Error ? error.message : String(error ?? "");
  if (/\b503\b|UNAVAILABLE|high demand|overloaded/i.test(msg)) return 503;
  if (/\b429\b|RESOURCE_EXHAUSTED|rate limit|quota/i.test(msg)) return 429;
  return null;
}

function isRetryableStatus(status: number | null): status is 503 | 429 {
  return status === 503 || status === 429;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveThinkingConfig(
  modelName: string,
  minimalThinking: boolean,
  baseThinkingConfig?: ThinkingConfig
): ThinkingConfig | undefined {
  if (!minimalThinking) return baseThinkingConfig;
  // Gemini 2.5 models use thinkingBudget: 0; Gemini 3.x+ models use thinkingLevel: MINIMAL.
  if (/gemini-2\.5/i.test(modelName)) {
    return { ...baseThinkingConfig, thinkingBudget: 0 };
  }
  return { ...baseThinkingConfig, thinkingLevel: ThinkingLevel.MINIMAL };
}

export interface GenerateWithRetryParams {
  contents: string;
  config?: GenerateContentConfig;
  minimalThinking?: boolean;
  model?: string;
}

/**
 * Calls Gemini with automatic retry (800ms, 1600ms, 2500ms) on 503/429 errors
 * and automatic model fallback if the primary model remains unavailable.
 */
export async function generateWithRetry({
  contents,
  config,
  minimalThinking = false,
  model: preferredModel,
}: GenerateWithRetryParams): Promise<GenerateContentResponse> {
  const { ai, model: defaultModel } = getGeminiClient();
  const primary = preferredModel || defaultModel;
  const candidateModels = [
    primary,
    ...FALLBACK_GEMINI_MODELS.filter((m) => m !== primary),
  ];

  let lastError: unknown;

  for (let modelIdx = 0; modelIdx < candidateModels.length; modelIdx++) {
    const currentModel = candidateModels[modelIdx];
    const isPrimary = modelIdx === 0;
    const maxRetries = isPrimary ? RETRY_BACKOFF_MS.length : 1;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const thinkingConfig = resolveThinkingConfig(
          currentModel,
          minimalThinking,
          config?.thinkingConfig
        );
        const mergedConfig: GenerateContentConfig | undefined =
          config || thinkingConfig
            ? {
                ...config,
                ...(thinkingConfig ? { thinkingConfig } : {}),
              }
            : undefined;

        return await ai.models.generateContent({
          model: currentModel,
          contents,
          config: mergedConfig,
        });
      } catch (error) {
        lastError = error;
        const status = getErrorStatusCode(error);
        if (!isRetryableStatus(status)) {
          throw error;
        }
        if (attempt < maxRetries) {
          const delayMs = RETRY_BACKOFF_MS[attempt] ?? 2500;
          await sleep(delayMs);
          continue;
        }
      }
    }
  }

  const finalStatus = getErrorStatusCode(lastError);
  if (isRetryableStatus(finalStatus)) {
    throw new GeminiTransientError(
      "Serveur occupé, nouvelle tentative...",
      finalStatus
    );
  }
  throw lastError;
}

const CRITERION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.NUMBER, description: "Score out of 5 (e.g., 3.5 or 4)" },
    max_score: { type: Type.NUMBER, description: "Always 5" },
    comment: { type: Type.STRING, description: "Concise actionable critique in English/French" },
  },
  required: ["score", "max_score", "comment"],
};

export const TCF_EVALUATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    score_out_of_20: {
      type: Type.NUMBER,
      description: "Official TCF score from 0 to 20 (B1=6-9, B2=10-13, C1=14-16, C2=17-20)",
    },
    cefr_level: {
      type: Type.STRING,
      enum: ["A1", "A2", "B1", "B2", "C1", "C2"],
    },
    criteria_breakdown: {
      type: Type.OBJECT,
      properties: {
        task_fulfillment: CRITERION_SCHEMA,
        coherence_structure: CRITERION_SCHEMA,
        lexical_range: CRITERION_SCHEMA,
        morphosyntax: CRITERION_SCHEMA,
      },
      required: ["task_fulfillment", "coherence_structure", "lexical_range", "morphosyntax"],
    },
    grammar_errors: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          original_phrase: { type: Type.STRING },
          corrected_phrase: { type: Type.STRING },
          rule_explanation: { type: Type.STRING },
        },
        required: ["original_phrase", "corrected_phrase", "rule_explanation"],
      },
    },
    c1_connectors_used: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    missing_c1_opportunities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    c1_model_rewrite: {
      type: Type.STRING,
      description:
        "A realistic C1-level rewrite (14-16/20) of the student's exact ideas, strictly respecting any target word count window and flawless French spelling/elisions",
    },
  },
  required: [
    "score_out_of_20",
    "cefr_level",
    "criteria_breakdown",
    "grammar_errors",
    "c1_connectors_used",
    "missing_c1_opportunities",
    "c1_model_rewrite",
  ],
};

export const FEI_EXAMINER_SYSTEM_PROMPT = `You are a certified senior France Éducation International (FEI) TCF examiner specializing in C1-level assessment (target: 14+/20).
Grade strictly using the official TCF 0-20 rubric:
- 0-5: A1/A2
- 6-9: B1 (basic functional French, simple connectors, frequent morphosyntactic errors)
- 10-13: B2 (clear argument, some complex structures, occasional register or grammar slips)
- 14-16: C1 (nuanced argumentation, varied idiomatic lexis, accurate subjunctive/conditionnel/pronouns, sophisticated connectors like "en revanche", "bien que + subj.", "dans la mesure où", "dès lors", "néanmoins")
- 17-20: C2 (near-native mastery, effortless precision and rhetorical elegance)

Criteria (5 points each, summing to 20):
1. task_fulfillment: Respect of word count/time, register, all prompt requirements addressed.
2. coherence_structure: Logical progression, paragraphing/oral signposting, effective C1 discourse markers.
3. lexical_range: Precision, collocations, avoidance of repetition, register appropriateness.
4. morphosyntax: Tense/mood mastery (subjonctif, conditionnel, concordance), agreements, relative pronouns (dont, auquel, lequel).

In grammar_errors, extract every real grammatical, lexical, spelling, or register error from the student's actual text/transcript (or an empty array if spotless).
In c1_connectors_used, list the French discourse connectors the student actually used well.
In missing_c1_opportunities, give 3-5 concrete missed opportunities quoting where the student used basic phrasing (e.g., "mais", "parce que", "il faut") and suggesting the exact C1 upgrade.
In c1_model_rewrite, rewrite the student's EXACT submission (preserving their arguments and meaning) elevated to authentic C1 (15/20) French. Demonstrate genuine C1 structures (subjonctif, conditionnel, gérondif) and C1 connectors. Before returning JSON, carefully verify exact word count against any required target range and double-check French spelling, accents, agreements, and elisions (never produce broken elisions like "Je t' prie" — write "Je vous prie" or "Je te prie").`;

export function normalizeEvaluation(raw: TcfEvaluation): TcfEvaluation {
  const clampedScore = Math.max(0, Math.min(20, Math.round(Number(raw.score_out_of_20) * 10) / 10));
  return {
    ...raw,
    score_out_of_20: clampedScore,
    cefr_level: scoreToCefr(clampedScore),
    criteria_breakdown: {
      task_fulfillment: {
        ...raw.criteria_breakdown.task_fulfillment,
        max_score: 5,
      },
      coherence_structure: {
        ...raw.criteria_breakdown.coherence_structure,
        max_score: 5,
      },
      lexical_range: {
        ...raw.criteria_breakdown.lexical_range,
        max_score: 5,
      },
      morphosyntax: {
        ...raw.criteria_breakdown.morphosyntax,
        max_score: 5,
      },
    },
    grammar_errors: Array.isArray(raw.grammar_errors) ? raw.grammar_errors : [],
    c1_connectors_used: Array.isArray(raw.c1_connectors_used) ? raw.c1_connectors_used : [],
    missing_c1_opportunities: Array.isArray(raw.missing_c1_opportunities)
      ? raw.missing_c1_opportunities
      : [],
    c1_model_rewrite: raw.c1_model_rewrite || "",
  };
}

export function extractApiError(error: unknown): { message: string; status: number } {
  if (error instanceof GeminiConfigError) {
    return { message: error.message, status: 400 };
  }
  const transientStatus = getErrorStatusCode(error);
  if (isRetryableStatus(transientStatus)) {
    return {
      message: "Serveur occupé, nouvelle tentative...",
      status: transientStatus,
    };
  }
  const rawMsg = error instanceof Error ? error.message : "Erreur serveur Gemini inattendue.";
  try {
    const parsed = JSON.parse(rawMsg) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return { message: parsed.error.message, status: 500 };
    }
  } catch {
    // not JSON
  }
  return { message: rawMsg, status: 500 };
}
