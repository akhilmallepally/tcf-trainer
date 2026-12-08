export type MainTab = "ecrit" | "oral" | "vault" | "progress";

export type SimulationMode = "exam" | "guided";

export type EcritTaskId = "tache1" | "tache2" | "tache3";
export type EcritMode = EcritTaskId | "full_exam";
export type OralTaskId = "tache1" | "tache2" | "tache3";

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export interface CriterionDetail {
  score: number;
  max_score: number;
  comment: string;
}

export interface CriteriaBreakdown {
  task_fulfillment: CriterionDetail;
  coherence_structure: CriterionDetail;
  lexical_range: CriterionDetail;
  morphosyntax: CriterionDetail;
}

export interface GrammarError {
  original_phrase: string;
  corrected_phrase: string;
  rule_explanation: string;
}

export interface TcfEvaluation {
  score_out_of_20: number;
  cefr_level: CefrLevel;
  criteria_breakdown: CriteriaBreakdown;
  grammar_errors: GrammarError[];
  c1_connectors_used: string[];
  missing_c1_opportunities: string[];
  c1_model_rewrite: string;
}

export interface EcritDocument {
  label: string;
  author: string;
  text: string;
}

export interface EcritPrompt {
  task: EcritTaskId;
  title: string;
  context: string;
  instruction: string;
  documents?: EcritDocument[];
  minWords: number;
  maxWords: number;
  durationSeconds: number;
}

export interface OralPrompt {
  task: OralTaskId;
  title: string;
  scenario: string;
  examinerOpening: string;
  roleplayPersona?: string;
  debateStatement?: string;
  prepSeconds: number;
  speakSeconds: number;
  topicPool?: string[];
}

export interface OralTurnMessage {
  id: string;
  speaker: "examiner" | "student";
  text: string;
  timestampSeconds: number;
  topicPivot?: boolean;
  coachUpgrade?: string;
}

export interface CoachHint {
  next_step_idea: string;
  tailored_c1_phrases: string[];
  live_quick_fix: string | null;
}

export interface SavedAttempt {
  id: string;
  timestamp: string;
  module: "ecrit" | "oral";
  task: string;
  promptTitle: string;
  userResponse: string;
  wordCount?: number;
  evaluation: TcfEvaluation;
}

export interface SavedGrammarError extends GrammarError {
  id: string;
  timestamp: string;
  module: "ecrit" | "oral";
  task: string;
  mastered: boolean;
}

export type ConnectorCategory =
  | "Opposition"
  | "Cause"
  | "Conséquence"
  | "Concession"
  | "Nuance";

export interface C1ConnectorItem {
  id: string;
  expression: string;
  category: ConnectorCategory;
  register: "C1" | "C1+";
  grammarNote: string;
  example: string;
  aliases: string[];
}
