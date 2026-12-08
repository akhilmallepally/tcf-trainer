"use client";

import { useCallback, useSyncExternalStore } from "react";
import { detectMatchedConnectorIds } from "./c1-connectors";
import { SavedAttempt, SavedGrammarError, TcfEvaluation } from "./types";

const ATTEMPTS_KEY = "tcf_c1_attempts_v1";
const ERRORS_KEY = "tcf_c1_errors_v1";
const CONNECTOR_COUNTS_KEY = "tcf_c1_connector_counts_v1";
const STORAGE_EVENT = "tcf-c1-storage-updated";

export interface TcfVaultState {
  attempts: SavedAttempt[];
  errors: SavedGrammarError[];
  connectorCounts: Record<string, number>;
}

const EMPTY_VAULT: TcfVaultState = {
  attempts: [],
  errors: [],
  connectorCounts: {},
};

let cachedSignature = "";
let cachedSnapshot: TcfVaultState = EMPTY_VAULT;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readVaultState(): TcfVaultState {
  if (typeof window === "undefined") return EMPTY_VAULT;
  const rawAttempts = window.localStorage.getItem(ATTEMPTS_KEY) || "";
  const rawErrors = window.localStorage.getItem(ERRORS_KEY) || "";
  const rawCounts = window.localStorage.getItem(CONNECTOR_COUNTS_KEY) || "";
  const signature = `${rawAttempts}|${rawErrors}|${rawCounts}`;

  if (signature === cachedSignature) {
    return cachedSnapshot;
  }

  cachedSignature = signature;
  cachedSnapshot = {
    attempts: safeReadJson<SavedAttempt[]>(ATTEMPTS_KEY, []),
    errors: safeReadJson<SavedGrammarError[]>(ERRORS_KEY, []),
    connectorCounts: safeReadJson<Record<string, number>>(CONNECTOR_COUNTS_KEY, {}),
  };
  return cachedSnapshot;
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function saveEvaluationToVault(params: {
  module: "ecrit" | "oral";
  task: string;
  promptTitle: string;
  userResponse: string;
  wordCount?: number;
  evaluation: TcfEvaluation;
}): SavedAttempt {
  const current = readVaultState();
  const timestamp = new Date().toISOString();

  const attempt: SavedAttempt = {
    id: createId(),
    timestamp,
    module: params.module,
    task: params.task,
    promptTitle: params.promptTitle,
    userResponse: params.userResponse,
    wordCount: params.wordCount,
    evaluation: params.evaluation,
  };

  const nextAttempts = [attempt, ...current.attempts].slice(0, 100);

  const newErrors: SavedGrammarError[] = (params.evaluation.grammar_errors || []).map((err) => ({
    ...err,
    id: createId(),
    timestamp,
    module: params.module,
    task: params.task,
    mastered: false,
  }));

  const nextErrors = [...newErrors, ...current.errors].slice(0, 300);

  const matchedIds = detectMatchedConnectorIds(
    params.evaluation.c1_connectors_used || [],
    params.userResponse
  );
  const nextCounts = { ...current.connectorCounts };
  for (const id of matchedIds) {
    nextCounts[id] = (nextCounts[id] || 0) + 1;
  }

  safeWriteJson(ATTEMPTS_KEY, nextAttempts);
  safeWriteJson(ERRORS_KEY, nextErrors);
  safeWriteJson(CONNECTOR_COUNTS_KEY, nextCounts);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }

  return attempt;
}

export function toggleErrorMastered(errorId: string): void {
  const current = readVaultState();
  const nextErrors = current.errors.map((item) =>
    item.id === errorId ? { ...item, mastered: !item.mastered } : item
  );
  safeWriteJson(ERRORS_KEY, nextErrors);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

export function deleteSavedError(errorId: string): void {
  const current = readVaultState();
  const nextErrors = current.errors.filter((item) => item.id !== errorId);
  safeWriteJson(ERRORS_KEY, nextErrors);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

export function clearVaultData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ATTEMPTS_KEY);
  window.localStorage.removeItem(ERRORS_KEY);
  window.localStorage.removeItem(CONNECTOR_COUNTS_KEY);
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function subscribeVault(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(STORAGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORAGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getServerVaultSnapshot(): TcfVaultState {
  return EMPTY_VAULT;
}

function subscribeHydrated(): () => void {
  return () => {};
}

export function useTcfVault(): TcfVaultState & { hydrated: boolean } {
  const getClientSnapshot = useCallback(() => readVaultState(), []);
  const state = useSyncExternalStore(subscribeVault, getClientSnapshot, getServerVaultSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false
  );

  return { ...state, hydrated };
}
