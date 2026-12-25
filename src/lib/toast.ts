import { useSyncExternalStore } from "react";

export type Toast = { id: number; text: string; undo?: () => void };

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Toast | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function hideToast() {
  clearTimeout(timer);
  set(null);
}

/** One short message at a time. `undo` adds a "Cofnij" button. */
export function showToast(text: string, undo?: () => void) {
  clearTimeout(timer);
  set({ id: (current?.id ?? 0) + 1, text, undo });
  timer = setTimeout(hideToast, 7000);
}

export const useToast = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null,
  );
