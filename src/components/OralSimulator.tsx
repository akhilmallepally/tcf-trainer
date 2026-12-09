"use client";

import {
  AlertTriangle,
  CheckSquare,
  Clock,
  Keyboard,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { postJsonWithStatus, PromptPrefetchCache } from "@/lib/api-client";
import { saveEvaluationToVault } from "@/lib/storage";
import {
  formatSeconds,
  ORAL_C1_STARTERS,
  ORAL_TASK_CONFIGS,
  TACHE3_STRUCTURE_STEPS,
} from "@/lib/tcf-rubric";
import {
  OralPrompt,
  OralTaskId,
  OralTurnMessage,
  SimulationMode,
  TcfEvaluation,
} from "@/lib/types";
import { EvaluationCard } from "./EvaluationCard";
import { ModeToggle } from "./ModeToggle";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type OralPhase = "idle" | "prep" | "speaking" | "evaluated";
type SpeakTimerStage = "reading_prompt" | "grace_buffer" | "active";

const GRACE_BUFFER_SECONDS = 10;
const TASK_LIST: OralTaskId[] = ["tache1", "tache2", "tache3"];

export function OralSimulator() {
  const [simulationMode, setSimulationMode] = useState<SimulationMode>("exam");
  const [selectedTask, setSelectedTask] = useState<OralTaskId>("tache1");
  const [prompt, setPrompt] = useState<OralPrompt | null>(null);
  const [phase, setPhase] = useState<OralPhase>("idle");

  const [prepLeft, setPrepLeft] = useState(0);
  const [speakLeft, setSpeakLeft] = useState(ORAL_TASK_CONFIGS.tache1.speakSeconds);
  const [guidedSpeakElapsed, setGuidedSpeakElapsed] = useState(0);
  const [speakTimerStage, setSpeakTimerStage] = useState<SpeakTimerStage>("active");
  const [graceLeft, setGraceLeft] = useState(GRACE_BUFFER_SECONDS);
  const [prepNotes, setPrepNotes] = useState("");

  const [transcript, setTranscript] = useState<OralTurnMessage[]>([]);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [starterIndex, setStarterIndex] = useState<number | null>(null);

  const [isLoadingPrompt, setIsLoadingPrompt] = useState(false);
  const [isExaminerThinking, setIsExaminerThinking] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);

  const [manualTextFallback, setManualTextFallback] = useState(false);
  const [lastPivotElapsed, setLastPivotElapsed] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeakingTts, setIsSpeakingTts] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const [draftSpeech, setDraftSpeech] = useState("");
  const [interimSpeech, setInterimSpeech] = useState("");
  const [evaluation, setEvaluation] = useState<TcfEvaluation | null>(null);

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
      };
      return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    },
    () => false
  );
  const textFallbackMode = !speechSupported || manualTextFallback;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantMicActiveRef = useRef(false);
  const recentTopicsRef = useRef<string[]>([]);
  const lastPivotElapsedRef = useRef(0);
  const transcriptRef = useRef<OralTurnMessage[]>([]);
  const promptRef = useRef<OralPrompt | null>(null);
  const speakLeftRef = useRef(0);
  const guidedSpeakElapsedRef = useRef(0);
  const simulationModeRef = useRef<SimulationMode>("exam");
  const draftSpeechRef = useRef("");
  const evaluatingRef = useRef(false);
  const openingTtsDoneRef = useRef<(() => void) | null>(null);
  const prefetchCacheRef = useRef(
    new PromptPrefetchCache<{ prompt: OralPrompt; theme?: string }>()
  );

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    promptRef.current = prompt;
  }, [prompt]);

  useEffect(() => {
    speakLeftRef.current = speakLeft;
  }, [speakLeft]);

  useEffect(() => {
    guidedSpeakElapsedRef.current = guidedSpeakElapsed;
  }, [guidedSpeakElapsed]);

  useEffect(() => {
    simulationModeRef.current = simulationMode;
  }, [simulationMode]);

  useEffect(() => {
    draftSpeechRef.current = draftSpeech;
  }, [draftSpeech]);

  const stopTts = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingTts(false);
    const finishOpening = openingTtsDoneRef.current;
    openingTtsDoneRef.current = null;
    finishOpening?.();
  }, []);

  const speakFrench = useCallback(
    (text: string, onComplete?: () => void) => {
      if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
        onComplete?.();
        return;
      }
      try {
        // Cancel any previous utterance without prematurely firing the new callback
        openingTtsDoneRef.current = null;
        window.speechSynthesis.cancel();

        let completed = false;
        const finish = () => {
          if (completed) return;
          completed = true;
          if (openingTtsDoneRef.current === finish) {
            openingTtsDoneRef.current = null;
          }
          onComplete?.();
        };
        if (onComplete) {
          openingTtsDoneRef.current = finish;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "fr-FR";
        utterance.rate = 1.02;
        const voices = window.speechSynthesis.getVoices();
        const frVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith("fr-fr")) ||
          voices.find((v) => v.lang.toLowerCase().startsWith("fr"));
        if (frVoice) {
          utterance.voice = frVoice;
        }
        utterance.onstart = () => setIsSpeakingTts(true);
        utterance.onend = () => {
          setIsSpeakingTts(false);
          finish();
        };
        utterance.onerror = () => {
          setIsSpeakingTts(false);
          finish();
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeakingTts(false);
        openingTtsDoneRef.current = null;
        onComplete?.();
      }
    },
    [ttsEnabled]
  );

  const stopMic = useCallback(() => {
    wantMicActiveRef.current = false;
    setIsListening(false);
    setInterimSpeech("");
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
  }, []);

  const startMic = useCallback(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setManualTextFallback(true);
      return;
    }

    openingTtsDoneRef.current = null;
    stopTts();
    setSpeakTimerStage("active");
    setGraceLeft(0);

    try {
      const rec = new SpeechRec();
      rec.lang = "fr-FR";
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || "";
          if (res.isFinal) {
            finalChunk += text + " ";
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk.trim()) {
          setDraftSpeech((prev) => `${prev} ${finalChunk}`.trim());
        }
        setInterimSpeech(interimChunk);
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setErrorMsg(
            "Accès au micro refusé. Utilisez le mode texte ci-dessous ou autorisez le micro dans Safari."
          );
          setManualTextFallback(true);
          wantMicActiveRef.current = false;
          setIsListening(false);
        }
      };

      rec.onend = () => {
        setInterimSpeech("");
        if (wantMicActiveRef.current) {
          try {
            rec.start();
          } catch {
            setIsListening(false);
            wantMicActiveRef.current = false;
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = rec;
      wantMicActiveRef.current = true;
      setIsListening(true);
      rec.start();
    } catch {
      setManualTextFallback(true);
      setIsListening(false);
    }
  }, [stopTts]);

  // Clean up mic & speech on unmount
  useEffect(() => {
    return () => {
      wantMicActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const finishAndEvaluate = useCallback(async () => {
    const activePrompt = promptRef.current;
    if (!activePrompt || evaluatingRef.current) return;

    evaluatingRef.current = true;
    stopMic();
    stopTts();
    setPhase("evaluated");
    setIsEvaluating(true);
    setErrorMsg(null);

    const cfg = ORAL_TASK_CONFIGS[activePrompt.task];
    const elapsed =
      simulationModeRef.current === "guided"
        ? guidedSpeakElapsedRef.current
        : Math.max(0, cfg.speakSeconds - speakLeftRef.current);

    let finalTranscript = [...transcriptRef.current];
    const leftoverSpeech = draftSpeechRef.current.trim();
    if (leftoverSpeech) {
      finalTranscript = [
        ...finalTranscript,
        {
          id: `stu-${Date.now()}`,
          speaker: "student",
          text: leftoverSpeech,
          timestampSeconds: elapsed,
        },
      ];
      setTranscript(finalTranscript);
      setDraftSpeech("");
    }

    try {
      const data = await postJsonWithStatus<{ evaluation?: TcfEvaluation }>(
        "/api/oral/evaluate",
        {
          task: activePrompt.task,
          prompt: activePrompt,
          transcript: finalTranscript,
          elapsedSeconds: elapsed,
        },
        setBusyStatus,
        "Erreur d'évaluation orale."
      );
      if (!data.evaluation) {
        throw new Error("Erreur d'évaluation orale.");
      }

      setEvaluation(data.evaluation);

      const studentOnlyText = finalTranscript
        .filter((m) => m.speaker === "student")
        .map((m) => m.text)
        .join("\n");

      saveEvaluationToVault({
        module: "oral",
        task: cfg.shortLabel,
        promptTitle: activePrompt.title,
        userResponse: studentOnlyText || "(Aucune transcription)",
        evaluation: data.evaluation,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'évaluation.");
    } finally {
      setBusyStatus(null);
      setIsEvaluating(false);
      evaluatingRef.current = false;
    }
  }, [stopMic, stopTts]);

  const skipToActiveTimer = useCallback(() => {
    openingTtsDoneRef.current = null;
    stopTts();
    setGraceLeft(0);
    setSpeakTimerStage("active");
  }, [stopTts]);

  const enterSpeakingPhase = useCallback(
    (activePrompt: OralPrompt) => {
      setPhase("speaking");
      setSpeakLeft(activePrompt.speakSeconds);
      setGuidedSpeakElapsed(0);
      setStarterIndex(null);
      lastPivotElapsedRef.current = 0;
      setLastPivotElapsed(0);

      const opening: OralTurnMessage = {
        id: `exam-open-${Date.now()}`,
        speaker: "examiner",
        text: activePrompt.examinerOpening,
        timestampSeconds: 0,
      };
      setTranscript([opening]);

      const canSpeakTts =
        ttsEnabled && typeof window !== "undefined" && "speechSynthesis" in window;

      if (canSpeakTts) {
        setGraceLeft(GRACE_BUFFER_SECONDS);
        setSpeakTimerStage("reading_prompt");
        speakFrench(activePrompt.examinerOpening, () => {
          setGraceLeft(GRACE_BUFFER_SECONDS);
          setSpeakTimerStage((curr) => (curr === "reading_prompt" ? "grace_buffer" : curr));
        });
      } else {
        // TTS muted or unsupported: start 10-second grace buffer immediately
        setGraceLeft(GRACE_BUFFER_SECONDS);
        setSpeakTimerStage("grace_buffer");
      }
    },
    [speakFrench, ttsEnabled]
  );

  // Prep timer (Tâche 2 — strict auto-advance in Exam Mode, paused in Guided Practice Mode)
  useEffect(() => {
    if (phase !== "prep" || !prompt || simulationMode === "guided") return;
    const interval = setInterval(() => {
      setPrepLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          enterSpeakingPhase(prompt);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, prompt, simulationMode, enterSpeakingPhase]);

  // 10-second grace buffer countdown after examiner prompt TTS finishes
  useEffect(() => {
    if (phase !== "speaking" || speakTimerStage !== "grace_buffer") return;
    const interval = setInterval(() => {
      setGraceLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setSpeakTimerStage("active");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, speakTimerStage]);

  // Speaking timer: held during examiner speech & grace buffer; starts once active
  useEffect(() => {
    if (phase !== "speaking" || speakTimerStage !== "active") return;
    if (simulationMode === "guided") {
      const interval = setInterval(() => {
        setGuidedSpeakElapsed((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }

    const interval = setInterval(() => {
      setSpeakLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void finishAndEvaluate();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, speakTimerStage, simulationMode, finishAndEvaluate]);

  const fetchOralPrompt = useCallback(
    async (task: OralTaskId, onStatus?: (msg: string) => void) => {
      const data = await postJsonWithStatus<{
        prompt?: OralPrompt;
        theme?: string;
      }>(
        "/api/oral/prompt",
        {
          task,
          recentTopics: recentTopicsRef.current,
        },
        onStatus,
        "Impossible de créer la session orale."
      );
      if (!data.prompt) {
        throw new Error("Impossible de créer la session orale.");
      }
      return { prompt: data.prompt, theme: data.theme };
    },
    []
  );

  const triggerPrefetch = useCallback(
    (task: OralTaskId) => {
      prefetchCacheRef.current.prefetch(task, () => fetchOralPrompt(task));
    },
    [fetchOralPrompt]
  );

  // Lightweight background prefetch so the next oral prompt is warmed during the session
  useEffect(() => {
    if (!prompt || isLoadingPrompt) return;
    const timer = setTimeout(() => {
      triggerPrefetch(selectedTask);
    }, 1500);
    return () => clearTimeout(timer);
  }, [prompt, selectedTask, isLoadingPrompt, triggerPrefetch]);

  const handleSelectTask = (task: OralTaskId) => {
    openingTtsDoneRef.current = null;
    stopMic();
    stopTts();
    prefetchCacheRef.current.clear();
    setSelectedTask(task);
    setPrompt(null);
    setPhase("idle");
    setSpeakTimerStage("active");
    setGraceLeft(GRACE_BUFFER_SECONDS);
    setTranscript([]);
    setDraftSpeech("");
    setPrepNotes("");
    setCheckedSteps({});
    setStarterIndex(null);
    setGuidedSpeakElapsed(0);
    setEvaluation(null);
    setErrorMsg(null);
    setBusyStatus(null);
  };

  const handleStartSession = async () => {
    openingTtsDoneRef.current = null;
    stopMic();
    stopTts();
    setIsLoadingPrompt(true);
    setErrorMsg(null);
    setBusyStatus(null);
    setEvaluation(null);
    setSpeakTimerStage("active");
    setGraceLeft(GRACE_BUFFER_SECONDS);
    setTranscript([]);
    setDraftSpeech("");
    setPrepNotes("");
    setCheckedSteps({});
    setStarterIndex(null);
    setGuidedSpeakElapsed(0);

    try {
      const prefetched = prefetchCacheRef.current.consume(selectedTask);
      const data = prefetched
        ? await prefetched
        : await fetchOralPrompt(selectedTask, setBusyStatus);

      recentTopicsRef.current = [
        ...(data.theme ? [data.theme] : []),
        data.prompt.title,
        ...recentTopicsRef.current,
      ].slice(0, 12);
      setPrompt(data.prompt);

      if (data.prompt.prepSeconds > 0) {
        setPrepLeft(data.prompt.prepSeconds);
        setPhase("prep");
      } else {
        enterSpeakingPhase(data.prompt);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur de démarrage.");
    } finally {
      setBusyStatus(null);
      setIsLoadingPrompt(false);
    }
  };

  const handleSendTurn = async () => {
    if (!prompt || phase !== "speaking" || isExaminerThinking) return;
    const combined = `${draftSpeech} ${interimSpeech}`.trim();
    if (!combined) return;

    stopMic();
    if (speakTimerStage !== "active") {
      skipToActiveTimer();
    }
    const cfg = ORAL_TASK_CONFIGS[prompt.task];
    const elapsed =
      simulationMode === "guided"
        ? guidedSpeakElapsed
        : Math.max(0, cfg.speakSeconds - speakLeft);

    const studentMsg: OralTurnMessage = {
      id: `stu-${Date.now()}`,
      speaker: "student",
      text: combined,
      timestampSeconds: elapsed,
    };

    const nextHistory = [...transcript, studentMsg];
    setTranscript(nextHistory);
    setDraftSpeech("");
    setInterimSpeech("");
    setIsExaminerThinking(true);
    setErrorMsg(null);

    const shouldPivot =
      prompt.task === "tache1" && elapsed - lastPivotElapsedRef.current >= 22;

    try {
      const data = await postJsonWithStatus<{
        examinerReply?: string;
        topicPivot?: boolean;
        coach_upgrade?: string;
      }>(
        "/api/oral/turn",
        {
          task: prompt.task,
          prompt,
          history: nextHistory,
          studentMessage: combined,
          elapsedSeconds: elapsed,
          forceTopicPivot: shouldPivot,
          mode: simulationMode,
        },
        setBusyStatus,
        "Réponse de l'examinateur indisponible."
      );
      if (!data.examinerReply) {
        throw new Error("Réponse de l'examinateur indisponible.");
      }

      if (data.topicPivot) {
        lastPivotElapsedRef.current = elapsed;
        setLastPivotElapsed(elapsed);
      }

      const examinerMsg: OralTurnMessage = {
        id: `exam-${Date.now()}`,
        speaker: "examiner",
        text: data.examinerReply,
        timestampSeconds: elapsed,
        topicPivot: data.topicPivot,
      };
      setTranscript((prev) => [
        ...prev.map((m) =>
          m.id === studentMsg.id && data.coach_upgrade
            ? { ...m, coachUpgrade: data.coach_upgrade }
            : m
        ),
        examinerMsg,
      ]);
      speakFrench(data.examinerReply);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur de communication.");
    } finally {
      setBusyStatus(null);
      setIsExaminerThinking(false);
    }
  };

  const elapsedSeconds = prompt
    ? simulationMode === "guided"
      ? guidedSpeakElapsed
      : Math.max(0, ORAL_TASK_CONFIGS[prompt.task].speakSeconds - speakLeft)
    : 0;
  const secondsSinceLastPivot = elapsedSeconds - lastPivotElapsed;
  const activeStarterPair =
    prompt && starterIndex !== null
      ? ORAL_C1_STARTERS[prompt.task][starterIndex % ORAL_C1_STARTERS[prompt.task].length]
      : null;

  return (
    <section className="space-y-4">
      <ModeToggle mode={simulationMode} onChange={setSimulationMode} />

      {/* Task Selector */}
      <div className="grid grid-cols-3 gap-2">
        {TASK_LIST.map((taskId) => {
          const cfg = ORAL_TASK_CONFIGS[taskId];
          const selected = selectedTask === taskId;
          return (
            <button
              key={taskId}
              type="button"
              onClick={() => handleSelectTask(taskId)}
              className={`rounded-2xl border p-2.5 text-left transition ${
                selected
                  ? "border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-400/15 dark:text-indigo-200"
                  : "border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
              }`}
            >
              <div className="text-xs font-semibold">{cfg.shortLabel}</div>
              <div className="mt-0.5 text-[10px] opacity-75">
                {taskId === "tache1"
                  ? "2m • Rapide"
                  : taskId === "tache2"
                    ? "2m+3m30 • Rôle"
                    : "4m30 • Débat"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Controls row */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleStartSession}
          onMouseEnter={() => triggerPrefetch(selectedTask)}
          onFocus={() => triggerPrefetch(selectedTask)}
          disabled={isLoadingPrompt || isEvaluating}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {isLoadingPrompt ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {busyStatus || "Préparation..."}
            </>
          ) : prompt ? (
            <>
              <RefreshCw className="h-4 w-4" />
              Nouveau sujet oral
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Démarrer {ORAL_TASK_CONFIGS[selectedTask].shortLabel}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            if (ttsEnabled) stopTts();
            setTtsEnabled((v) => !v);
          }}
          aria-label={ttsEnabled ? "Couper la voix de l'examinateur" : "Activer la voix"}
          className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Idle overview */}
      {phase === "idle" && !isLoadingPrompt && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5 dark:border-slate-800 dark:bg-slate-900/40">
          <h2 className="text-sm font-semibold">{ORAL_TASK_CONFIGS[selectedTask].label}</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {ORAL_TASK_CONFIGS[selectedTask].description}
          </p>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            {speechSupported
              ? "Reconnaissance vocale fr-FR et synthèse vocale fr-FR prêtes (mode texte également disponible)."
              : "Reconnaissance vocale indisponible sur ce navigateur : mode texte activé automatiquement."}
          </p>
        </div>
      )}

      {/* Prep Phase (Tâche 2) */}
      {phase === "prep" && prompt && (
        <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4 dark:bg-amber-500/10">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Temps de préparation
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 font-mono text-sm font-bold text-amber-800 dark:text-amber-200">
              <Clock className="h-4 w-4" />
              {simulationMode === "guided" ? "Libre" : formatSeconds(prepLeft)}
            </span>
          </div>

          <h2 className="text-base font-bold">{prompt.title}</h2>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            {prompt.scenario}
          </p>

          <textarea
            value={prepNotes}
            onChange={(e) => setPrepNotes(e.target.value)}
            rows={4}
            placeholder="Brouillon rapide : arguments clés, objections anticipées, connecteurs C1..."
            className="w-full rounded-xl border border-amber-500/30 bg-white/80 p-3 text-sm text-slate-900 outline-none dark:bg-slate-950/70 dark:text-slate-100"
          />

          <button
            type="button"
            onClick={() => enterSpeakingPhase(prompt)}
            className="w-full rounded-xl bg-amber-600 py-2.5 text-xs font-semibold text-white transition hover:bg-amber-500"
          >
            Commencer le jeu de rôle maintenant →
          </button>
        </div>
      )}

      {/* Speaking Phase */}
      {phase === "speaking" && prompt && (
        <div className="space-y-3">
          {/* Scenario + Live Speaking Timer */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                {ORAL_TASK_CONFIGS[prompt.task].shortLabel}
              </span>
              <div className="flex items-center gap-2">
                {prompt.task === "tache1" && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {secondsSinceLastPivot >= 22
                      ? "Changement de sujet prêt"
                      : `Sujet : ${secondsSinceLastPivot}s`}
                  </span>
                )}
                {simulationMode === "exam" ? (
                  <span
                    className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                      speakLeft <= 30
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 animate-pulse"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {formatSeconds(speakLeft)}
                  </span>
                ) : (
                  <span
                    title="Chronomètre libre (sans soumission automatique)"
                    className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-700 dark:text-amber-300"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {formatSeconds(guidedSpeakElapsed)}
                  </span>
                )}
              </div>
            </div>

            <h2 className="text-sm font-bold">{prompt.title}</h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {prompt.debateStatement || prompt.scenario}
            </p>

            {speakTimerStage !== "active" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/5 px-3 py-2 text-xs dark:bg-indigo-500/10">
                <span className="flex items-center gap-1.5 font-medium text-indigo-700 dark:text-indigo-300">
                  {speakTimerStage === "reading_prompt" ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                      Lecture de la consigne (chrono en pause)...
                    </>
                  ) : (
                    <>
                      <Clock className="h-3.5 w-3.5" />
                      Début dans {graceLeft}s...
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={skipToActiveTimer}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-500"
                >
                  Commencer maintenant
                </button>
              </div>
            )}
          </div>

          {/* Tâche 3 On-Screen Structure Checklist (Guided Practice Mode only) */}
          {simulationMode === "guided" && prompt.task === "tache3" && (
            <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 dark:bg-indigo-500/10">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <CheckSquare className="h-4 w-4" />
                Plan C1 en direct (Accroche → Thèse → Antithèse → Synthèse)
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {TACHE3_STRUCTURE_STEPS.map((step) => {
                  const checked = Boolean(checkedSteps[step.id]);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() =>
                        setCheckedSteps((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                      }
                      className={`flex items-start gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                        checked
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                          : "border-slate-200/80 bg-white/70 text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                          checked
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-400"
                        }`}
                      >
                        {checked ? "✓" : ""}
                      </span>
                      <div>
                        <div className="font-semibold">{step.title}</div>
                        <div className="text-[11px] opacity-75">{step.hint}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Transcript Feed */}
          <div className="max-h-64 space-y-2.5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            {transcript.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.speaker === "student" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.speaker === "student"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  }`}
                >
                  <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] opacity-75">
                    <span>{msg.speaker === "student" ? "Vous" : "Examinateur FEI"}</span>
                    <div className="flex items-center gap-1.5">
                      {msg.topicPivot && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                          Nouveau sujet
                        </span>
                      )}
                      {msg.speaker === "examiner" && (
                        <button
                          type="button"
                          onClick={() => speakFrench(msg.text)}
                          aria-label="Réécouter"
                          className="hover:opacity-100"
                        >
                          <Volume2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p>{msg.text}</p>
                </div>

                {simulationMode === "guided" &&
                  msg.speaker === "student" &&
                  msg.coachUpgrade && (
                    <div className="mt-1.5 max-w-[88%] rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200">
                      <div className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        <Lightbulb className="h-3 w-3" />
                        Coach Tip
                      </div>
                      <p>{msg.coachUpgrade}</p>
                    </div>
                  )}
              </div>
            ))}

            {isExaminerThinking && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {busyStatus || "L'examinateur prépare sa réplique..."}
              </div>
            )}

            {isSpeakingTts && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                Lecture audio fr-FR en cours...
              </div>
            )}
          </div>

          {/* Speech Capture + Text Fallback Controls */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              {speechSupported && (
                <button
                  type="button"
                  onClick={isListening ? stopMic : startMic}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isListening
                      ? "bg-rose-600 text-white animate-pulse"
                      : "bg-indigo-600 text-white hover:bg-indigo-500"
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-4 w-4" />
                      Arrêter le micro
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      Parler (fr-FR)
                    </>
                  )}
                </button>
              )}

              {speechSupported && (
                <button
                  type="button"
                  onClick={() => setManualTextFallback((v) => !v)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  {textFallbackMode ? "Masquer clavier" : "Mode texte"}
                </button>
              )}
            </div>

            {simulationMode === "guided" && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setStarterIndex((prev) => (prev === null ? 0 : prev + 1))
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/25 dark:text-amber-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Stuck? Give me a C1 starter
                </button>

                {activeStarterPair && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs dark:bg-amber-500/10">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Relances C1 suggérées
                      </span>
                      <button
                        type="button"
                        onClick={() => setStarterIndex(null)}
                        aria-label="Fermer les amorces C1"
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {activeStarterPair.map((phrase, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-amber-500/20 bg-white/80 px-2.5 py-1.5 font-medium text-slate-800 dark:bg-slate-950/60 dark:text-slate-200"
                        >
                          « {phrase} »
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {(textFallbackMode || draftSpeech || interimSpeech) && (
              <textarea
                value={`${draftSpeech}${interimSpeech ? ` ${interimSpeech}` : ""}`}
                onChange={(e) => {
                  setInterimSpeech("");
                  setDraftSpeech(e.target.value);
                }}
                rows={3}
                placeholder="Votre transcription en français apparaîtra ici (ou saisissez votre réponse)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100"
              />
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void finishAndEvaluate()}
                disabled={isEvaluating}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
              >
                <Square className="h-3.5 w-3.5" />
                Terminer & Évaluer
              </button>

              <button
                type="button"
                onClick={handleSendTurn}
                disabled={isExaminerThinking || (!draftSpeech.trim() && !interimSpeech.trim())}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Envoyer réplique
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evaluating spinner */}
      {isEvaluating && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900/70">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <p className="mt-3 text-sm font-semibold">
            {busyStatus || "Évaluation orale FEI en cours..."}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Notation sur 20, détection des connecteurs C1 et réécriture modèle.
          </p>
        </div>
      )}

      {/* Evaluation result */}
      {phase === "evaluated" && evaluation && (
        <div className="space-y-3">
          <EvaluationCard
            evaluation={evaluation}
            title={`Évaluation Orale — ${ORAL_TASK_CONFIGS[selectedTask].label}`}
          />
          <button
            type="button"
            onClick={handleStartSession}
            onMouseEnter={() => triggerPrefetch(selectedTask)}
            onFocus={() => triggerPrefetch(selectedTask)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-500/40 bg-indigo-500/10 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
          >
            <RefreshCw className="h-4 w-4" />
            Nouvelle simulation orale
          </button>
        </div>
      )}
    </section>
  );
}
