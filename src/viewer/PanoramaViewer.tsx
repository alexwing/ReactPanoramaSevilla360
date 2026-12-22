import React, { useCallback, useEffect, useMemo, useRef } from "react";
import ReactPannellum, {
  usePannellum,
  type ReactPannellumConfig,
  type PannellumViewerApi,
} from "react-pannellum";
import CompareLayer, { type RawViewer } from "./CompareLayer";
import { attachFreeCamera } from "./freeCamera";
import { attachPhotoMargin } from "./photoMargin";
import { setActiveViewer, setView } from "./viewStore";

export interface PanoramaViewerMultiRes {
  basePath?: string;
  path?: string;
  fallbackPath?: string;
  extension?: string;
  tileResolution?: number;
  maxLevel?: number;
  cubeResolution?: number;
}

export interface PanoramaViewerProps {
  id: string;
  sceneId: string;
  multiResScene: PanoramaViewerMultiRes;
  /** Segunda vista, con el mismo encuadre, para el comparador */
  compareMultiRes?: PanoramaViewerMultiRes;
  config?: Record<string, unknown>;
  className?: string;
  /** Lo que va dentro del visor, por encima de las fotos: recibe la rueda y los gestos del visor */
  children?: React.ReactNode;
}

/** Publica la cámara de cada fotograma en viewStore. */
const attachView = (viewer: RawViewer): (() => void) => {
  const renderer = viewer.getRenderer();
  if (!renderer) return () => undefined;
  const container = viewer.getContainer();
  const publish = () => {
    const { yaw, pitch, hfov } = viewer.getConfig();
    setView({ yaw, pitch, hfov, width: container.clientWidth, height: container.clientHeight });
  };
  const render = renderer.render;
  renderer.render = (...args) => {
    const result = render.apply(renderer, args);
    publish();
    return result;
  };
  setActiveViewer(viewer);
  publish();
  return () => {
    renderer.render = render;
    setActiveViewer(null);
  };
};

interface PannellumApiBridgeProps {
  viewerApiRef: React.MutableRefObject<PannellumViewerApi | null>;
}

const PannellumApiBridge = ({ viewerApiRef }: PannellumApiBridgeProps): null => {
  const api = usePannellum();

  useEffect(() => {
    let detach: (() => void)[] = [];

    const intervalId = window.setInterval(() => {
      const viewer = api.getViewer() as unknown as RawViewer | null;
      if (!viewer?.getRenderer()) return;

      window.clearInterval(intervalId);
      viewerApiRef.current = api;
      detach = [attachFreeCamera(viewer), attachPhotoMargin(viewer), attachView(viewer)];
      // Para poder moverse con las flechas sin tener que pinchar antes
      if (document.activeElement === document.body) viewer.getContainer().focus({ preventScroll: true });
    }, 30);

    return () => {
      window.clearInterval(intervalId);
      detach.reverse().forEach((undo) => undo());
      viewerApiRef.current = null;

      try {
        api.destroy();
      } catch {
        // ignore
      }
    };
  }, [api, viewerApiRef]);

  return null;
};

const PanoramaViewer = ({
  id,
  sceneId,
  multiResScene,
  compareMultiRes,
  config = {},
  className = "panorama",
  children,
}: PanoramaViewerProps): React.JSX.Element => {
  const viewerApiRef = useRef<PannellumViewerApi | null>(null);

  useEffect(() => {
    const modified = new WeakMap<HTMLElement, string>();

    const hideFirstIfNeeded = () => {
      // Solo los de este visor: el comparador monta otro Pannellum dentro
      const elems = document.querySelectorAll(`[id="${id}"] > .pnlm-render-container`);
      if (elems.length >= 2) {
        const first = elems[0] as HTMLElement | undefined;
        if (first && !modified.has(first)) {
          modified.set(first, first.style.display || "");
          first.style.display = "none";
        }
      }
    };

    hideFirstIfNeeded();
    const observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.addedNodes.length > 0)) hideFirstIfNeeded();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      document.querySelectorAll<HTMLElement>(`[id="${id}"] > .pnlm-render-container`).forEach((element) => {
        const previousDisplay = modified.get(element);
        if (typeof previousDisplay === "string") element.style.display = previousDisplay;
      });
    };
  }, [id]);

  const viewerConfig = useMemo(() => config as ReactPannellumConfig, [config]);

  const getMainViewer = useCallback(
    () => (viewerApiRef.current?.getViewer() ?? null) as unknown as RawViewer | null,
    []
  );

  return (
    <ReactPannellum
      className={className}
      id={id}
      sceneId={sceneId}
      config={viewerConfig}
      multiRes={multiResScene}
      type="multires"
    >
      <PannellumApiBridge viewerApiRef={viewerApiRef} />
      {compareMultiRes && (
        <CompareLayer key={compareMultiRes.basePath} id={id} multiRes={compareMultiRes} config={config} getMain={getMainViewer} />
      )}
      {children}
    </ReactPannellum>
  );
};

export default PanoramaViewer;
