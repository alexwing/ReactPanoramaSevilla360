import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowsAngleContract, ArrowsAngleExpand } from "react-bootstrap-icons";
import { getView, goTo, subscribeView } from "../viewer";
import { centerAzimuth, photoEdges } from "../viewer/photoFrame";
import { IconButton } from "./IconButton";
import type { Place } from "./places";
import map from "./radarMap.json";

const rad = Math.PI / 180;
/** Largo del cono en metros: más que la diagonal del mapa */
const reach = 2200;
const [left, top, right, bottom] = map.box;
const positions = map.places as Record<string, number[]>;

const toward = (yaw: number) => {
  const azimuth = (yaw + centerAzimuth) * rad;
  return `${Math.sin(azimuth) * reach} ${-Math.cos(azimuth) * reach}`;
};
const clamp = (yaw: number) => Math.min(photoEdges.yaw, Math.max(-photoEdges.yaw, yaw));

/** Nombres que caben sin pisarse, con el tamaño de letra en metros del mapa */
const fitLabels = (places: Place[], selected: string | null, size: number) => {
  // La esquina del botón cuenta como ocupada
  const taken: number[][] = [[right - size * 3, right, bottom - size * 3, bottom]];
  return places
    .filter(({ main, id }) => main || id === selected)
    .sort((a, b) => Number(b.id === selected) - Number(a.id === selected))
    .flatMap((place) => {
      const [x, y] = positions[place.id];
      const width = place.name.length * size * 0.5;
      const after = x + width + size < right;
      const start = after ? x + size * 0.8 : x - size * 0.8 - width;
      const box = [start, start + width, y - size * 0.6, y + size * 0.6];
      if (start < left || taken.some((other) => box[0] < other[1] && box[1] > other[0] && box[2] < other[3] && box[3] > other[2])) return [];
      taken.push(box);
      return [{ place, x: after ? start : x - size * 0.8, y: y + size * 0.35, anchor: after ? "start" as const : "end" as const }];
    });
};

interface RadarProps {
  places: Place[];
  selected: string | null;
  onSelect: (id: string) => void;
}

/** Mapa desde arriba, con el norte hacia arriba: dónde estaba la cámara y qué parte se está viendo. */
const Radar = ({ places, selected, onSelect }: RadarProps): React.JSX.Element => {
  const { t } = useTranslation();
  const [large, setLarge] = useState(false);
  const [metersPerPixel, setMetersPerPixel] = useState(7);
  const sectionRef = useRef<HTMLElement>(null);
  const coneRef = useRef<SVGPathElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const update = () => {
      const { yaw, hfov } = getView();
      const from = clamp(yaw - hfov / 2);
      const to = clamp(yaw + hfov / 2);
      coneRef.current?.setAttribute("d", `M0 0L${toward(from)}A${reach} ${reach} 0 ${to - from > 180 ? 1 : 0} 1 ${toward(to)}Z`);
    };
    update();
    return subscribeView(update);
  }, []);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const measure = () => setMetersPerPixel((right - left) / section.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  /** Gira la vista hacia el punto del mapa */
  const look = (event: React.PointerEvent<SVGSVGElement>, ms: number) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = left + ((event.clientX - box.left) / box.width) * (right - left);
    const y = top + ((event.clientY - box.top) / box.height) * (bottom - top);
    if (Math.hypot(x, y) < 25) return;
    const yaw = Math.atan2(x, -y) / rad - centerAzimuth;
    goTo({ yaw: ((yaw + 540) % 360) - 180 }, ms);
  };

  const located = places.filter(({ id }) => positions[id]);
  const target = selected ? positions[selected] : undefined;
  const dot = (large ? 4.5 : 2.7) * metersPerPixel;
  const fontSize = 13 * metersPerPixel;

  return (
    <section
      ref={sectionRef}
      className={`radar panel${large ? " radar-large" : ""}`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && large) setLarge(false);
      }}
    >
      <svg
        className="radar-map"
        viewBox={`${left} ${top} ${right - left} ${bottom - top}`}
        role="img"
        aria-label={t("radar.label")}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          look(event, 350);
        }}
        onPointerMove={(event) => {
          if (dragging.current && (event.movementX || event.movementY)) look(event, 0);
        }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      >
        <path className="radar-park" d={map.park} fillRule="evenodd" />
        <path className="radar-water" d={map.water} fillRule="evenodd" />
        <path className="radar-minor" d={map.minor} />
        <path className="radar-major" d={map.major} />
        <path className="radar-landmarks" d={map.landmarks} fillRule="evenodd" />
        <path ref={coneRef} className="radar-cone" />
        {target && <line className="radar-ray" x1={0} y1={0} x2={target[0]} y2={target[1]} />}
        {located.map((place) => {
          const [x, y] = positions[place.id];
          return (
            <circle
              key={place.id}
              className={`radar-place${place.seen ? ` radar-place-${place.seen}` : ""}`}
              cx={x}
              cy={y}
              r={place.id === selected ? dot * 1.6 : dot}
              onPointerDown={(event) => {
                if (!large) return;
                event.stopPropagation();
                onSelect(place.id);
              }}
            />
          );
        })}
        <circle className="radar-camera" r={dot * 1.5} />
        {large && (
          <>
            <text className="radar-river" fontSize={fontSize} textAnchor="middle" dominantBaseline="central" transform="translate(-100 -220) rotate(40)">{t("radar.river")}</text>
            {fitLabels(located, selected, fontSize).map(({ place, x, y, anchor }) => (
              <text key={place.id} x={x} y={y} fontSize={fontSize} textAnchor={anchor}>{place.name}</text>
            ))}
          </>
        )}
      </svg>
      <span className="radar-north" aria-hidden="true">{t("radar.north")}</span>
      <IconButton label={t(large ? "radar.shrink" : "radar.expand")} pressed={large} onClick={() => setLarge(!large)}>
        {large ? <ArrowsAngleContract /> : <ArrowsAngleExpand />}
      </IconButton>
    </section>
  );
};

export default Radar;
