import React, { useEffect, useRef } from "react";
import { eraOf, getCompare, subscribeCompare } from "../compare/compareStore";
import { getView, goTo, startDrag, subscribeView } from "../viewer/viewStore";
import type { Place } from "./places";

const rad = Math.PI / 180;
const stems = [16, 44, 72];
const labelHeight = 24;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const overlap = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

interface PlaceLayerProps {
  places: Place[];
  selected: string | null;
  onSelect: (id: string) => void;
}

/** Rótulos de los lugares sobre el horizonte. Se colocan en alturas escalonadas; el que no cabe se queda en punto. */
const PlaceLayer = ({ places, selected, onSelect }: PlaceLayerProps): React.JSX.Element => {
  const layerRef = useRef<HTMLDivElement>(null);
  const pressed = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const items = places.map((place, index) => {
      const element = layer.children[index] as HTMLElement;
      return { place, element, width: (element.querySelector("span") as HTMLElement).offsetWidth };
    });
    const byRank = [...items].sort((a, b) => Number(b.place.main) - Number(a.place.main));

    const update = () => {
      const { yaw, pitch, hfov, width, height } = getView();
      if (!width) return;
      const { mode, from, to, mix } = getCompare();
      const scale = width / 2 / Math.tan((hfov * rad) / 2);
      const sin = Math.sin(pitch * rad);
      const cos = Math.cos(pitch * rad);
      const levels = height < 560 ? 1 : stems.length;
      const taken: Box[] = [];

      byRank.forEach(({ place, element, width: labelWidth }) => {
        const elevation = place.pitch * rad;
        const turn = (place.yaw - yaw) * rad;
        const across = Math.cos(elevation) * Math.sin(turn);
        const ahead = Math.cos(elevation) * Math.cos(turn);
        const depth = ahead * cos + Math.sin(elevation) * sin;
        const x = width / 2 + (across / depth) * scale;
        const y = height / 2 - ((Math.sin(elevation) * cos - ahead * sin) / depth) * scale;
        const behind = depth < 0.05;
        const second = mode === "fade" ? mix > 0.5 : mix === 1 || (mix > 0 && x / width > 1 - mix);
        const era = eraOf(second ? to : from);
        const hidden = behind || (place.seen !== undefined && place.seen !== era);
        element.style.visibility = hidden ? "hidden" : "";
        if (hidden) return;

        element.style.transform = `translate(${x}px, ${y}px)`;
        const label = { left: x - labelWidth / 2 - 5, right: x + labelWidth / 2 + 5 };
        const dot = { left: x - 7, right: x + 7 };
        const level = stems.slice(0, levels).findIndex((stem) => {
          const plate = { ...label, top: y - stem - labelHeight, bottom: y - stem };
          const pole = { ...dot, top: y - stem, bottom: y + 7 };
          return !taken.some((other) => overlap(plate, other) || overlap(pole, other));
        });
        element.classList.toggle("place-dot-only", level < 0);
        const stem = stems[Math.max(0, level)];
        element.style.setProperty("--stem", `${stem}px`);
        if (level >= 0) taken.push({ ...label, top: y - stem - labelHeight, bottom: y - stem }, { ...dot, top: y - stem, bottom: y + 7 });
      });
    };

    update();
    const undo = [subscribeView(update), subscribeCompare(update)];
    return () => undo.forEach((stop) => stop());
  }, [places]);

  return (
    <div className="place-layer" ref={layerRef}>
      {places.map((place) => (
        <button
          key={place.id}
          id={`place-${place.id}`}
          type="button"
          className={`place${place.seen ? ` place-${place.seen}` : ""}`}
          aria-pressed={selected === place.id}
          onMouseDown={(event) => {
            // Si se arrastra empezando sobre un rótulo, el panorama se mueve igual
            pressed.current = { x: event.clientX, y: event.clientY };
            startDrag(event.nativeEvent);
          }}
          onClick={(event) => {
            const dragged = Math.hypot(event.clientX - pressed.current.x, event.clientY - pressed.current.y) > 5;
            if (event.detail === 0 || !dragged) onSelect(place.id);
          }}
          onFocus={(event) => {
            // Al llegar con el tabulador a uno que está fuera de la pantalla, la vista va hasta él
            const { yaw, hfov } = getView();
            if (event.currentTarget.matches(":focus-visible") && Math.abs(place.yaw - yaw) > hfov * 0.45) goTo({ yaw: place.yaw }, 500);
          }}
        >
          <span>{place.name}</span>
        </button>
      ))}
    </div>
  );
};

export default PlaceLayer;
