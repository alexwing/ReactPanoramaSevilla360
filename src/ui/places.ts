import { useEffect, useState } from "react";

/** Punto de interés, a partir de public/hotspots.json. */
export interface Place {
  id: string;
  name: string;
  yaw: number;
  pitch: number;
  url: string;
  /** Época en la que se ve; sin ella, en las dos. Donde no se ve, no se rotula */
  seen?: "past" | "today";
  /** Ha desaparecido (los demás que hoy no se ven siguen en pie, tapados por otros edificios) */
  gone: boolean;
  /** Los principales conservan el rótulo cuando no caben todos */
  main: boolean;
}

interface Hotspot {
  id: string;
  text: string;
  yaw: number;
  pitch: number;
  URL: string;
  seen?: "past" | "today";
  gone?: boolean;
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
            .map(({ id, text, yaw, pitch, URL, seen, gone, main }) => ({
              id,
              name: text,
              yaw,
              pitch,
              url: URL,
              seen,
              gone: Boolean(gone),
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
