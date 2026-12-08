import { Schema, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { extractApiError, getGeminiClient } from "@/lib/gemini";
import {
  countFrenchSentences,
  countFrenchWords,
  ECRIT_TASK_CONFIGS,
} from "@/lib/tcf-rubric";
import { CoachHint, EcritPrompt } from "@/lib/types";

const COACH_HINT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    next_step_idea: {
      type: Type.STRING,
      description:
        "1 concise sentence telling the candidate what structural element to write next based on their current progress.",
    },
    tailored_c1_phrases: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Exactly 3 French C1 sentence starters or connectors tailored specifically to the prompt topic and current paragraph.",
    },
    live_quick_fix: {
      type: Type.STRING,
      description:
        "If the student wrote at least 2 sentences, 1 concise grammar fix or B1-to-C1 vocabulary upgrade on their latest sentence without rewriting the essay. Otherwise empty string.",
    },
  },
  required: ["next_step_idea", "tailored_c1_phrases", "live_quick_fix"],
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      prompt?: EcritPrompt;
      draftText?: string;
    };

    if (!body.prompt || !body.prompt.instruction) {
      return NextResponse.json(
        { error: "Le sujet d'écriture est requis pour obtenir un conseil." },
        { status: 400 }
      );
    }

    const draftText = typeof body.draftText === "string" ? body.draftText.trim() : "";
    const wordCount = countFrenchWords(draftText);
    const sentenceCount = countFrenchSentences(draftText);
    const cfg = ECRIT_TASK_CONFIGS[body.prompt.task] || ECRIT_TASK_CONFIGS.tache1;

    const docsBlock =
      body.prompt.documents && body.prompt.documents.length > 0
        ? `\nDocuments:\n${body.prompt.documents
            .map((d) => `- ${d.label} (${d.author}): "${d.text}"`)
            .join("\n")}`
        : "";

    const { ai, model } = getGeminiClient();

    const response = await ai.models.generateContent({
      model,
      contents: `You are a supportive, sharp France Éducation International (FEI) TCF C1 writing coach.
Help the candidate move forward WITHOUT writing the essay for them.

Task: ${cfg.label} (Target: ${cfg.minWords}–${cfg.maxWords} words)
Prompt Title: ${body.prompt.title}
Context: ${body.prompt.context}
Instruction: ${body.prompt.instruction}${docsBlock}

Candidate's current draft (${wordCount} words, ${sentenceCount} sentence(s)):
${draftText || "(Vide — le candidat n'a pas encore commencé.)"}

Return JSON with:
1. next_step_idea: Exactly 1 clear sentence advising what structural element to write next (e.g., open with register-appropriate salutation, summarize Document 2 before giving your stance, introduce your Antithèse / counter-argument, add a nuanced synthesis).
2. tailored_c1_phrases: Exactly 3 exact French sentence starters or C1 connectors (e.g., "Bien que + subjonctif", "Force est de constater que...", "En revanche...") adapted directly to this exact topic so the candidate can weave them into their next sentences.
3. live_quick_fix: ${
        sentenceCount >= 2
          ? "The candidate has written at least 2 sentences. Inspect ONLY their latest sentence and point out 1 specific grammar correction OR 1 B1-to-C1 vocabulary upgrade (quote the short phrase and show the C1 fix). Do NOT rewrite the whole essay."
          : 'The candidate has written fewer than 2 sentences. Return "" (empty string).'
      }`,
      config: {
        temperature: 0.55,
        responseMimeType: "application/json",
        responseSchema: COACH_HINT_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as Partial<CoachHint>;

    const phrases = Array.isArray(parsed.tailored_c1_phrases)
      ? parsed.tailored_c1_phrases
          .map((p) => (typeof p === "string" ? p.trim() : ""))
          .filter(Boolean)
          .slice(0, 3)
      : [];

    const hint: CoachHint = {
      next_step_idea:
        parsed.next_step_idea?.trim() ||
        "Structurez votre prochaine phrase autour d'un argument précis appuyé par un connecteur logique C1.",
      tailored_c1_phrases:
        phrases.length > 0
          ? phrases
          : [
              "Force est de constater que...",
              "Bien que cet aspect soit important (+ subjonctif)...",
              "En revanche, il convient de nuancer...",
            ],
      live_quick_fix:
        sentenceCount >= 2 && parsed.live_quick_fix?.trim()
          ? parsed.live_quick_fix.trim()
          : null,
    };

    return NextResponse.json({ hint, sentenceCount });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
