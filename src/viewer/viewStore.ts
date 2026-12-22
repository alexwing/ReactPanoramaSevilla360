import type { RawViewer } from "./CompareLayer";
import { photoEdges } from "./photoFrame";

/** Cámara del visor. Vive fuera de React porque cambia en cada fotograma y sobrevive al cambio de escena. */
export interface View {
  yaw: number;
  pitch: number;
  hfov: number;
  width: number;
  height: number;
}

export type Camera = Pick<View, "yaw" | "pitch" | "hfov">;

export const initialCamera: Camera = { yaw: 0, pitch: -2, hfov: 80 };

let view: View = { ...initialCamera, width: 0, height: 0 };
let viewer: RawViewer | null = null;
const listeners = new Set<() => void>();

export const getView = (): View => view;

export const setView = (next: View): void => {
  view = next;
  listeners.forEach((listener) => listener());
};

export const subscribeView = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const setActiveViewer = (next: RawViewer | null): void => {
  viewer = next;
};

const duration = (ms: number) => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms);

export const goTo = (camera: Partial<Camera>, ms = 900): void => {
  const yaw = Math.min(photoEdges.yaw, Math.max(-photoEdges.yaw, camera.yaw ?? view.yaw));
  const pitch = Math.min(photoEdges.top, Math.max(photoEdges.bottom, camera.pitch ?? view.pitch));
  viewer?.stopMovement();
  viewer?.lookAt(pitch, yaw, camera.hfov ?? view.hfov, duration(ms));
};

/** Empieza a arrastrar el panorama desde algo que lo tapa. */
export const startDrag = ({ clientX, clientY, button }: MouseEvent): void => {
  // El último: en desarrollo React monta dos veces y queda oculto el del primer montaje
  const surface = [...(viewer?.getContainer().querySelectorAll(":scope > .pnlm-ui > .pnlm-dragfix") ?? [])].pop();
  surface?.dispatchEvent(new MouseEvent("mousedown", { clientX, clientY, button, bubbles: true, cancelable: true }));
};

export const zoomBy = (factor: number): void => goTo({ hfov: view.hfov * factor }, 280);
