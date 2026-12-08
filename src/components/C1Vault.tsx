"use client";

import {
  BookOpen,
  CheckCircle2,
  Circle,
  Search,
  Sparkles,
  Trash2,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { C1_CONNECTORS, CONNECTOR_CATEGORIES } from "@/lib/c1-connectors";
import { deleteSavedError, toggleErrorMastered, useTcfVault } from "@/lib/storage";
import { ConnectorCategory } from "@/lib/types";

type VaultSubTab = "connectors" | "errors";
type ConnectorUsageFilter = "all" | "practiced" | "unpracticed";
type ErrorFilter = "all" | "pending" | "mastered";

export function C1Vault() {
  const { errors, connectorCounts, hydrated } = useTcfVault();
  const [subTab, setSubTab] = useState<VaultSubTab>("connectors");
  const [selectedCategory, setSelectedCategory] = useState<ConnectorCategory | "All">("All");
  const [usageFilter, setUsageFilter] = useState<ConnectorUsageFilter>("all");
  const [errorFilter, setErrorFilter] = useState<ErrorFilter>("pending");
  const [searchQuery, setSearchQuery] = useState("");

  const practicedCount = useMemo(
    () => C1_CONNECTORS.filter((c) => (connectorCounts[c.id] || 0) > 0).length,
    [connectorCounts]
  );

  const filteredConnectorsByCategory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const categories =
      selectedCategory === "All" ? CONNECTOR_CATEGORIES : [selectedCategory];

    return categories
      .map((category) => {
        const items = C1_CONNECTORS.filter((item) => {
          if (item.category !== category) return false;
          const usedCount = connectorCounts[item.id] || 0;
          if (usageFilter === "practiced" && usedCount === 0) return false;
          if (usageFilter === "unpracticed" && usedCount > 0) return false;
          if (q) {
            const hay = `${item.expression} ${item.grammarNote} ${item.example}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { category, items };
      })
      .filter((group) => group.items.length > 0);
  }, [selectedCategory, usageFilter, searchQuery, connectorCounts]);

  const filteredErrors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return errors.filter((err) => {
      if (errorFilter === "pending" && err.mastered) return false;
      if (errorFilter === "mastered" && !err.mastered) return false;
      if (q) {
        const hay =
          `${err.original_phrase} ${err.corrected_phrase} ${err.rule_explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [errors, errorFilter, searchQuery]);

  const unmasteredCount = useMemo(
    () => errors.filter((e) => !e.mastered).length,
    [errors]
  );

  return (
    <section className="space-y-4">
      {/* Sub-tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900/70">
        <button
          type="button"
          onClick={() => setSubTab("connectors")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            subTab === "connectors"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Connecteurs C1 ({practicedCount}/{C1_CONNECTORS.length})
        </button>

        <button
          type="button"
          onClick={() => setSubTab("errors")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            subTab === "errors"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          Erreurs ({unmasteredCount})
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            subTab === "connectors"
              ? "Rechercher un connecteur ou exemple..."
              : "Filtrer les erreurs grammaticales..."
          }
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100"
        />
      </div>

      {subTab === "connectors" ? (
        <div className="space-y-4">
          {/* Mastery progress banner */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                Couverture des connecteurs C1
              </span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400">
                {hydrated ? `${practicedCount} / ${C1_CONNECTORS.length}` : "—"}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{
                  width: `${Math.round((practicedCount / C1_CONNECTORS.length) * 100)}%`,
                }}
              />
            </div>

            {/* Category & usage filters */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(["All", ...CONNECTOR_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    selectedCategory === cat
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {cat === "All" ? "Toutes catégories" : cat}
                </button>
              ))}
            </div>

            <div className="mt-2 flex gap-1.5">
              {(
                [
                  { id: "all", label: "Tous" },
                  { id: "practiced", label: "Pratiqués" },
                  { id: "unpracticed", label: "À pratiquer" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUsageFilter(f.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    usageFilter === f.id
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grouped Connector Cards */}
          {filteredConnectorsByCategory.map(({ category, items }) => (
            <div key={category} className="space-y-2">
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {category}
              </h2>
              <div className="space-y-2">
                {items.map((item) => {
                  const usedCount = connectorCounts[item.id] || 0;
                  const isPracticed = usedCount > 0;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        isPracticed
                          ? "border-emerald-500/40 bg-emerald-500/5 dark:bg-emerald-500/10"
                          : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {isPracticed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span className="text-sm font-bold">{item.expression}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                            {item.register}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isPracticed
                                ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {isPracticed ? `Utilisé ${usedCount}×` : "À pratiquer"}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                        {item.grammarNote}
                      </p>
                      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs italic text-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
                        « {item.example} »
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredConnectorsByCategory.length === 0 && (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Aucun connecteur ne correspond à ce filtre.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Error Filter Pills */}
          <div className="flex gap-1.5">
            {(
              [
                { id: "pending", label: `À revoir (${unmasteredCount})` },
                { id: "mastered", label: `Maîtrisées (${errors.length - unmasteredCount})` },
                { id: "all", label: `Toutes (${errors.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setErrorFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  errorFilter === f.id
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredErrors.length > 0 ? (
            <div className="space-y-2.5">
              {filteredErrors.map((err) => (
                <div
                  key={err.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    err.mastered
                      ? "border-emerald-500/30 bg-emerald-500/5 opacity-80"
                      : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold uppercase dark:bg-slate-800">
                      {err.module === "ecrit" ? "Écrit" : "Oral"} • {err.task}
                    </span>
                    <span>{new Date(err.timestamp).toLocaleDateString("fr-FR")}</span>
                  </div>

                  <div className="text-xs text-rose-600 line-through dark:text-rose-400">
                    {err.original_phrase}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    → {err.corrected_phrase}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {err.rule_explanation}
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => toggleErrorMastered(err.id)}
                      className={`flex items-center gap-1.5 text-xs font-semibold ${
                        err.mastered
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-indigo-600 dark:text-indigo-400"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {err.mastered ? "Maîtrisée" : "Marquer comme maîtrisée"}
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteSavedError(err.id)}
                      aria-label="Supprimer cette erreur"
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {errors.length === 0
                  ? "Aucune erreur enregistrée pour le moment. Vos erreurs d'Écrit et d'Oral apparaîtront ici automatiquement."
                  : "Aucune erreur dans cette catégorie."}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
