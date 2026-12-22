import React from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, LayoutSplit, Subtract } from "react-bootstrap-icons";
import { eraOf, setCompare, setSide, useCompare, viewIds, type ViewId } from "../compare/compareStore";
import HorizonStrip from "./HorizonStrip";
import type { Place } from "./places";

interface ViewSelectProps {
  side: "from" | "to";
  value: ViewId;
}

const ViewSelect = ({ side, value }: ViewSelectProps): React.JSX.Element => {
  const { t } = useTranslation();
  const past = viewIds.filter((view) => eraOf(view) === "past");

  return (
    <span className={`view-select view-select-${side}`}>
      <select aria-label={t(`compare.${side}`)} value={value} onChange={(event) => setSide(side, event.target.value as ViewId)}>
        <optgroup label={t("compare.past")}>
          {past.map((view) => <option key={view} value={view}>{t(`scene.${view}`)}</option>)}
        </optgroup>
        <option value="hoy">{t("scene.hoy")}</option>
      </select>
      <ChevronDown aria-hidden="true" />
    </span>
  );
};

/** Mandos de abajo: orientación, las dos vistas que se comparan y el paso de una a otra. */
const Dock = ({ places }: { places: Place[] }): React.JSX.Element => {
  const { t } = useTranslation();
  const { mode, from, to, mix } = useCompare();
  // En cortina el botón va a la par de la línea; en fundido se acerca a la vista que más se ve
  const flip = (value: number) => (mode === "curtain" ? 1 - value : value);

  return (
    <section className="dock panel" aria-label={t("dock.label")}>
      <HorizonStrip places={places} />
      <div className="dock-row">
        <ViewSelect side="from" value={from} />
        <input
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={flip(mix)}
          className={mode === "curtain" ? "slider-line" : ""}
          style={{ "--value": mix } as React.CSSProperties}
          aria-label={t("compare.slider", { from: t(`scene.${from}`), to: t(`scene.${to}`) })}
          aria-valuetext={`${Math.round(mix * 100)} % ${t(`scene.${to}`)}`}
          onChange={(event) => setCompare({ mix: flip(Number(event.target.value)) })}
        />
        <ViewSelect side="to" value={to} />
        <div className="segments dock-modes" role="group" aria-label={t("compare.mode")}>
          <button type="button" aria-pressed={mode === "curtain"} onClick={() => setCompare({ mode: "curtain" })}>
            <LayoutSplit aria-hidden="true" /> <span>{t("compare.curtain")}</span>
          </button>
          <button type="button" aria-pressed={mode === "fade"} onClick={() => setCompare({ mode: "fade" })}>
            <Subtract aria-hidden="true" /> <span>{t("compare.fade")}</span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default Dock;
