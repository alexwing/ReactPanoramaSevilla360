import type { RawViewer } from "./CompareLayer";
import { maxVerticalFov, photoEdges, zoomRange } from "./photoFrame";

const rad = Math.PI / 180;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

interface Point {
  x: number;
  y: number;
}

/**
 * Pannellum impide que el BORDE de la vista se salga de sus límites, así que con el campo abierto no se llega a los extremos.
 * Aquí el límite es para el CENTRO: sus límites se calculan en cada lectura con el campo de visión de ese momento.
 */
const freeLimits = (viewer: RawViewer) => {
  const config = viewer.getConfig();
  const aspect = () => {
    const canvas = viewer.getRenderer()?.getCanvas();
    return canvas && canvas.height ? canvas.width / canvas.height : 1;
  };
  const halfVertical = () => Math.atan(Math.tan((config.hfov * rad) / 2) / aspect()) / rad;
  const limits: Record<string, () => number> = {
    minYaw: () => -photoEdges.yaw - config.hfov / 2,
    maxYaw: () => photoEdges.yaw + config.hfov / 2,
    minPitch: () => photoEdges.bottom - halfVertical(),
    maxPitch: () => photoEdges.top + halfVertical(),
    minHfov: () => zoomRange.min,
    maxHfov: () => Math.min(zoomRange.max, (2 * Math.atan(Math.tan((maxVerticalFov * rad) / 2) * aspect())) / rad),
  };

  Object.entries(limits).forEach(([key, get]) => {
    Object.defineProperty(config, key, { get, set: () => undefined, enumerable: true, configurable: true });
  });
};

/** Movimiento sin topes: límites para el centro de la cámara, zoom proporcional hacia el cursor y gestos táctiles propios. */
export const attachFreeCamera = (viewer: RawViewer): (() => void) => {
  freeLimits(viewer);

  const container = viewer.getContainer();
  const config = viewer.getConfig();

  const angleAt = ({ x, y }: Point) => {
    const box = container.getBoundingClientRect();
    const k = Math.tan((config.hfov * rad) / 2);
    const px = (((x - box.left) / box.width) * 2 - 1) * k;
    const py = ((1 - ((y - box.top) / box.height) * 2) * k * box.height) / box.width;
    const cos = Math.cos(config.pitch * rad);
    const sin = Math.sin(config.pitch * rad);
    const depth = cos - py * sin;
    return {
      yaw: config.yaw + Math.atan2(px, depth) / rad,
      pitch: Math.atan2(py * cos + sin, Math.hypot(px, depth)) / rad,
    };
  };

  const moveBy = (yaw: number, pitch: number) => {
    viewer.setYaw(clamp(config.yaw + yaw, -photoEdges.yaw, photoEdges.yaw), false);
    viewer.setPitch(clamp(config.pitch + pitch, photoEdges.bottom, photoEdges.top), false);
  };

  /** Lleva a `to` lo que se ve en `from`, cambiando de paso el campo de visión. */
  const carry = (from: Point, to: Point, hfov = config.hfov) => {
    const before = angleAt(from);
    viewer.setHfov(hfov, false);
    const after = angleAt(to);
    moveBy(before.yaw - after.yaw, before.pitch - after.pitch);
  };

  let frame = 0;
  const stop = () => {
    window.cancelAnimationFrame(frame);
    frame = 0;
  };
  /** Repite `step(segundos)` en cada fotograma mientras devuelva true. */
  const run = (step: (seconds: number) => boolean) => {
    stop();
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      frame = step(seconds) ? window.requestAnimationFrame(tick) : 0;
    };
    frame = window.requestAnimationFrame(tick);
  };

  let goal: number | null = null;
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    viewer.stopMovement();
    const pixels = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaMode === 2 ? event.deltaY * 400 : event.deltaY;
    // El pellizco del panel táctil llega como rueda con Ctrl y pasos muy pequeños
    const factor = Math.exp(clamp(pixels, -120, 120) * (event.ctrlKey ? 0.01 : 0.0018));
    goal = clamp((goal ?? config.hfov) * factor, config.minHfov, config.maxHfov);
    const cursor = { x: event.clientX, y: event.clientY };
    run((seconds) => {
      const rest = Math.log((goal ?? config.hfov) / config.hfov);
      const done = Math.abs(rest) < 0.002;
      carry(cursor, cursor, config.hfov * Math.exp(done ? rest : rest * (1 - Math.exp(-seconds * 16))));
      if (done) goal = null;
      return !done;
    });
  };

  const fingers = new Map<number, Point>();
  let speed: Point = { x: 0, y: 0 };
  let lastMove = 0;

  const grip = () => {
    const [a, b] = [...fingers.values()];
    return b
      ? { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, spread: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }
      : { center: a, spread: 0 };
  };

  const onDown = (event: PointerEvent) => {
    stop();
    goal = null;
    if (event.pointerType !== "touch") return;
    event.stopPropagation();
    viewer.stopMovement();
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    speed = { x: 0, y: 0 };
    lastMove = performance.now();
  };

  const onMove = (event: PointerEvent) => {
    // Se escucha en toda la ventana: los dedos que no empezaron en el visor son de la cortina, el radar o la tira
    if (!fingers.has(event.pointerId)) return;
    event.stopPropagation();
    const before = grip();
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = grip();
    const yaw = config.yaw;
    const pitch = config.pitch;
    carry(before.center, after.center, after.spread ? (config.hfov * before.spread) / after.spread : config.hfov);
    const now = performance.now();
    const seconds = Math.max(0.004, (now - lastMove) / 1000);
    lastMove = now;
    speed = after.spread
      ? { x: 0, y: 0 }
      : { x: speed.x * 0.6 + ((config.yaw - yaw) / seconds) * 0.4, y: speed.y * 0.6 + ((config.pitch - pitch) / seconds) * 0.4 };
  };

  const onUp = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId)) return;
    event.stopPropagation();
    if (fingers.size > 0) return;
    if (performance.now() - lastMove > 80 || Math.hypot(speed.x, speed.y) < config.hfov * 0.05) return;
    run((seconds) => {
      moveBy(speed.x * seconds, speed.y * seconds);
      const brake = Math.exp(-seconds * 4.5);
      speed = { x: speed.x * brake, y: speed.y * brake };
      return Math.hypot(speed.x, speed.y) > config.hfov * 0.01;
    });
  };

  // En captura, para que los gestos no lleguen a los manejadores táctiles de Pannellum
  const capture = { capture: true };
  container.style.touchAction = "none";
  container.addEventListener("wheel", onWheel, { passive: false });
  container.addEventListener("pointerdown", onDown, capture);
  window.addEventListener("pointermove", onMove, capture);
  window.addEventListener("pointerup", onUp, capture);
  window.addEventListener("pointercancel", onUp, capture);

  return () => {
    stop();
    container.removeEventListener("wheel", onWheel);
    container.removeEventListener("pointerdown", onDown, capture);
    window.removeEventListener("pointermove", onMove, capture);
    window.removeEventListener("pointerup", onUp, capture);
    window.removeEventListener("pointercancel", onUp, capture);
  };
};
