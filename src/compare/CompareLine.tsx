import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "react-bootstrap-icons";
import { eraOf, setCompare, useCompare } from "./compareStore";

/** Línea arrastrable de la cortina. La primera vista queda a su izquierda y la segunda a su derecha, como sus desplegables. Con todo en la primera asoma por el borde derecho. */
const CompareLine = (): React.JSX.Element | null => {
  const { t } = useTranslation();
  const { mode, from, to, mix } = useCompare();
  const dragging = useRef(false);
  if (mode !== "curtain") return null;
  // Entre épocas basta con la fecha; dentro de la misma, qué versión es cada una
  const title = (view: typeof from) => t(eraOf(from) !== eraOf(to) ? `compare.${eraOf(view)}` : `scene.${view}`);

  return (
    <div
      className="compare-line"
      style={{ left: `${(1 - mix) * 100}%` }}
      data-both={mix > 0.02 && mix < 0.98}
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = true;
      }}
      onPointerMove={(event) => {
        const area = event.currentTarget.parentElement?.getBoundingClientRect();
        if (dragging.current && area) setCompare({ mix: 1 - (event.clientX - area.left) / area.width });
      }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}
      onWheel={(event) => {
        // La línea tapa el visor: se le pasa la rueda para que el zoom siga funcionando encima
        document.querySelector(".panorama")?.dispatchEvent(new WheelEvent("wheel", event.nativeEvent));
      }}
    >
      <span className="compare-tag compare-tag-from">{title(from)}</span>
      <span className="compare-tag compare-tag-to">{title(to)}</span>
      <span className="compare-grip"><ChevronLeft /><ChevronRight /></span>
    </div>
  );
};

export default CompareLine;
