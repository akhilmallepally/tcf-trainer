"use client";

import { BookMarked, Mic, Moon, PenLine, Sun, TrendingUp } from "lucide-react";
import React from "react";
import { MainTab } from "@/lib/types";
import { useTheme } from "./ThemeProvider";

interface AppShellProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  children: React.ReactNode;
}

const TABS: Array<{
  id: MainTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "ecrit", label: "Écrit", icon: PenLine },
  { id: "oral", label: "Oral", icon: Mic },
  { id: "vault", label: "C1 Vault", icon: BookMarked },
  { id: "progress", label: "Progress", icon: TrendingUp },
];

export function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-[#070b14] dark:text-slate-100">
      {/* Minimalist sticky top bar */}
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0b1120]/85">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-indigo-600 to-rose-600 text-xs font-bold tracking-tight text-white shadow-sm">
              C1
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-none tracking-tight">TCF C1 Coach</h1>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Objectif FEI : 14+/20
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Activer le mode clair" : "Activer le mode sombre"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main content area */}
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-28 pt-4">{children}</main>

      {/* Fixed iPhone-ready Bottom Tab Navigation */}
      <nav
        aria-label="Navigation principale"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/90 backdrop-blur-lg dark:border-slate-800/90 dark:bg-[#0b1120]/90"
      >
        <div className="mx-auto grid h-16 max-w-xl grid-cols-4 items-center px-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  isActive
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <div
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    isActive ? "bg-indigo-500/12 dark:bg-indigo-400/15" : ""
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
