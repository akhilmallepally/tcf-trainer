"use client";

import { AlertCircle, Check, CheckCircle2, Copy, Sparkles, Wrench } from "lucide-react";
import { useState } from "react";
import { countFrenchWords } from "@/lib/tcf-rubric";
import { CefrLevel, TcfEvaluation } from "@/lib/types";

interface EvaluationCardProps {
  evaluation: TcfEvaluation;
  title?: string;
}

const CEFR_STYLES: Record<CefrLevel, string> = {
  A1: "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-400/30",
  A2: "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-400/30",
  B1: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  B2: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  C1: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40",
  C2: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/40",
};

const CRITERIA_LABELS = [
  { key: "task_fulfillment" as const, label: "Task Fulfillment" },
  { key: "coherence_structure" as const, label: "Coherence / Structure" },
  { key: "lexical_range" as const, label: "Lexical Range" },
  { key: "morphosyntax" as const, label: "Morphosyntax" },
];

export function EvaluationCard({ evaluation, title }: EvaluationCardProps) {
  const [copied, setCopied] = useState(false);
  const reachedC1 = evaluation.score_out_of_20 >= 14;
  const rewriteWordCount = countFrenchWords(evaluation.c1_model_rewrite);

  const handleCopyRewrite = async () => {
    try {
      await navigator.clipboard.writeText(evaluation.c1_model_rewrite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Score Hero */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        {title && (
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-bold tracking-tight">
                {evaluation.score_out_of_20}
              </span>
              <span className="text-base font-medium text-slate-500 dark:text-slate-400">
                / 20
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium">
              {reachedC1 ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Niveau C1 atteint (objectif 14+/20)
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                  <span className="text-amber-600 dark:text-amber-400">
                    Encore {(14 - evaluation.score_out_of_20).toFixed(1)} pts pour le seuil C1 (14/20)
                  </span>
                </>
              )}
            </p>
          </div>

          <div
            className={`rounded-2xl border px-4 py-2 text-center ${
              CEFR_STYLES[evaluation.cefr_level]
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
              CEFR FEI
            </div>
            <div className="text-xl font-bold">{evaluation.cefr_level}</div>
          </div>
        </div>
      </div>

      {/* Criteria Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        <h3 className="mb-3 text-sm font-semibold">Barème officiel FEI (4 critères)</h3>
        <div className="space-y-3">
          {CRITERIA_LABELS.map(({ key, label }) => {
            const detail = evaluation.criteria_breakdown[key];
            const pct = Math.min(100, Math.max(0, (detail.score / (detail.max_score || 5)) * 100));
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{label}</span>
                  <span className="font-mono text-slate-700 dark:text-slate-200">
                    {detail.score} / {detail.max_score || 5}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct >= 70
                        ? "bg-emerald-500"
                        : pct >= 50
                          ? "bg-sky-500"
                          : "bg-amber-500"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {detail.comment}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* C1 Connectors Used & Missing Opportunities */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 space-y-3">
        <div>
          <h3 className="text-sm font-semibold">Connecteurs C1 utilisés</h3>
          {evaluation.c1_connectors_used.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {evaluation.c1_connectors_used.map((conn, i) => (
                <span
                  key={`${conn}-${i}`}
                  className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                >
                  {conn}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Aucun connecteur C1 distinctif détecté dans cette réponse.
            </p>
          )}
        </div>

        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold">Opportunités C1 manquées</h3>
          {evaluation.missing_c1_opportunities.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {evaluation.missing_c1_opportunities.map((opp, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>{opp}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Bonne densité de marqueurs discursifs avancés.
            </p>
          )}
        </div>
      </div>

      {/* Grammar Errors */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Wrench className="h-4 w-4 text-rose-500" />
            Erreurs relevées ({evaluation.grammar_errors.length})
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Ajoutées au C1 Vault
          </span>
        </div>
        {evaluation.grammar_errors.length > 0 ? (
          <div className="space-y-2.5">
            {evaluation.grammar_errors.map((err, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="text-rose-600 line-through dark:text-rose-400">
                  {err.original_phrase}
                </div>
                <div className="mt-1 font-medium text-emerald-600 dark:text-emerald-400">
                  → {err.corrected_phrase}
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-400">
                  {err.rule_explanation}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            Aucune erreur grammaticale majeure détectée !
          </p>
        )}
      </div>

      {/* C1 Model Rewrite */}
      <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4 dark:bg-indigo-500/10">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-4 w-4" />
              Réécriture modèle C1 (de votre copie)
            </h3>
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-200">
              {rewriteWordCount} mots
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyRewrite}
            className="flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-indigo-700 transition hover:bg-white dark:bg-slate-900/70 dark:text-indigo-300"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copié" : "Copier"}
          </button>
        </div>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100">
          {evaluation.c1_model_rewrite}
        </p>
      </div>
    </div>
  );
}
