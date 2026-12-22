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

/** Épocas que hay en pantalla. */
export type Shown = "past" | "today" | "both";

const getShown = (): Shown => {
  const { mode, today } = state;
  if (mode === "fade") return today > 0.5 ? "today" : "past";
  return today === 0 ? "past" : today === 1 ? "today" : "both";
};

/** Como useCompare, pero solo vuelve a dibujar cuando cambia la época, no con cada movimiento de la cortina. */
export const useShown = (): Shown => useSyncExternalStore(subscribeCompare, getShown);

export const useCompare = (): CompareState => useSyncExternalStore(subscribeCompare, getCompare);
