import { Schema, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { extractApiError, generateWithRetry } from "@/lib/gemini";
import { ORAL_TASK_CONFIGS } from "@/lib/tcf-rubric";
import { pickRandomTheme } from "@/lib/themes";
import { OralPrompt, OralTaskId } from "@/lib/types";

export const preferredRegion = "auto";

const ORAL_PROMPT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    scenario: { type: Type.STRING },
    examinerOpening: {
      type: Type.STRING,
      description: "First natural spoken French line from the examiner/interlocutor",
    },
    roleplayPersona: {
      type: Type.STRING,
      description: "For Tâche 2 only: persona & skeptical stance",
    },
    debateStatement: {
      type: Type.STRING,
      description: "For Tâche 3 only: the exact abstract debate question",
    },
    topicPool: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "For Tâche 1 only: 5 varied personal interview topics to pivot across",
    },
  },
  required: ["title", "scenario", "examinerOpening"],
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { task?: OralTaskId; recentTopics?: string[] };
    const task: OralTaskId = body.task || "tache1";
    const recentTopics = body.recentTopics || [];
    const theme = pickRandomTheme(recentTopics);
    const themeDirective = `Mandatory Theme Category: "${theme.category}"
Specific Sub-Angle to explore: "${theme.subAngle}"
Build this oral session around this exact theme category and sub-angle so it is completely distinct from prior sessions.`;
    const avoidClause =
      recentTopics.length > 0
        ? `\nAvoid repeating these recent themes/topics: ${recentTopics.slice(0, 8).join(", ")}.`
        : "";

    let instruction = "";
    if (task === "tache1") {
      instruction = `Create a realistic TCF Expression Orale Tâche 1 (Entretien dirigé, 2 minutes, no prep) scenario in French.
${themeDirective}
- scenario: brief instruction telling the student they will have a rapid-fire 2-minute interview starting with "${theme.subAngle}" and branching into personal life, studies/work, and current habits.
- examinerOpening: warm, natural French examiner greeting + first direct personal question anchored in "${theme.subAngle}" (1-2 sentences, ready to speak aloud).
- topicPool: 5 distinct follow-up personal topics (different from each other, covering daily life, work/studies, city/housing, culture/hobbies, future projects).`;
    } else if (task === "tache2") {
      instruction = `Create a realistic TCF Expression Orale Tâche 2 (Exercice en interaction, 2 min prep + 3.5 min speaking) roleplay scenario in French.
${themeDirective}
Design an engaging real-life negotiation/persuasion scenario directly rooted in this theme and sub-angle (e.g., persuading a skeptical interlocutor, negotiating practical arrangements, or defending a concrete proposal).
- scenario: clear situation description & candidate's goal (in French).
- roleplayPersona: name, role, and specific skeptical objections the AI will raise.
- examinerOpening: the skeptical French interlocutor's opening remark inviting the candidate to start negotiating (1-2 sentences, natural spoken French).`;
    } else {
      instruction = `Create a realistic TCF Expression Orale Tâche 3 (Expression d'un point de vue, 4.5 minutes, no prep) abstract debate prompt in French suitable for C1 level.
${themeDirective}
Base the abstract societal debate question directly on this theme category and sub-angle.
- scenario: brief instruction explaining the candidate has 4 min 30 to present a structured C1 argument (Accroche/Problématique -> Thèse -> Antithèse -> Synthèse).
- debateStatement: a provocative, thought-provoking French question on "${theme.subAngle}".
- examinerOpening: the examiner reading the debate question aloud and inviting the candidate to begin (1-2 concise sentences).`;
    }

    const response = await generateWithRetry({
      contents: `${instruction}${avoidClause}`,
      minimalThinking: true,
      config: {
        temperature: 0.9,
        maxOutputTokens: 550,
        responseMimeType: "application/json",
        responseSchema: ORAL_PROMPT_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as Omit<
      OralPrompt,
      "task" | "prepSeconds" | "speakSeconds"
    >;
    const cfg = ORAL_TASK_CONFIGS[task];
    const prompt: OralPrompt = {
      ...parsed,
      task,
      prepSeconds: cfg.prepSeconds,
      speakSeconds: cfg.speakSeconds,
    };

    return NextResponse.json({
      prompt,
      theme: `${theme.category}: ${theme.subAngle}`,
    });
  } catch (error) {
    const { message, status } = extractApiError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
