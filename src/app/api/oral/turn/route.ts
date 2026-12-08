import { Schema, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { extractApiError, getGeminiClient } from "@/lib/gemini";
import { OralPrompt, OralTaskId, OralTurnMessage } from "@/lib/types";

const TURN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    examinerReply: {
      type: Type.STRING,
      description: "Concise natural spoken French response (1-3 sentences max)",
    },
    topicPivot: {
      type: Type.BOOLEAN,
      description: "True when switching to a brand-new interview topic in Tâche 1",
    },
  },
  required: ["examinerReply", "topicPivot"],
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      task: OralTaskId;
      prompt: OralPrompt;
      history: OralTurnMessage[];
      studentMessage: string;
      elapsedSeconds: number;
      forceTopicPivot?: boolean;
    };

    const { ai, model } = getGeminiClient();

    const transcriptText = (body.history || [])
      .map((m) => `${m.speaker === "examiner" ? "Examinateur" : "Candidat"}: ${m.text}`)
      .join("\n");

    let roleDirective = "";
    if (body.task === "tache1") {
      const topics = body.prompt.topicPool?.join(", ") || "travail, loisirs, logement, projets, culture";
      roleDirective = `You are a TCF Expression Orale Tâche 1 examiner conducting a brisk 2-minute interview.
${
  body.forceTopicPivot
    ? `IMPORTANT: 20–30 seconds have elapsed on the current topic! Briefly acknowledge the candidate's last point in max 5 words and IMMEDIATELY pivot to a DIFFERENT personal topic from [${topics}] not yet covered.`
    : `React naturally in 1 sentence and ask a concise follow-up question OR pivot if the candidate already gave a full answer.`
}
Keep your reply under 35 words so it sounds natural when read aloud by French TTS.`;
    } else if (body.task === "tache2") {
      roleDirective = `You are playing the skeptical French interlocutor in a TCF Tâche 2 roleplay:
Persona: ${body.prompt.roleplayPersona || "Interlocuteur sceptique"}
Scenario: ${body.prompt.scenario}
Push back realistically against the candidate's arguments with concrete objections, constraints, or counter-questions. Do not give in easily! Keep replies natural, idiomatic French, 1–3 sentences (max 50 words) for TTS.`;
    } else {
      roleDirective = `You are a TCF Tâche 3 examiner listening to an abstract C1 monologue on: "${
        body.prompt.debateStatement || body.prompt.scenario
      }".
Acknowledge the candidate's point concisely and pose one probing C1 counter-argument or invitation to continue/nuance (1–2 sentences, max 40 words).`;
    }

    const response = await ai.models.generateContent({
      model,
      contents: `${roleDirective}

Elapsed time: ${body.elapsedSeconds}s
Conversation so far:
${transcriptText}
Candidat (just said): ${body.studentMessage}`,
      config: {
        temperature: 0.75,
        responseMimeType: "application/json",
        responseSchema: TURN_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as {
      examinerReply: string;
      topicPivot: boolean;
    };

    return NextResponse.json({
      examinerReply: parsed.examinerReply || "Très bien, pouvez-vous préciser votre pensée ?",
      topicPivot: Boolean(parsed.topicPivot || body.forceTopicPivot),
    });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
