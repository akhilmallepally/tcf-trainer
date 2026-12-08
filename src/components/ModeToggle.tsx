"use client";

import { Lightbulb, ShieldCheck } from "lucide-react";
import { SimulationMode } from "@/lib/types";

interface ModeToggleProps {
  mode: SimulationMode;
  onChange: (mode: SimulationMode) => void;
}

export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Mode d'entraînement"
      className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-900/80"
    >
      <button
        type="button"
        aria-pressed={mode === "exam"}
        onClick={() => onChange("exam")}
        className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
          mode === "exam"
            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
        }`}
      >
        <ShieldCheck
          className={`h-3.5 w-3.5 shrink-0 ${
            mode === "exam" ? "text-indigo-600 dark:text-indigo-400" : ""
          }`}
        />
        <span>Exam Mode</span>
      </button>

      <button
        type="button"
        aria-pressed={mode === "guided"}
        onClick={() => onChange("guided")}
        className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
          mode === "guided"
            ? "bg-amber-500 text-slate-950 shadow-sm dark:bg-amber-400 dark:text-slate-950"
            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
        }`}
      >
        <Lightbulb className="h-3.5 w-3.5 shrink-0" />
        <span>Guided Practice</span>
      </button>
    </div>
  );
}
