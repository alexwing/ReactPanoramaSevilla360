import { useSyncExternalStore } from "react";

/**
 * Estado del comparador. Vive fuera de React porque lo lee el bucle de dibujo del visor en cada fotograma
 * y porque tiene que sobrevivir al cambio de vista (el panorama se vuelve a montar).
 */
export type CompareMode = "curtain" | "fade";

export const viewIds = ["color", "bn", "original", "hoy"] as const;
export type ViewId = (typeof viewIds)[number];
export type Era = "past" | "today";

export const eraOf = (view: ViewId): Era => (view === "hoy" ? "today" : "past");

export interface CompareState {
  mode: CompareMode;
  /** Vista de la izquierda y vista de la derecha: dos cualesquiera, siempre distintas */
  from: ViewId;
  to: ViewId;
  /** Parte de la segunda vista: 0 = solo la primera, 1 = solo la segunda. En cortina, la fracción de pantalla que ocupa por la derecha. */
  mix: number;
}

let state: CompareState = { mode: "curtain", from: "color", to: "hoy", mix: 0.5 };
const listeners = new Set<() => void>();

export const getCompare = (): CompareState => state;

export const setCompare = (patch: Partial<CompareState>): void => {
  const mix = Math.min(1, Math.max(0, patch.mix ?? state.mix));
  state = { ...state, ...patch, mix };
  listeners.forEach((listener) => listener());
};

/** Cambia una de las dos vistas. Si se elige la que ya está en el otro lado, se intercambian. */
export const setSide = (side: "from" | "to", view: ViewId): void => {
  const other = side === "from" ? "to" : "from";
  setCompare(state[other] === view ? { [side]: view, [other]: state[side] } : { [side]: view });
};

export const subscribeCompare = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Épocas que hay en pantalla. */
export type Shown = Era | "both";

const getShown = (): Shown => {
  const { mode, from, to, mix } = state;
  const [first, second] = [eraOf(from), eraOf(to)];
  if (first === second) return first;
  if (mode === "fade") return mix > 0.5 ? second : first;
  return mix === 0 ? first : mix === 1 ? second : "both";
};

/** Como useCompare, pero solo vuelve a dibujar cuando cambia la época, no con cada movimiento de la cortina. */
export const useShown = (): Shown => useSyncExternalStore(subscribeCompare, getShown);

const getFrom = () => state.from;
const getTo = () => state.to;
/** Las dos vistas elegidas, sin seguir los movimientos de la cortina. */
export const useSides = (): { from: ViewId; to: ViewId } => ({
  from: useSyncExternalStore(subscribeCompare, getFrom),
  to: useSyncExternalStore(subscribeCompare, getTo),
});

export const useCompare = (): CompareState => useSyncExternalStore(subscribeCompare, getCompare);
