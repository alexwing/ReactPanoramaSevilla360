import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useCompare, type ViewId } from "../compare/compareStore";
import pastStrip from "../images/tira-color.webp";
import todayStrip from "../images/tira-hoy.webp";
import { getView, goTo, subscribeView } from "../viewer";
import { centerAzimuth, photoEdges, photoFrame } from "../viewer/photoFrame";
import type { Place } from "./places";

const bearings = [
  { key: "n", azimuth: 0 },
  { key: "ne", azimuth: 45 },
  { key: "e", azimuth: 90 },
  { key: "se", azimuth: 135 },
];
const percent = (yaw: number) => (yaw / photoFrame.haov + 0.5) * 100;
const clamp = (value: number) => Math.min(photoEdges.yaw, Math.max(-photoEdges.yaw, value));

const stripOf = (view: ViewId) => ({
  src: view === "hoy" ? todayStrip : pastStrip,
  className: view === "bn" || view === "original" ? "strip-gray" : "",
});

/** Tira con el panorama entero: enseña hacia dónde se mira y lleva a cualquier punto. */
const HorizonStrip = ({ places }: { places: Place[] }): React.JSX.Element => {
  const { t } = useTranslation();
  const { from, to, mix } = useCompare();
  const stripRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);

  useEffect(() => {
    const update = () => {
      const { yaw, hfov } = getView();
      const frame = frameRef.current;
      if (!frame) return;
      const left = percent(clamp(yaw - hfov / 2));
      frame.style.left = `${left}%`;
      frame.style.width = `${percent(clamp(yaw + hfov / 2)) - left}%`;
      stripRef.current?.setAttribute("aria-valuenow", String(Math.round((yaw + centerAzimuth + 360) % 360)));
    };
    update();
    return subscribeView(update);
  }, []);

  const yawAt = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return ((event.clientX - box.left) / box.width - 0.5) * photoFrame.haov;
  };

  return (
    <div className="strip-wrap">
      <div className="bearings" aria-hidden="true">
        {bearings.map(({ key, azimuth }) => (
          <span key={key} style={{ left: `${percent(azimuth - centerAzimuth)}%` }}>{t(`strip.${key}`)}</span>
        ))}
      </div>
      <div
        ref={stripRef}
        className="strip"
        role="slider"
        tabIndex={0}
        aria-label={t("strip.label")}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={0}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const { yaw, hfov } = getView();
          const target = yawAt(event);
          const inside = Math.abs(target - yaw) < hfov / 2;
          grab.current = inside ? target - yaw : 0;
          if (!inside) goTo({ yaw: target }, 450);
        }}
        onPointerMove={(event) => {
          if (grab.current !== null && (event.movementX || event.movementY)) goTo({ yaw: yawAt(event) - grab.current }, 0);
        }}
        onPointerUp={() => { grab.current = null; }}
        onPointerCancel={() => { grab.current = null; }}
        onKeyDown={(event) => {
          const { yaw, hfov } = getView();
          const step = { ArrowLeft: -hfov / 6, ArrowRight: hfov / 6, Home: -200, End: 200 }[event.key];
          if (step === undefined) return;
          event.preventDefault();
          goTo({ yaw: yaw + step }, 250);
        }}
      >
        <img {...stripOf(from)} alt="" draggable={false} />
        {mix > 0 && <img {...stripOf(to)} alt="" draggable={false} style={{ opacity: mix }} />}
        {places.map((place) => (
          <i key={place.id} className={place.seen ? `tick-${place.seen}` : ""} style={{ left: `${percent(place.yaw)}%` }} />
        ))}
        <div ref={frameRef} className="strip-frame" />
      </div>
    </div>
  );
};

export default HorizonStrip;
