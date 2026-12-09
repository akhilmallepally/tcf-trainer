"use client";

import {
  AlertTriangle,
  Clock,
  FileText,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { postJsonWithStatus, PromptPrefetchCache } from "@/lib/api-client";
import { saveEvaluationToVault } from "@/lib/storage";
import {
  countFrenchWords,
  ECRIT_TASK_CONFIGS,
  formatSeconds,
  FULL_EXAM_DURATION_SECONDS,
} from "@/lib/tcf-rubric";
import {
  CoachHint,
  EcritMode,
  EcritPrompt,
  EcritTaskId,
  SimulationMode,
  TcfEvaluation,
} from "@/lib/types";
import { EvaluationCard } from "./EvaluationCard";
import { ModeToggle } from "./ModeToggle";

const MODE_OPTIONS: Array<{ id: EcritMode; label: string; meta: string }> = [
  { id: "tache1", label: "Tâche 1", meta: "60–120 mots • 12m" },
  { id: "tache2", label: "Tâche 2", meta: "120–150 mots • 18m" },
  { id: "tache3", label: "Tâche 3", meta: "120–180 mots • 30m" },
  { id: "full_exam", label: "Examen Complet", meta: "3 tâches • 60m" },
];

type DraftMap = Record<EcritTaskId, string>;

const EMPTY_DRAFTS: DraftMap = {
  tache1: "",
  tache2: "",
  tache3: "",
};

export function EcritSimulator() {
  const [simulationMode, setSimulationMode] = useState<SimulationMode>("exam");
  const [mode, setMode] = useState<EcritMode>("tache1");
  const [prompts, setPrompts] = useState<EcritPrompt[]>([]);
  const [activeTask, setActiveTask] = useState<EcritTaskId>("tache1");
  const [drafts, setDrafts] = useState<DraftMap>(EMPTY_DRAFTS);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(ECRIT_TASK_CONFIGS.tache1.durationSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [evaluation, setEvaluation] = useState<TcfEvaluation | null>(null);
  const [autoSubmittedNotice, setAutoSubmittedNotice] = useState(false);

  const [coachHint, setCoachHint] = useState<CoachHint | null>(null);
  const [isFetchingHint, setIsFetchingHint] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);

  const recentTopicsRef = useRef<string[]>([]);
  const draftsRef = useRef<DraftMap>(EMPTY_DRAFTS);
  const promptsRef = useRef<EcritPrompt[]>([]);
  const submittingRef = useRef(false);
  const prefetchCacheRef = useRef(
    new PromptPrefetchCache<{ prompts: EcritPrompt[]; themes?: string[] }>()
  );

  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  useEffect(() => {
    promptsRef.current = prompts;
  }, [prompts]);

  const currentPrompt = useMemo(
    () => prompts.find((p) => p.task === activeTask) || prompts[0] || null,
    [prompts, activeTask]
  );

  const currentDraft = drafts[activeTask] || "";
  const wordCount = useMemo(() => countFrenchWords(currentDraft), [currentDraft]);

  const activeConfig = currentPrompt
    ? ECRIT_TASK_CONFIGS[currentPrompt.task]
    : ECRIT_TASK_CONFIGS[activeTask];

  const isWithinWindow =
    wordCount >= activeConfig.minWords && wordCount <= activeConfig.maxWords;

  const activeMin = activeConfig.manualSubmitMinWords;
  const activeRemaining = Math.max(0, activeMin - wordCount);
  let manualSubmitInfo: { blocked: boolean; hint: string | null } = {
    blocked: false,
    hint: null,
  };
  if (activeRemaining > 0) {
    manualSubmitInfo = {
      blocked: true,
      hint: `Minimum ${activeMin} mots requis pour soumettre (encore ${activeRemaining} ${
        activeRemaining === 1 ? "mot" : "mots"
      })`,
    };
  } else if (mode === "full_exam" && prompts.length > 1) {
    for (const p of prompts) {
      const cfg = ECRIT_TASK_CONFIGS[p.task];
      const wc = countFrenchWords(drafts[p.task] || "");
      const rem = Math.max(0, cfg.manualSubmitMinWords - wc);
      if (rem > 0) {
        manualSubmitInfo = {
          blocked: true,
          hint: `Minimum ${cfg.manualSubmitMinWords} mots requis pour ${cfg.shortLabel} (encore ${rem} ${
            rem === 1 ? "mot" : "mots"
          })`,
        };
        break;
      }
    }
  }

  const submitEvaluation = useCallback(
    async (triggeredByTimer = false) => {
      const currentPrompts = promptsRef.current;
      if (currentPrompts.length === 0 || submittingRef.current) return;

      submittingRef.current = true;
      setTimerRunning(false);
      setIsEvaluating(true);
      setErrorMsg(null);
      setAutoSubmittedNotice(triggeredByTimer);

      try {
        const submissions = currentPrompts.map((p) => ({
          task: p.task,
          prompt: p,
          responseText: draftsRef.current[p.task] || "",
        }));

        const data = await postJsonWithStatus<{ evaluation?: TcfEvaluation }>(
          "/api/ecrit/evaluate",
          { submissions },
          setBusyStatus,
          "Impossible d'évaluer la copie."
        );
        if (!data.evaluation) {
          throw new Error("Impossible d'évaluer la copie.");
        }

        setEvaluation(data.evaluation);

        const combinedResponse = submissions
          .map((s) => `[${ECRIT_TASK_CONFIGS[s.task].shortLabel}] ${s.responseText}`)
          .join("\n\n");
        const totalWords = submissions.reduce(
          (sum, s) => sum + countFrenchWords(s.responseText),
          0
        );

        saveEvaluationToVault({
          module: "ecrit",
          task: mode === "full_exam" ? "Examen Complet (T1-T3)" : ECRIT_TASK_CONFIGS[mode].shortLabel,
          promptTitle:
            mode === "full_exam"
              ? `Examen Complet — ${currentPrompts.map((p) => p.title).join(" / ")}`
              : currentPrompts[0].title,
          userResponse: combinedResponse,
          wordCount: totalWords,
          evaluation: data.evaluation,
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Erreur lors de la correction.");
      } finally {
        setBusyStatus(null);
        setIsEvaluating(false);
        submittingRef.current = false;
      }
    },
    [mode]
  );

  // Strict countdown timer (Exam Mode) vs passive elapsed timer (Guided Practice Mode)
  useEffect(() => {
    if (!timerRunning) return;
    if (simulationMode === "guided") {
      const interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void submitEvaluation(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerRunning, simulationMode, submitEvaluation]);

  const fetchPromptBatch = useCallback(
    async (targetMode: EcritMode, onStatus?: (msg: string) => void) => {
      const data = await postJsonWithStatus<{
        prompts?: EcritPrompt[];
        themes?: string[];
      }>(
        "/api/ecrit/prompt",
        {
          mode: targetMode,
          recentTopics: recentTopicsRef.current,
        },
        onStatus,
        "Erreur lors de la génération du sujet."
      );
      if (!data.prompts || data.prompts.length === 0) {
        throw new Error("Erreur lors de la génération du sujet.");
      }
      return { prompts: data.prompts, themes: data.themes };
    },
    []
  );

  const triggerPrefetch = useCallback(
    (targetMode: EcritMode) => {
      prefetchCacheRef.current.prefetch(targetMode, () => fetchPromptBatch(targetMode));
    },
    [fetchPromptBatch]
  );

  // Lightweight background prefetch so the next prompt is warmed while the user works
  useEffect(() => {
    if (prompts.length === 0 || isGenerating) return;
    const timer = setTimeout(() => {
      triggerPrefetch(mode);
    }, 1200);
    return () => clearTimeout(timer);
  }, [prompts, mode, isGenerating, triggerPrefetch]);

  const handleSelectMode = (nextMode: EcritMode) => {
    prefetchCacheRef.current.clear();
    setMode(nextMode);
    setPrompts([]);
    setDrafts(EMPTY_DRAFTS);
    setEvaluation(null);
    setErrorMsg(null);
    setBusyStatus(null);
    setCoachHint(null);
    setHintError(null);
    setTimerRunning(false);
    setAutoSubmittedNotice(false);
    setElapsedSeconds(0);
    setActiveTask(nextMode === "full_exam" ? "tache1" : nextMode);
    setSecondsLeft(
      nextMode === "full_exam"
        ? FULL_EXAM_DURATION_SECONDS
        : ECRIT_TASK_CONFIGS[nextMode].durationSeconds
    );
  };

  const handleGeneratePrompt = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    setBusyStatus(null);
    setEvaluation(null);
    setAutoSubmittedNotice(false);
    setCoachHint(null);
    setHintError(null);
    setDrafts(EMPTY_DRAFTS);

    try {
      const prefetched = prefetchCacheRef.current.consume(mode);
      const data = prefetched
        ? await prefetched
        : await fetchPromptBatch(mode, setBusyStatus);

      recentTopicsRef.current = [
        ...(data.themes || []),
        ...data.prompts.map((p) => p.title),
        ...recentTopicsRef.current,
      ].slice(0, 12);

      setPrompts(data.prompts);
      setActiveTask(data.prompts[0].task);
      setElapsedSeconds(0);
      setSecondsLeft(
        mode === "full_exam"
          ? FULL_EXAM_DURATION_SECONDS
          : ECRIT_TASK_CONFIGS[data.prompts[0].task].durationSeconds
      );
      setTimerRunning(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible de générer un sujet.");
    } finally {
      setBusyStatus(null);
      setIsGenerating(false);
    }
  };

  const handleFetchCoachHint = async () => {
    if (!currentPrompt || isFetchingHint || simulationMode !== "guided") return;
    setIsFetchingHint(true);
    setHintError(null);

    try {
      const data = await postJsonWithStatus<{ hint?: CoachHint }>(
        "/api/coach-hint",
        {
          prompt: currentPrompt,
          draftText: currentDraft,
        },
        setBusyStatus,
        "Impossible de récupérer un conseil C1."
      );
      if (!data.hint) {
        throw new Error("Impossible de récupérer un conseil C1.");
      }
      setCoachHint(data.hint);
    } catch (err) {
      setHintError(err instanceof Error ? err.message : "Erreur lors du chargement du conseil.");
    } finally {
      setBusyStatus(null);
      setIsFetchingHint(false);
    }
  };

  return (
    <section className="space-y-4">
      <ModeToggle mode={simulationMode} onChange={setSimulationMode} />

      {/* Mode Selector */}
      <div className="grid grid-cols-2 gap-2">
        {MODE_OPTIONS.map((opt) => {
          const selected = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectMode(opt.id)}
              className={`rounded-2xl border p-3 text-left transition ${
                selected
                  ? "border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-400/15 dark:text-indigo-200"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
              }`}
            >
              <div className="text-xs font-semibold">{opt.label}</div>
              <div className="mt-0.5 text-[11px] opacity-75">{opt.meta}</div>
            </button>
          );
        })}
      </div>

      {/* Generate Prompt CTA */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleGeneratePrompt}
          onMouseEnter={() => triggerPrefetch(mode)}
          onFocus={() => triggerPrefetch(mode)}
          disabled={isGenerating || isEvaluating}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {busyStatus || "Génération du sujet..."}
            </>
          ) : prompts.length > 0 ? (
            <>
              <RefreshCw className="h-4 w-4" />
              Nouveau sujet TCF
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Démarrer {mode === "full_exam" ? "l'Examen Complet" : ECRIT_TASK_CONFIGS[mode].shortLabel}
            </>
          )}
        </button>

        {prompts.length > 0 &&
          (simulationMode === "exam" ? (
            <div
              className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-3 font-mono text-sm font-bold ${
                secondsLeft <= 60
                  ? "border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-400 animate-pulse"
                  : "border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatSeconds(secondsLeft)}
            </div>
          ) : (
            <div
              title="Chronomètre libre (sans soumission automatique)"
              className="flex items-center gap-1.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 font-mono text-sm font-bold text-amber-800 dark:text-amber-300"
            >
              <Clock className="h-4 w-4" />
              <span>{formatSeconds(elapsedSeconds)}</span>
            </div>
          ))}
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {autoSubmittedNotice && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-medium text-amber-700 dark:text-amber-300">
          Temps écoulé (00:00) — votre copie a été soumise automatiquement au correcteur FEI.
        </div>
      )}

      {/* Empty state guidance */}
      {prompts.length === 0 && !isGenerating && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <Sparkles className="mx-auto h-7 w-7 text-indigo-500" />
          <h2 className="mt-2 text-sm font-semibold">Simulateur d&apos;Expression Écrite</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Choisissez une tâche ou l&apos;Examen Complet (60 min), puis générez un sujet TCF réaliste.
            Le correcteur orthographique est désactivé comme le jour de l&apos;examen.
          </p>
        </div>
      )}

      {/* Active Writing Workspace */}
      {currentPrompt && !evaluation && (
        <div className="space-y-3">
          {/* Full Exam Task Stepper */}
          {mode === "full_exam" && prompts.length > 1 && (
            <div className="grid grid-cols-3 gap-2">
              {prompts.map((p) => {
                const wc = countFrenchWords(drafts[p.task] || "");
                const cfg = ECRIT_TASK_CONFIGS[p.task];
                const ok = wc >= cfg.minWords && wc <= cfg.maxWords;
                const isSelected = activeTask === p.task;
                return (
                  <button
                    key={p.task}
                    type="button"
                    onClick={() => {
                      setActiveTask(p.task);
                      setCoachHint(null);
                      setHintError(null);
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-center transition ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-500/10 dark:border-indigo-400"
                        : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60"
                    }`}
                  >
                    <div className="text-xs font-semibold">{cfg.shortLabel}</div>
                    <div
                      className={`mt-0.5 text-[11px] font-mono font-medium ${
                        ok
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {wc} / {cfg.minWords}-{cfg.maxWords}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Prompt Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                {ECRIT_TASK_CONFIGS[currentPrompt.task].label}
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {activeConfig.minWords}–{activeConfig.maxWords} mots
              </span>
            </div>
            <h2 className="text-base font-bold leading-snug">{currentPrompt.title}</h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {currentPrompt.context}
            </p>
            <div className="rounded-xl bg-slate-50 p-3 text-xs font-medium leading-relaxed text-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
              {currentPrompt.instruction}
            </div>

            {currentPrompt.documents && currentPrompt.documents.length > 0 && (
              <div className="space-y-2 pt-1">
                {currentPrompt.documents.map((doc, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      <FileText className="h-3.5 w-3.5 text-indigo-500" />
                      {doc.label} — {doc.author}
                    </div>
                    <p className="text-xs italic leading-relaxed text-slate-600 dark:text-slate-400">
                      « {doc.text} »
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Word Counter + Spellcheck-Free Textarea */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Correcteur auto désactivé
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold transition ${
                  isWithinWindow
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-400"
                }`}
              >
                {wordCount} mots ({activeConfig.minWords}–{activeConfig.maxWords})
              </span>
            </div>

            <textarea
              value={currentDraft}
              onChange={(e) =>
                setDrafts((prev) => ({
                  ...prev,
                  [activeTask]: e.target.value,
                }))
              }
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              rows={9}
              placeholder="Rédigez votre réponse en français ici (sans aide orthographique)..."
              className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-base leading-relaxed text-slate-900 outline-none transition focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100"
            />

            <div className="mt-3 flex items-center justify-between gap-3">
              {mode === "full_exam" && activeTask !== "tache3" ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTask(activeTask === "tache1" ? "tache2" : "tache3");
                    setCoachHint(null);
                    setHintError(null);
                  }}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Tâche suivante →
                </button>
              ) : (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isWithinWindow
                    ? "Longueur conforme"
                    : wordCount < activeConfig.minWords
                      ? `Il manque ${activeConfig.minWords - wordCount} mot(s)`
                      : `${wordCount - activeConfig.maxWords} mot(s) en trop`}
                </div>
              )}

              <button
                type="button"
                onClick={() => submitEvaluation(false)}
                disabled={isEvaluating || manualSubmitInfo.blocked}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Correction FEI...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Soumettre & Évaluer
                  </>
                )}
              </button>
            </div>

            {manualSubmitInfo.blocked && manualSubmitInfo.hint && (
              <p className="mt-1.5 text-right text-[11px] font-medium text-amber-700 dark:text-amber-300">
                {manualSubmitInfo.hint}
              </p>
            )}

            {/* Guided Practice Mode: C1 Coach Hint button + compact drawer */}
            {simulationMode === "guided" && (
              <div className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleFetchCoachHint}
                    disabled={isFetchingHint || isEvaluating}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/25 disabled:opacity-60 dark:text-amber-200"
                  >
                    {isFetchingHint ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analyse C1...
                      </>
                    ) : (
                      <span>💡 C1 Coach Hint</span>
                    )}
                  </button>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Coaching en direct
                  </span>
                </div>

                {hintError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                    {hintError}
                  </div>
                )}

                {coachHint && (
                  <div className="space-y-2.5 rounded-xl border border-amber-500/35 bg-amber-500/5 p-3 text-xs dark:bg-amber-500/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Coach C1
                      </span>
                      <button
                        type="button"
                        onClick={() => setCoachHint(null)}
                        aria-label="Fermer le conseil"
                        className="rounded-md p-0.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Next Step Idea
                      </div>
                      <p className="mt-0.5 leading-relaxed text-slate-800 dark:text-slate-100">
                        {coachHint.next_step_idea}
                      </p>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        3 Tailored C1 Phrases
                      </div>
                      <ul className="mt-1 space-y-1">
                        {coachHint.tailored_c1_phrases.map((phrase, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg border border-amber-500/20 bg-white/80 px-2.5 py-1.5 font-medium text-slate-800 dark:bg-slate-950/60 dark:text-slate-200"
                          >
                            {phrase}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {coachHint.live_quick_fix && (
                      <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                          <Wrench className="h-3 w-3" />
                          Live Quick-Fix
                        </div>
                        <p className="mt-0.5 leading-relaxed text-slate-800 dark:text-slate-100">
                          {coachHint.live_quick_fix}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Evaluating spinner */}
      {isEvaluating && !evaluation && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900/70">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <p className="mt-3 text-sm font-semibold">
            {busyStatus || "Analyse de votre copie par le jury FEI..."}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Évaluation du lexique, de la morphosyntaxe, des connecteurs C1 et réécriture modèle.
          </p>
        </div>
      )}

      {/* Evaluation Output */}
      {evaluation && (
        <div className="space-y-3">
          <EvaluationCard
            evaluation={evaluation}
            title={
              mode === "full_exam"
                ? "Résultat Examen Complet (Tâches 1, 2 & 3)"
                : ECRIT_TASK_CONFIGS[activeTask].label
            }
          />
          <button
            type="button"
            onClick={handleGeneratePrompt}
            onMouseEnter={() => triggerPrefetch(mode)}
            onFocus={() => triggerPrefetch(mode)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-500/40 bg-indigo-500/10 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
          >
            <RefreshCw className="h-4 w-4" />
            Lancer un autre entraînement
          </button>
        </div>
      )}
    </section>
  );
}
