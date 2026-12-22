import React, { useEffect, useRef, useState } from "react";
import ReactPannellum, { usePannellum, type ReactPannellumConfig } from "react-pannellum";
import "../compare/Compare.css";
import { getCompare, subscribeCompare } from "../compare/compareStore";
import type { PanoramaViewerMultiRes } from "./PanoramaViewer";

type Render = (pitch: number, yaw: number, hfov: number, params?: Record<string, unknown>) => unknown;

interface Renderer {
  render: Render;
  isLoading: () => boolean;
  getCanvas: () => HTMLCanvasElement;
}

export interface RawViewer {
  getRenderer: () => Renderer | undefined;
  getContainer: () => HTMLElement;
  getPitch: () => number;
  getYaw: () => number;
  getHfov: () => number;
  setPitch: (pitch: number, animated: boolean) => unknown;
  setYaw: (yaw: number, animated: boolean) => unknown;
  setHfov: (hfov: number, animated: boolean) => unknown;
  lookAt: (pitch: number, yaw: number, hfov: number, animated: number) => unknown;
  stopMovement: () => unknown;
  /** El objeto que usa Pannellum por dentro, no una copia */
  getConfig: () => { yaw: number; pitch: number; hfov: number; minHfov: number; maxHfov: number };
}

const TodayBridge = ({ getMain }: { getMain: () => RawViewer | null }): null => {
  const api = usePannellum();

  useEffect(() => {
    let dispose: (() => void) | undefined;

    const link = (): boolean => {
      const main = getMain();
      const mainRenderer = main?.getRenderer();
      const todayRenderer = (api.getViewer() as unknown as RawViewer | null)?.getRenderer();
      if (!main || !mainRenderer || !todayRenderer) return false;

      const mainCanvas = mainRenderer.getCanvas();
      const layer = document.createElement("div");
      layer.className = "compare-layer";
      layer.append(todayRenderer.getCanvas());
      mainCanvas.after(layer);

      // El segundo visor no dibuja por su cuenta: lo hace justo detrás del principal, con la misma cámara y en el mismo fotograma
      const mainRender = mainRenderer.render;
      const todayRender = todayRenderer.render;
      let frame = 0;
      let last: Parameters<Render> | null = null;

      const draw = () => {
        if (getCompare().today <= 0 || !last) return;
        todayRender.apply(todayRenderer, last);
        // Las teselas llegan de una en una: se sigue dibujando hasta tenerlas todas, aunque la cámara esté quieta
        if (todayRenderer.isLoading() && !frame) {
          frame = window.requestAnimationFrame(() => {
            frame = 0;
            draw();
          });
        }
      };

      todayRenderer.render = () => undefined;
      mainRenderer.render = (...args) => {
        last = args;
        const result = mainRender.apply(mainRenderer, args);
        draw();
        return result;
      };

      const applyCompare = () => {
        const { mode, today } = getCompare();
        layer.style.display = today > 0 ? "" : "none";
        layer.style.opacity = mode === "fade" ? String(today) : "";
        layer.style.clipPath = mode === "curtain" ? `inset(0 0 0 ${(1 - today) * 100}%)` : "";
        draw();
      };

      const rad = Math.PI / 180;
      last = [main.getPitch() * rad, main.getYaw() * rad, main.getHfov() * rad, { roll: 0 }];
      applyCompare();
      const unsubscribe = subscribeCompare(applyCompare);

      dispose = () => {
        unsubscribe();
        window.cancelAnimationFrame(frame);
        mainRenderer.render = mainRender;
        todayRenderer.render = todayRender;
        layer.remove();
      };
      return true;
    };

    const timer = window.setInterval(() => {
      if (link()) window.clearInterval(timer);
    }, 60);

    return () => {
      window.clearInterval(timer);
      dispose?.();
      try {
        api.destroy();
      } catch {
        // ignore
      }
    };
  }, [api, getMain]);

  return null;
};

interface TodayLayerProps {
  id: string;
  multiRes: PanoramaViewerMultiRes;
  config: Record<string, unknown>;
  getMain: () => RawViewer | null;
}

/** Foto actual sobre el panorama principal. No se carga nada hasta que se mueve el deslizador por primera vez. */
const TodayLayer = ({ id, multiRes, config, getMain }: TodayLayerProps): React.JSX.Element | null => {
  const [wanted, setWanted] = useState(() => getCompare().today > 0);
  const configRef = useRef(config as unknown as ReactPannellumConfig);

  useEffect(() => {
    if (wanted) return;
    return subscribeCompare(() => {
      if (getCompare().today > 0) setWanted(true);
    });
  }, [wanted]);

  if (!wanted) return null;

  return (
    <ReactPannellum
      className="compare-source"
      id={`${id}_today`}
      sceneId={`${id}_today_scene`}
      config={configRef.current}
      multiRes={multiRes}
      type="multires"
    >
      <TodayBridge getMain={getMain} />
    </ReactPannellum>
  );
};

export default TodayLayer;
