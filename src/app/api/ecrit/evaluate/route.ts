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

    const userPrompt = isFullExam
      ? `Evaluate this complete TCF Expression Écrite Full Exam (Tâche 1 + Tâche 2 + Tâche 3).
Note: Penalize task_fulfillment appropriately if any task is outside its word window or blank.
Provide one holistic official FEI 0–20 evaluation covering all 3 tasks together, listing concrete grammar errors across the 3 tasks, C1 connectors used, missing C1 opportunities, and a unified C1 model rewrite section covering each task clearly labeled (Tâche 1, Tâche 2, Tâche 3).

${formattedSections}`
      : `Evaluate this TCF Expression Écrite submission strictly against the FEI C1 rubric.
Pay close attention to whether the student stayed within the required ${
          ECRIT_TASK_CONFIGS[submissions[0].task].minWords
        }–${ECRIT_TASK_CONFIGS[submissions[0].task].maxWords} word window.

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

    return NextResponse.json({ evaluation });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
