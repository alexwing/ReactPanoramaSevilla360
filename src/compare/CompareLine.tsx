import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "react-bootstrap-icons";
import { setCompare, useCompare } from "./compareStore";

/** Línea arrastrable de la cortina. Con todo en «hacia 1866» asoma por la derecha para que se vea que se puede tirar de ella. */
const CompareLine = (): React.JSX.Element | null => {
  const { t } = useTranslation();
  const { mode, today } = useCompare();
  const dragging = useRef(false);
  if (mode !== "curtain") return null;

  return (
    <div
      className="compare-line"
      style={{ left: `${(1 - today) * 100}%` }}
      data-both={today > 0.02 && today < 0.98}
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = true;
      }}
      onPointerMove={(event) => {
        const area = event.currentTarget.parentElement?.getBoundingClientRect();
        if (dragging.current && area) setCompare({ today: 1 - (event.clientX - area.left) / area.width });
      }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}
      onWheel={(event) => {
        // La línea tapa el visor: se le pasa la rueda para que el zoom siga funcionando encima
        document.querySelector(".panorama")?.dispatchEvent(new WheelEvent("wheel", event.nativeEvent));
      }}
    >
      <span className="compare-tag compare-tag-past">{t("compare.past")}</span>
      <span className="compare-tag compare-tag-today">{t("compare.today")}</span>
      <span className="compare-grip"><ChevronLeft /><ChevronRight /></span>
    </div>
  );
};

export default CompareLine;
