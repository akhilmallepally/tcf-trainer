import { Schema, Type } from "@google/genai";
import { NextResponse } from "next/server";
import {
  extractApiError,
  FEI_EXAMINER_SYSTEM_PROMPT,
  getGeminiClient,
  normalizeEvaluation,
  TCF_EVALUATION_SCHEMA,
} from "@/lib/gemini";
import { countFrenchWords, ECRIT_TASK_CONFIGS } from "@/lib/tcf-rubric";
import { EcritPrompt, EcritTaskId, TcfEvaluation } from "@/lib/types";

interface SubmissionItem {
  task: EcritTaskId;
  prompt: EcritPrompt;
  responseText: string;
}

const REWRITE_ADJUST_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    c1_model_rewrite: {
      type: Type.STRING,
      description: "Adjusted C1 French rewrite strictly within the target word range",
    },
  },
  required: ["c1_model_rewrite"],
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      submissions?: SubmissionItem[];
    };
    const submissions = body.submissions || [];

    if (submissions.length === 0) {
      return NextResponse.json({ error: "Aucune copie soumise." }, { status: 400 });
    }

    const { ai, model } = getGeminiClient();

    const formattedSections = submissions
      .map((item) => {
        const cfg = ECRIT_TASK_CONFIGS[item.task];
        const wordCount = countFrenchWords(item.responseText);
        const docsText = item.prompt.documents?.length
          ? `\nDocuments:\n${item.prompt.documents
              .map((d) => `- ${d.label} (${d.author}): ${d.text}`)
              .join("\n")}`
          : "";

        return `=== ${cfg.label} ===
Allowed word window: ${cfg.minWords}–${cfg.maxWords} words.
Student's actual word count: ${wordCount} words.
Prompt Title: ${item.prompt.title}
Context: ${item.prompt.context}
Instruction: ${item.prompt.instruction}${docsText}

Student's Response:
${item.responseText.trim() || "(Copie vide / aucune réponse rédigée)"}`;
      })
      .join("\n\n");

    const isFullExam = submissions.length > 1;
    const singleCfg = ECRIT_TASK_CONFIGS[submissions[0].task];

    const userPrompt = isFullExam
      ? `Evaluate this complete TCF Expression Écrite Full Exam (Tâche 1 + Tâche 2 + Tâche 3).
Note: Penalize task_fulfillment appropriately if any task is outside its word window or blank.
Provide one holistic official FEI 0–20 evaluation covering all 3 tasks together, listing concrete grammar errors across the 3 tasks, C1 connectors used, missing C1 opportunities, and a unified c1_model_rewrite section covering each task clearly labeled (Tâche 1, Tâche 2, Tâche 3).
Strict c1_model_rewrite sweet-spot targets (per task body, never under the minimum and never over the maximum):
- Tâche 1: ${ECRIT_TASK_CONFIGS.tache1.c1RewriteMinWords} to ${ECRIT_TASK_CONFIGS.tache1.c1RewriteMaxWords} words (official range ${ECRIT_TASK_CONFIGS.tache1.minWords}–${ECRIT_TASK_CONFIGS.tache1.maxWords})
- Tâche 2: ${ECRIT_TASK_CONFIGS.tache2.c1RewriteMinWords} to ${ECRIT_TASK_CONFIGS.tache2.c1RewriteMaxWords} words (official range ${ECRIT_TASK_CONFIGS.tache2.minWords}–${ECRIT_TASK_CONFIGS.tache2.maxWords})
- Tâche 3: ${ECRIT_TASK_CONFIGS.tache3.c1RewriteMinWords} to ${ECRIT_TASK_CONFIGS.tache3.c1RewriteMaxWords} words (official range ${ECRIT_TASK_CONFIGS.tache3.minWords}–${ECRIT_TASK_CONFIGS.tache3.maxWords})
Verify exact word counts and flawless French spelling/elisions (no typos like "Je t' prie") while demonstrating authentic C1 structures (subjonctif, conditionnel, gérondif) and connectors before returning JSON.

${formattedSections}`
      : `Evaluate this TCF Expression Écrite submission strictly against the FEI C1 rubric.
Pay close attention to whether the student stayed within the required ${singleCfg.minWords}–${singleCfg.maxWords} word window.

CRITICAL REQUIREMENT FOR c1_model_rewrite:
- Your c1_model_rewrite MUST strictly contain between ${singleCfg.c1RewriteMinWords} and ${singleCfg.c1RewriteMaxWords} French words (official range ${singleCfg.minWords}–${singleCfg.maxWords} — NEVER under ${singleCfg.c1RewriteMinWords} words and NEVER over ${singleCfg.c1RewriteMaxWords} words).
- Before returning JSON, count every space-delimited word in your c1_model_rewrite to verify it lands strictly inside ${singleCfg.c1RewriteMinWords}–${singleCfg.c1RewriteMaxWords} words.
- Verify flawless French spelling, accents, and elisions (never write typos like "Je t' prie") while demonstrating authentic C1 structures (subjonctif, conditionnel, gérondif) and connectors.

${formattedSections}`;

    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: FEI_EXAMINER_SYSTEM_PROMPT,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: TCF_EVALUATION_SCHEMA,
      },
    });

    const rawEval = JSON.parse(response.text || "{}") as TcfEvaluation;
    const evaluation = normalizeEvaluation(rawEval);

    // If a single-task c1_model_rewrite falls outside its strict C1 sweet spot, run one length-alignment pass
    if (!isFullExam && evaluation.c1_model_rewrite) {
      const currentRewriteWords = countFrenchWords(evaluation.c1_model_rewrite);
      if (
        currentRewriteWords < singleCfg.c1RewriteMinWords ||
        currentRewriteWords > singleCfg.c1RewriteMaxWords
      ) {
        const adjustResponse = await ai.models.generateContent({
          model,
          contents: `Adjust ONLY the length of the following French C1 model rewrite for ${singleCfg.label} so its space-delimited word count is STRICTLY between ${singleCfg.c1RewriteMinWords} and ${singleCfg.c1RewriteMaxWords} words (currently ${currentRewriteWords} words — never under ${singleCfg.c1RewriteMinWords}, never over ${singleCfg.c1RewriteMaxWords}).
Keep the exact same core ideas, authentic C1 structures (subjonctif, conditionnel, gérondif) and connectors, and verify flawless French spelling and elisions (no typos like "Je t' prie").

Current rewrite (${currentRewriteWords} words):
${evaluation.c1_model_rewrite}`,
          config: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: REWRITE_ADJUST_SCHEMA,
          },
        });
        const adjusted = JSON.parse(adjustResponse.text || "{}") as {
          c1_model_rewrite?: string;
        };
        if (adjusted.c1_model_rewrite?.trim()) {
          const adjustedCount = countFrenchWords(adjusted.c1_model_rewrite);
          const originalDistance = Math.min(
            Math.abs(currentRewriteWords - singleCfg.c1RewriteMinWords),
            Math.abs(currentRewriteWords - singleCfg.c1RewriteMaxWords)
          );
          const adjustedInRange =
            adjustedCount >= singleCfg.c1RewriteMinWords &&
            adjustedCount <= singleCfg.c1RewriteMaxWords;
          const adjustedDistance = Math.min(
            Math.abs(adjustedCount - singleCfg.c1RewriteMinWords),
            Math.abs(adjustedCount - singleCfg.c1RewriteMaxWords)
          );
          if (adjustedInRange || adjustedDistance < originalDistance) {
            evaluation.c1_model_rewrite = adjusted.c1_model_rewrite.trim();
          }
        }
      }
    }

    return NextResponse.json({ evaluation });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
