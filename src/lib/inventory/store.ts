import { useSyncExternalStore } from "react";
import { actions, sessionUser, can, type Permission } from "./logic";
import { STORAGE_KEY, createSeed, normalizeState } from "./seed";
import type { AppState } from "./types";

// Browser-persisted data store (same storage key as the original app, so saved records carry over).
let state: AppState = createSeed();
let loaded = false;
const listeners = new Set<() => void>();
const serverSnapshot = createSeed();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = normalizeState(JSON.parse(raw));
  } catch {
    // Corrupt storage: keep the seed data.
  }
}

function commit(next: AppState) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: keep working in memory.
  }
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  // Keep tabs in sync.
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      state = normalizeState(JSON.parse(e.newValue));
      listeners.forEach((l) => l());
    } catch {
      /* ignore */
    }
  });
}

export function getState() {
  load();
  return state;
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (cb) => {
      load();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => getState(),
    () => serverSnapshot,
  );
}

export function useCurrentUser() {
  const s = useAppState();
  return sessionUser(s);
}

export function useCan(perm: Permission) {
  return can(useCurrentUser(), perm);
}

type Actions = typeof actions;
type Bound = {
  [K in keyof Omit<Actions, "login">]: Actions[K] extends (s: AppState, ...a: infer A) => AppState
    ? (...a: A) => void
    : never;
};

const bound = Object.fromEntries(
  Object.entries(actions)
    .filter(([k]) => k !== "login")
    .map(([k, fn]) => [
      k,
      (...args: unknown[]) => commit((fn as (s: AppState, ...a: unknown[]) => AppState)(getState(), ...args)),
    ]),
) as Bound;

export const store = {
  ...bound,
  login(username: string, password: string) {
    const next = actions.login(getState(), username, password);
    if (!next) return null;
    commit(next);
    return sessionUser(next);
  },
  /** Restore the original demo data (administrators only); keeps you signed in. */
  reset() {
    const s = getState();
    if (sessionUser(s)?.role !== "Administrator") throw new Error("Only administrators can reset data");
    commit({ ...createSeed(), sessionUserId: s.sessionUserId });
  },
};

/** Runs a store action, returning the error message instead of throwing. */
export function attempt(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Something went wrong";
  }
}
