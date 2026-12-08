"use client";

import {
  Award,
  ChevronDown,
  ChevronUp,
  Mic,
  PenLine,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useMemo, useState } from "react";
import { clearVaultData, useTcfVault } from "@/lib/storage";
import { EvaluationCard } from "./EvaluationCard";

export function ProgressDashboard() {
  const { attempts, errors, hydrated } = useTcfVault();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    if (attempts.length === 0) {
      return {
        avgScore: 0,
        bestScore: 0,
        ecritAvg: 0,
        oralAvg: 0,
        c1Count: 0,
        criteriaAvg: {
          task_fulfillment: 0,
          coherence_structure: 0,
          lexical_range: 0,
          morphosyntax: 0,
        },
      };
    }

    const sum = attempts.reduce((acc, a) => acc + a.evaluation.score_out_of_20, 0);
    const best = Math.max(...attempts.map((a) => a.evaluation.score_out_of_20));
    const ecrit = attempts.filter((a) => a.module === "ecrit");
    const oral = attempts.filter((a) => a.module === "oral");
    const c1Count = attempts.filter((a) => a.evaluation.score_out_of_20 >= 14).length;

    const avgCriterion = (
      key: "task_fulfillment" | "coherence_structure" | "lexical_range" | "morphosyntax"
    ) =>
      attempts.reduce((acc, a) => acc + (a.evaluation.criteria_breakdown[key]?.score || 0), 0) /
      attempts.length;

    return {
      avgScore: sum / attempts.length,
      bestScore: best,
      ecritAvg:
        ecrit.length > 0
          ? ecrit.reduce((acc, a) => acc + a.evaluation.score_out_of_20, 0) / ecrit.length
          : 0,
      oralAvg:
        oral.length > 0
          ? oral.reduce((acc, a) => acc + a.evaluation.score_out_of_20, 0) / oral.length
          : 0,
      c1Count,
      criteriaAvg: {
        task_fulfillment: avgCriterion("task_fulfillment"),
        coherence_structure: avgCriterion("coherence_structure"),
        lexical_range: avgCriterion("lexical_range"),
        morphosyntax: avgCriterion("morphosyntax"),
      },
    };
  }, [attempts]);

  const chartPoints = useMemo(() => {
    const recent = [...attempts].slice(0, 12).reverse();
    if (recent.length === 0) return [];
    const width = 300;
    const height = 110;
    return recent.map((a, idx) => {
      const x =
        recent.length === 1 ? width / 2 : 16 + (idx / (recent.length - 1)) * (width - 32);
      const y = height - 12 - (a.evaluation.score_out_of_20 / 20) * (height - 24);
      return { x, y, score: a.evaluation.score_out_of_20, id: a.id };
    });
  }, [attempts]);

  const c1LineY = 110 - 12 - (14 / 20) * (110 - 24);

  if (!hydrated) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/70">
        Chargement de votre progression...
      </div>
    );
  }

  return (
    <section className="space-y-4">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Target className="h-3.5 w-3.5 text-indigo-500" />
            Moyenne globale
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold">
              {attempts.length > 0 ? stats.avgScore.toFixed(1) : "—"}
            </span>
            <span className="text-xs text-slate-500">/ 20</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Cible C1 : 14.0+
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Award className="h-3.5 w-3.5 text-emerald-500" />
            Meilleur score
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold">
              {attempts.length > 0 ? stats.bestScore.toFixed(1) : "—"}
            </span>
            <span className="text-xs text-slate-500">/ 20</span>
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
            {stats.c1Count} session(s) ≥ 14/20
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <PenLine className="h-3.5 w-3.5 text-sky-500" />
            Expression Écrite
          </div>
          <div className="mt-1 text-lg font-bold">
            {stats.ecritAvg > 0 ? `${stats.ecritAvg.toFixed(1)} / 20` : "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Mic className="h-3.5 w-3.5 text-violet-500" />
            Expression Orale
          </div>
          <div className="mt-1 text-lg font-bold">
            {stats.oralAvg > 0 ? `${stats.oralAvg.toFixed(1)} / 20` : "—"}
          </div>
        </div>
      </div>

      {/* Trajectory Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <TrendingUp className="h-4 w-4 text-indigo-500" />
            Courbe de progression (12 derniers tests)
          </h2>
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            Seuil C1 = 14
          </span>
        </div>

        {chartPoints.length > 0 ? (
          <svg viewBox="0 0 300 110" className="w-full overflow-visible">
            {/* C1 14/20 Target Line */}
            <line
              x1={8}
              x2={292}
              y1={c1LineY}
              y2={c1LineY}
              stroke="currentColor"
              className="text-emerald-500/60"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            {chartPoints.length > 1 && (
              <polyline
                fill="none"
                stroke="currentColor"
                className="text-indigo-500"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartPoints.map((p) => `${p.x},${p.y}`).join(" ")}
              />
            )}
            {chartPoints.map((p) => (
              <g key={p.id}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={4}
                  className={p.score >= 14 ? "fill-emerald-500" : "fill-indigo-500"}
                />
                <text
                  x={p.x}
                  y={p.y - 8}
                  textAnchor="middle"
                  className="fill-slate-600 text-[9px] font-mono font-semibold dark:fill-slate-300"
                >
                  {p.score}
                </text>
              </g>
            ))}
          </svg>
        ) : (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Complétez votre première simulation d&apos;Écrit ou d&apos;Oral pour afficher la courbe.
          </p>
        )}
      </div>

      {/* Criteria Strengths */}
      {attempts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70 space-y-2.5">
          <h2 className="text-sm font-semibold">Moyenne par critère FEI</h2>
          {(
            [
              { key: "task_fulfillment", label: "Task Fulfillment" },
              { key: "coherence_structure", label: "Coherence / Structure" },
              { key: "lexical_range", label: "Lexical Range" },
              { key: "morphosyntax", label: "Morphosyntax" },
            ] as const
          ).map(({ key, label }) => {
            const val = stats.criteriaAvg[key];
            const pct = Math.min(100, (val / 5) * 100);
            return (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{label}</span>
                  <span className="font-mono font-semibold">{val.toFixed(1)} / 5</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      val >= 3.5 ? "bg-emerald-500" : "bg-indigo-500"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Session History */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold">Historique des scores ({attempts.length})</h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {errors.length} erreur(s) collectée(s)
          </span>
        </div>

        {attempts.map((attempt) => {
          const expanded = expandedId === attempt.id;
          return (
            <div
              key={attempt.id}
              className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70"
            >
              <button
                type="button"
                onClick={() => setExpandedId(expanded ? null : attempt.id)}
                className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold uppercase dark:bg-slate-800">
                      {attempt.module === "ecrit" ? "Écrit" : "Oral"} • {attempt.task}
                    </span>
                    <span>{new Date(attempt.timestamp).toLocaleDateString("fr-FR")}</span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold">{attempt.promptTitle}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-xl px-2.5 py-1 font-mono text-xs font-bold ${
                      attempt.evaluation.score_out_of_20 >= 14
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {attempt.evaluation.score_out_of_20}/20 ({attempt.evaluation.cefr_level})
                  </span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {expanded && (
                <div className="border-t border-slate-100 p-3.5 dark:border-slate-800">
                  <EvaluationCard evaluation={attempt.evaluation} />
                </div>
              )}
            </div>
          );
        })}

        {attempts.length > 0 && (
          <div className="pt-2">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-rose-500/30 py-2.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Réinitialiser l&apos;historique local
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearVaultData();
                    setConfirmClear(false);
                  }}
                  className="flex-1 rounded-2xl bg-rose-600 py-2.5 text-xs font-semibold text-white"
                >
                  Confirmer la suppression
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="flex-1 rounded-2xl border border-slate-300 py-2.5 text-xs font-semibold dark:border-slate-700"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
