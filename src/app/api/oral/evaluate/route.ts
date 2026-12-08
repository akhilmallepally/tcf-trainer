import { NextResponse } from "next/server";
import {
  extractApiError,
  FEI_EXAMINER_SYSTEM_PROMPT,
  getGeminiClient,
  normalizeEvaluation,
  TCF_EVALUATION_SCHEMA,
} from "@/lib/gemini";
import { ORAL_TASK_CONFIGS } from "@/lib/tcf-rubric";
import { OralPrompt, OralTaskId, OralTurnMessage, TcfEvaluation } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      task: OralTaskId;
      prompt: OralPrompt;
      transcript: OralTurnMessage[];
      elapsedSeconds: number;
    };

    const { ai, model } = getGeminiClient();
    const cfg = ORAL_TASK_CONFIGS[body.task];

    const studentUtterances = (body.transcript || []).filter((m) => m.speaker === "student");
    const formattedTranscript = (body.transcript || [])
      .map((m) => `[${m.speaker === "examiner" ? "Examinateur" : "Candidat"}] ${m.text}`)
      .join("\n");

    const promptText = `Evaluate this TCF Expression Orale (${cfg.label}) session using the official FEI 0–20 rubric.
Note: This transcript comes from live French speech recognition (so ignore minor punctuation omissions inherent to STT, and focus on spoken grammar, register, fluency/coherence, lexical range, connectors, and task fulfillment).
If the candidate spoke very little or left the transcript blank, score honestly low (0–5) and provide constructive C1 guidance.

Scenario: ${body.prompt.title} — ${body.prompt.scenario}
${body.prompt.debateStatement ? `Debate Question: ${body.prompt.debateStatement}` : ""}
Duration completed: ${body.elapsedSeconds}s / ${cfg.speakSeconds}s
Student turns count: ${studentUtterances.length}

Full Transcript:
${formattedTranscript || "(Aucune prise de parole enregistrée)"}`;

    const response = await ai.models.generateContent({
      model,
      contents: promptText,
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
