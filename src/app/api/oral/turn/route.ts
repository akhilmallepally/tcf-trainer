import { Schema, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { extractApiError, getGeminiClient } from "@/lib/gemini";
import { OralPrompt, OralTaskId, OralTurnMessage, SimulationMode } from "@/lib/types";

const BASE_TURN_PROPERTIES = {
  examinerReply: {
    type: Type.STRING,
    description: "Concise natural spoken French response (1-3 sentences max)",
  },
  topicPivot: {
    type: Type.BOOLEAN,
    description: "True when switching to a brand-new interview topic in Tâche 1",
  },
};

const TURN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: BASE_TURN_PROPERTIES,
  required: ["examinerReply", "topicPivot"],
};

const GUIDED_TURN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    ...BASE_TURN_PROPERTIES,
    coach_upgrade: {
      type: Type.STRING,
      description:
        "1-line C1 phrasing upgrade showing how a C1 speaker would phrase the candidate's last point more naturally or idiomatically (e.g., \"You said: 'je suis pas d'accord' → C1 upgrade: 'Je partage difficilement ce point de vue'\").",
    },
  },
  required: ["examinerReply", "topicPivot", "coach_upgrade"],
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
      mode?: SimulationMode;
    };

    const isGuided = body.mode === "guided";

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

    const coachInstruction = isGuided
      ? `\n\nIn addition, provide coach_upgrade: a single concise 1-line tip showing how a C1 speaker would rephrase the candidate's last spoken point more naturally, idiomatically, or with a stronger C1 connector/grammar (format: "You said: '<short quote>' → C1 upgrade: '<natural C1 phrasing>'"). Keep it to 1 line.`
      : "";

    const response = await ai.models.generateContent({
      model,
      contents: `${roleDirective}${coachInstruction}

Elapsed time: ${body.elapsedSeconds}s
Conversation so far:
${transcriptText}
Candidat (just said): ${body.studentMessage}`,
      config: {
        temperature: 0.75,
        responseMimeType: "application/json",
        responseSchema: isGuided ? GUIDED_TURN_SCHEMA : TURN_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as {
      examinerReply: string;
      topicPivot: boolean;
      coach_upgrade?: string;
    };

    return NextResponse.json({
      examinerReply: parsed.examinerReply || "Très bien, pouvez-vous préciser votre pensée ?",
      topicPivot: Boolean(parsed.topicPivot || body.forceTopicPivot),
      ...(isGuided && parsed.coach_upgrade?.trim()
        ? { coach_upgrade: parsed.coach_upgrade.trim() }
        : {}),
    });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
