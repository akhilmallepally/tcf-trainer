import { CefrLevel, EcritTaskId, OralTaskId } from "./types";

export interface EcritTaskConfig {
  id: EcritTaskId;
  label: string;
  shortLabel: string;
  minWords: number;
  maxWords: number;
  manualSubmitMinWords: number;
  c1RewriteMinWords: number;
  c1RewriteMaxWords: number;
  durationSeconds: number;
  description: string;
}

export const ECRIT_TASK_CONFIGS: Record<EcritTaskId, EcritTaskConfig> = {
  tache1: {
    id: "tache1",
    label: "Tâche 1 — Message / Courriel",
    shortLabel: "Tâche 1",
    minWords: 60,
    maxWords: 120,
    manualSubmitMinWords: 60,
    c1RewriteMinWords: 100,
    c1RewriteMaxWords: 115,
    durationSeconds: 12 * 60,
    description: "Rédiger un message informel ou semi-formel clair, structuré et adapté au destinataire.",
  },
  tache2: {
    id: "tache2",
    label: "Tâche 2 — Récit & Point de vue",
    shortLabel: "Tâche 2",
    minWords: 120,
    maxWords: 150,
    manualSubmitMinWords: 120,
    c1RewriteMinWords: 135,
    c1RewriteMaxWords: 148,
    durationSeconds: 18 * 60,
    description: "Raconter une expérience et justifier un avis avec des connecteurs logiques précis.",
  },
  tache3: {
    id: "tache3",
    label: "Tâche 3 — Synthèse & Argumentation",
    shortLabel: "Tâche 3",
    minWords: 120,
    maxWords: 180,
    manualSubmitMinWords: 150,
    c1RewriteMinWords: 165,
    c1RewriteMaxWords: 178,
    durationSeconds: 30 * 60,
    description: "Comparer deux points de vue opposés puis défendre une position nuancée de niveau C1.",
  },
};

export const FULL_EXAM_DURATION_SECONDS = 60 * 60;

export interface OralTaskConfig {
  id: OralTaskId;
  label: string;
  shortLabel: string;
  prepSeconds: number;
  speakSeconds: number;
  description: string;
}

export const ORAL_TASK_CONFIGS: Record<OralTaskId, OralTaskConfig> = {
  tache1: {
    id: "tache1",
    label: "Tâche 1 — Entretien dirigé",
    shortLabel: "Tâche 1",
    prepSeconds: 0,
    speakSeconds: 2 * 60,
    description: "2 min sans préparation : questions rapides avec changement de sujet toutes les 20–30 s.",
  },
  tache2: {
    id: "tache2",
    label: "Tâche 2 — Exercice en interaction",
    shortLabel: "Tâche 2",
    prepSeconds: 2 * 60,
    speakSeconds: 3.5 * 60,
    description: "2 min prépa + 3 min 30 : jeu de rôle argumentatif face à un interlocuteur sceptique.",
  },
  tache3: {
    id: "tache3",
    label: "Tâche 3 — Expression d'un point de vue",
    shortLabel: "Tâche 3",
    prepSeconds: 0,
    speakSeconds: 4.5 * 60,
    description: "4 min 30 sans préparation : exposé structuré sur une question abstraite de société.",
  },
};

export const TACHE3_STRUCTURE_STEPS = [
  {
    id: "accroche",
    title: "1. Accroche & Problématique",
    hint: "Contextualiser le sujet et formuler une question centrale.",
  },
  {
    id: "these",
    title: "2. Thèse (Arguments pour)",
    hint: "Développer 2 arguments appuyés par des exemples concrets.",
  },
  {
    id: "antithese",
    title: "3. Antithèse (Limites & Nuances)",
    hint: "Concéder ou opposer avec « néanmoins », « bien que + subj. ».",
  },
  {
    id: "synthese",
    title: "4. Synthèse & Ouverture",
    hint: "Conclure avec une prise de position équilibrée (« dès lors »).",
  },
] as const;

export const ORAL_C1_STARTERS: Record<OralTaskId, Array<[string, string]>> = {
  tache1: [
    [
      "À vrai dire, si je devais résumer mon parcours, je dirais que...",
      "En ce qui me concerne, ce qui m'attire particulièrement dans ce domaine, c'est...",
    ],
    [
      "Pour tout vous dire, c'est une expérience qui m'a beaucoup apporté sur le plan...",
      "D'ailleurs, à moyen terme, j'envisage également de...",
    ],
    [
      "Tout bien considéré, je dirais que mon quotidien s'articule principalement autour de...",
      "C'est précisément la raison pour laquelle je consacre du temps à...",
    ],
  ],
  tache2: [
    [
      "Je comprends tout à fait votre préoccupation ; néanmoins, il convient de préciser que...",
      "Dans la mesure où cette solution offre des garanties concrètes, ne pensez-vous pas que...",
    ],
    [
      "À vrai dire, votre réserve est légitime, mais force est de constater que...",
      "Afin de lever toute ambiguïté, permettez-moi de vous proposer un compromis...",
    ],
    [
      "Bien que cette option puisse sembler contraignante de prime abord, elle présente l'avantage de...",
      "Dès lors, nous aurions tout intérêt à envisager...",
    ],
  ],
  tache3: [
    [
      "À vrai dire, la question est nuancée...",
      "Il convient également de souligner que...",
    ],
    [
      "Force est de constater que ce phénomène suscite des avis partagés, dans la mesure où...",
      "En revanche, on ne saurait négliger les limites liées à...",
    ],
    [
      "Bien que cet argument soit souvent avancé, il me semble essentiel de prendre du recul...",
      "Dès lors, la véritable problématique réside plutôt dans...",
    ],
  ],
};

/**
 * Counts words using French tokenization rules (apostrophe contractions like l'homme = 1 or 2?
 * In official TCF, whitespace-separated tokens or apostrophe-split words vary slightly;
 * whitespace + hyphen-aware tokens closely mirror TCF official word counters where "aujourd'hui" = 1 and "l'école" = 1 token or split.
 * Standard TCF word counter counts space-delimited tokens while stripping punctuation.
 */
export function countFrenchWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned
    .split(/\s+/)
    .map((token) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((token) => token.length > 0).length;
}

/**
 * Counts non-empty sentences separated by terminal punctuation.
 */
export function countFrenchSentences(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned
    .split(/[.!?…]+/)
    .map((segment) => segment.trim())
    .filter((segment) => countFrenchWords(segment) > 0).length;
}

/**
 * Official France Éducation International (FEI) 0-20 rubric mapping.
 * B1 = 6-9, B2 = 10-13, C1 = 14-16, C2 = 17-20
 */
export function scoreToCefr(score: number): CefrLevel {
  const rounded = Math.round(score);
  if (rounded >= 17) return "C2";
  if (rounded >= 14) return "C1";
  if (rounded >= 10) return "B2";
  if (rounded >= 6) return "B1";
  if (rounded >= 3) return "A2";
  return "A1";
}

export function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
