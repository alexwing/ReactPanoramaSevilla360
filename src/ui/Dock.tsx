import React from "react";
import { useTranslation } from "react-i18next";
import { LayoutSplit, Subtract } from "react-bootstrap-icons";
import { setCompare, useCompare } from "../compare/compareStore";
import type { PanoramaMultiRes } from "../models/Interfaces";
import HorizonStrip from "./HorizonStrip";
import type { Place } from "./places";

interface DockProps {
  scenes: PanoramaMultiRes[];
  currentScene: string;
  onSelectScene: (id: string) => void;
  places: Place[];
}

/** Mandos de abajo: orientación, versión de la foto y paso de hacia 1866 a hoy. */
const Dock = ({ scenes, currentScene, onSelectScene, places }: DockProps): React.JSX.Element => {
  const { t } = useTranslation();
  const { mode, today } = useCompare();

  return (
    <section className="dock panel" aria-label={t("dock.label")}>
      <HorizonStrip places={places} gray={currentScene !== scenes[0].id} />
      <div className="dock-row">
        <div className="segments dock-scenes" role="group" aria-label={t("dock.scenes")}>
          {scenes.map((scene) => (
            <button key={scene.id} type="button" aria-pressed={scene.id === currentScene} onClick={() => onSelectScene(scene.id)}>
              {scene.title}
            </button>
          ))}
        </div>
        <div className="times">
          <button type="button" className="time-end" aria-pressed={today === 0} onClick={() => setCompare({ today: 0 })}>
            {t("compare.past")}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={today}
            style={{ "--value": today } as React.CSSProperties}
            aria-label={t("compare.slider")}
            aria-valuetext={`${Math.round(today * 100)} % ${t("compare.today")}`}
            onChange={(event) => setCompare({ today: Number(event.target.value) })}
          />
          <button type="button" className="time-end" aria-pressed={today === 1} onClick={() => setCompare({ today: 1 })}>
            {t("compare.today")}
          </button>
        </div>
        <div className="segments dock-modes" role="group" aria-label={t("compare.mode")}>
          <button type="button" aria-pressed={mode === "curtain"} onClick={() => setCompare({ mode: "curtain" })}>
            <LayoutSplit aria-hidden="true" /> {t("compare.curtain")}
          </button>
          <button type="button" aria-pressed={mode === "fade"} onClick={() => setCompare({ mode: "fade" })}>
            <Subtract aria-hidden="true" /> {t("compare.fade")}
          </button>
        </div>
      </div>
    </section>
  );
};

export default Dock;
