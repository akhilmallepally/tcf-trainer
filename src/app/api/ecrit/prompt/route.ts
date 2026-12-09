import { Schema, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { extractApiError, generateWithRetry } from "@/lib/gemini";
import { ECRIT_TASK_CONFIGS } from "@/lib/tcf-rubric";
import { pickRandomTheme, SelectedTheme } from "@/lib/themes";
import { EcritMode, EcritPrompt, EcritTaskId } from "@/lib/types";

export const preferredRegion = "auto";

const SINGLE_PROMPT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    task: { type: Type.STRING, enum: ["tache1", "tache2", "tache3"] },
    title: { type: Type.STRING },
    context: { type: Type.STRING },
    instruction: { type: Type.STRING },
    documents: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          author: { type: Type.STRING },
          text: { type: Type.STRING },
        },
        required: ["label", "author", "text"],
      },
    },
  },
  required: ["task", "title", "context", "instruction"],
};

const FULL_EXAM_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    prompts: {
      type: Type.ARRAY,
      items: SINGLE_PROMPT_SCHEMA,
    },
  },
  required: ["prompts"],
};

function buildPromptInstruction(task: EcritTaskId, theme: SelectedTheme): string {
  const themeDirective = `Mandatory Theme Category: "${theme.category}"
Specific Sub-Angle to focus on: "${theme.subAngle}"
Build the entire prompt specifically around this theme category and sub-angle so it is fresh and distinct from prior sessions.`;

  if (task === "tache1") {
    return `Generate 1 fresh, realistic TCF Expression Écrite Tâche 1 prompt in French (60–120 words target).
${themeDirective}
Format: Writing a practical message, email, or note to a friend, colleague, landlord, or local association about an everyday situation related to this angle (inviting, apologizing, requesting info, organizing an event, explaining a change of plans). Set documents to an empty array.`;
  }
  if (task === "tache2") {
    return `Generate 1 fresh, realistic TCF Expression Écrite Tâche 2 prompt in French (120–150 words target).
${themeDirective}
Format: Writing an article, blog post, forum contribution, or letter to share a personal experience related to this angle and justify a viewpoint. Set documents to an empty array.`;
  }
  return `Generate 1 fresh, realistic TCF Expression Écrite Tâche 3 prompt in French (120–180 words target).
${themeDirective}
Format: Official TCF Tâche 3! Base the debated societal topic directly on this angle AND include exactly 2 short contrasting documents (Document 1 and Document 2, ~45-65 words each, written in natural journalistic French with realistic author names/roles) presenting two opposing viewpoints. The instruction must ask the candidate to summarize both viewpoints in their own words (approx. 40-60 words) and then give their own argued, nuanced position (approx. 80-120 words).`;
}

function hydratePrompt(raw: Omit<EcritPrompt, "minWords" | "maxWords" | "durationSeconds">): EcritPrompt {
  const cfg = ECRIT_TASK_CONFIGS[raw.task];
  return {
    ...raw,
    documents: raw.task === "tache3" ? raw.documents || [] : undefined,
    minWords: cfg.minWords,
    maxWords: cfg.maxWords,
    durationSeconds: cfg.durationSeconds,
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { mode?: EcritMode; recentTopics?: string[] };
    const mode: EcritMode = body.mode || "tache1";
    const recentTopics = body.recentTopics || [];
    const avoidClause =
      recentTopics.length > 0
        ? `\nAvoid repeating these recent topics/themes: ${recentTopics.slice(0, 8).join(", ")}.`
        : "";

    if (mode === "full_exam") {
      const usedCategories = new Set<string>();
      const t1Theme = pickRandomTheme(recentTopics, usedCategories);
      usedCategories.add(t1Theme.category);
      const t2Theme = pickRandomTheme(recentTopics, usedCategories);
      usedCategories.add(t2Theme.category);
      const t3Theme = pickRandomTheme(recentTopics, usedCategories);

      const response = await generateWithRetry({
        contents: `Generate a complete, cohesive 3-task TCF Expression Écrite exam (Tâche 1, Tâche 2, Tâche 3) with varied realistic contemporary French/Francophone themes.${avoidClause}
1) ${buildPromptInstruction("tache1", t1Theme)}
2) ${buildPromptInstruction("tache2", t2Theme)}
3) ${buildPromptInstruction("tache3", t3Theme)}
Return all 3 prompts in order: tache1, tache2, tache3.`,
        minimalThinking: true,
        config: {
          temperature: 0.9,
          maxOutputTokens: 1600,
          responseMimeType: "application/json",
          responseSchema: FULL_EXAM_SCHEMA,
        },
      });

      const parsed = JSON.parse(response.text || "{}") as {
        prompts?: Array<Omit<EcritPrompt, "minWords" | "maxWords" | "durationSeconds">>;
      };
      const prompts = (parsed.prompts || []).map(hydratePrompt);
      return NextResponse.json({
        prompts,
        themes: [t1Theme, t2Theme, t3Theme].map((t) => `${t.category}: ${t.subAngle}`),
      });
    }

    const theme = pickRandomTheme(recentTopics);
    const response = await generateWithRetry({
      contents: `${buildPromptInstruction(mode, theme)}${avoidClause}`,
      minimalThinking: true,
      config: {
        temperature: 0.9,
        maxOutputTokens: 700,
        responseMimeType: "application/json",
        responseSchema: SINGLE_PROMPT_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as Omit<
      EcritPrompt,
      "minWords" | "maxWords" | "durationSeconds"
    >;
    const hydrated = hydratePrompt({ ...parsed, task: mode });
    return NextResponse.json({
      prompts: [hydrated],
      themes: [`${theme.category}: ${theme.subAngle}`],
    });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
