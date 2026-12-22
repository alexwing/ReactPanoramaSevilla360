import { useSyncExternalStore } from "react";

/**
 * Estado del comparador con la vista actual. Vive fuera de React porque lo lee el bucle de dibujo del visor en cada fotograma
 * y porque tiene que sobrevivir al cambio de escena (el panorama se vuelve a montar).
 */
export type CompareMode = "curtain" | "fade";

export interface CompareState {
  mode: CompareMode;
  /** Parte de «hoy»: 0 = solo la foto antigua, 1 = solo la actual. En cortina, la fracción de pantalla que ocupa por la derecha. */
  today: number;
}

let state: CompareState = { mode: "curtain", today: 0 };
const listeners = new Set<() => void>();

export const getCompare = (): CompareState => state;

export const setCompare = (patch: Partial<CompareState>): void => {
  const today = Math.min(1, Math.max(0, patch.today ?? state.today));
  state = { ...state, ...patch, today };
  listeners.forEach((listener) => listener());
};

export const subscribeCompare = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useCompare = (): CompareState => useSyncExternalStore(subscribeCompare, getCompare);
