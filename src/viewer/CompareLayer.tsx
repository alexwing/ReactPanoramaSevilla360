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

const CompareBridge = ({ getMain }: { getMain: () => RawViewer | null }): null => {
  const api = usePannellum();

  useEffect(() => {
    let dispose: (() => void) | undefined;

    const link = (): boolean => {
      const main = getMain();
      const mainRenderer = main?.getRenderer();
      const otherRenderer = (api.getViewer() as unknown as RawViewer | null)?.getRenderer();
      if (!main || !mainRenderer || !otherRenderer) return false;

      const mainCanvas = mainRenderer.getCanvas();
      const layer = document.createElement("div");
      layer.className = "compare-layer";
      layer.append(otherRenderer.getCanvas());
      mainCanvas.after(layer);

      // El segundo visor no dibuja por su cuenta: lo hace justo detrás del principal, con la misma cámara y en el mismo fotograma
      const mainRender = mainRenderer.render;
      const otherRender = otherRenderer.render;
      let frame = 0;
      let last: Parameters<Render> | null = null;

      const draw = () => {
        if (getCompare().mix <= 0 || !last) return;
        otherRender.apply(otherRenderer, last);
        // Las teselas llegan de una en una: se sigue dibujando hasta tenerlas todas, aunque la cámara esté quieta
        if (otherRenderer.isLoading() && !frame) {
          frame = window.requestAnimationFrame(() => {
            frame = 0;
            draw();
          });
        }
      };

      otherRenderer.render = () => undefined;
      mainRenderer.render = (...args) => {
        last = args;
        const result = mainRender.apply(mainRenderer, args);
        draw();
        return result;
      };

      const applyCompare = () => {
        const { mode, mix } = getCompare();
        layer.style.display = mix > 0 ? "" : "none";
        layer.style.opacity = mode === "fade" ? String(mix) : "";
        layer.style.clipPath = mode === "curtain" ? `inset(0 0 0 ${(1 - mix) * 100}%)` : "";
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
        otherRenderer.render = otherRender;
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

interface CompareLayerProps {
  id: string;
  multiRes: PanoramaViewerMultiRes;
  config: Record<string, unknown>;
  getMain: () => RawViewer | null;
}

/** Segunda vista del comparador, sobre el panorama principal. No se carga mientras no se vea nada de ella. */
const CompareLayer = ({ id, multiRes, config, getMain }: CompareLayerProps): React.JSX.Element | null => {
  const [wanted, setWanted] = useState(() => getCompare().mix > 0);
  const configRef = useRef(config as unknown as ReactPannellumConfig);

  useEffect(() => {
    if (wanted) return;
    return subscribeCompare(() => {
      if (getCompare().mix > 0) setWanted(true);
    });
  }, [wanted]);

  if (!wanted) return null;

  return (
    <ReactPannellum
      className="compare-source"
      id={`${id}_compare`}
      sceneId={`${id}_compare_scene`}
      config={configRef.current}
      multiRes={multiRes}
      type="multires"
    >
      <CompareBridge getMain={getMain} />
    </ReactPannellum>
  );
};

export default CompareLayer;
