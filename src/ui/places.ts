import { useEffect, useState } from "react";

/** Punto de interés, a partir de public/hotspots.json. */
export interface Place {
  id: string;
  name: string;
  yaw: number;
  pitch: number;
  url: string;
  /** Ya no existe: se oculta donde se ve la vista actual */
  past: boolean;
  /** Los principales conservan el rótulo cuando no caben todos */
  main: boolean;
}

interface Hotspot {
  id: string;
  text: string;
  yaw: number;
  pitch: number;
  URL: string;
  cssClass?: string;
  main?: boolean;
}

export const usePlaces = (): Place[] => {
  const [places, setPlaces] = useState<Place[]>([]);

  useEffect(() => {
    let mounted = true;
    fetch("./hotspots.json")
      .then((response) => response.json())
      .then((hotspots: Hotspot[]) => {
        if (!mounted) return;
        setPlaces(
          hotspots
            .map(({ id, text, yaw, pitch, URL, cssClass, main }) => ({
              id,
              name: text,
              yaw,
              pitch,
              url: URL,
              past: Boolean(cssClass?.includes("past-only")),
              main: Boolean(main),
            }))
            .sort((a, b) => a.yaw - b.yaw)
        );
      })
      .catch((error) => console.error("Error al leer hotspots.json", error));
    return () => {
      mounted = false;
    };
  }, []);

  return places;
};
