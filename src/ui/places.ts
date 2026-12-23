import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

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
  /** Texto propio en el idioma actual, para los lugares sin artículo de Wikipedia en él */
  about?: string[];
}

interface Hotspot {
  id: string;
  text: string;
  /** Solo si el nombre cambia en inglés */
  textEn?: string;
  about?: { es?: string[]; en?: string[] };
  yaw: number;
  pitch: number;
  URL: string;
  seen?: "past" | "today";
  gone?: boolean;
  main?: boolean;
}

export const usePlaces = (): Place[] => {
  const { i18n } = useTranslation();
  const lang = i18n.language.startsWith("es") ? "es" : "en";
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);

  useEffect(() => {
    let mounted = true;
    fetch("./hotspots.json")
      .then((response) => response.json())
      .then((items: Hotspot[]) => {
        if (mounted) setHotspots(items);
      })
      .catch((error) => console.error("Error al leer hotspots.json", error));
    return () => {
      mounted = false;
    };
  }, []);

  return useMemo(
    () =>
      hotspots
        .map(({ id, text, textEn, about, yaw, pitch, URL, seen, gone, main }) => ({
          id,
          name: (lang === "en" && textEn) || text,
          yaw,
          pitch,
          url: URL,
          seen,
          gone: Boolean(gone),
          main: Boolean(main),
          about: about?.[lang],
        }))
        .sort((a, b) => a.yaw - b.yaw),
    [hotspots, lang]
  );
};
