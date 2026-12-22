import "bootstrap/dist/css/bootstrap.min.css";
import "./styles/app.css";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Info from "./components/Info";
import Panorama from "./components/Panorama";
import CompareLine from "./compare/CompareLine";
import { getCompare, setCompare } from "./compare/compareStore";
import type { PanoramaMultiRes } from "./models/Interfaces";
import panoramas from "./panoramas.json";
import Dock from "./ui/Dock";
import PlacePanel from "./ui/PlacePanel";
import Radar from "./ui/Radar";
import TopBar from "./ui/TopBar";
import { usePlaces } from "./ui/places";
import { getView, goTo } from "./viewer";

const toMultiRes = (id: string, key: string, title: string, view: keyof typeof panoramas): PanoramaMultiRes => {
  const { version, ...size } = panoramas[view];
  return {
    id,
    key,
    title,
    ...size,
    path: "/%l/%s%y_%x",
    fallbackPath: "/fallback/%s",
    extension: `jpg?v=${version}`,
    tileResolution: 512,
  };
};

const todayMultiRes = toMultiRes("today", "scene_today", "", "hoy");

const Main = (): React.JSX.Element => {
  const { t } = useTranslation();
  const places = usePlaces();
  const [sceneId, setSceneId] = useState("1");
  const [placesVisible, setPlacesVisible] = useState(true);
  const [radarVisible, setRadarVisible] = useState(true);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const scenes = useMemo(
    () => [
      toMultiRes("1", "scene_color", t("scene.color"), "color"),
      toMultiRes("2", "scene_bn", t("scene.bn"), "bn"),
      toMultiRes("3", "scene_original", t("scene.original"), "original"),
    ],
    [t]
  );
  const scene = scenes.find(({ id }) => id === sceneId) ?? scenes[0];

  const placeIndex = places.findIndex(({ id }) => id === placeId);
  const place = places[placeIndex];

  const selectPlace = useCallback(
    (id: string) => {
      const next = places.find((item) => item.id === id);
      if (!next) return;
      setPlaceId(id);
      // Se deja en el centro de lo que la ficha no tapa: a la derecha en pantallas anchas, abajo en el móvil
      const { hfov, width, height } = getView();
      const field = Math.min(hfov, width < 760 ? 30 : 45);
      const degrees = field / width;
      goTo(
        width < 760
          ? { yaw: next.yaw, pitch: next.pitch - height * 0.22 * degrees, hfov: field }
          : { yaw: next.yaw + 200 * degrees, pitch: next.pitch, hfov: field }
      );
    },
    [places]
  );

  const closePlace = () => {
    const opener = placeId && document.getElementById(`place-${placeId}`);
    setPlaceId(null);
    if (opener) opener.focus({ preventScroll: true });
  };

  useEffect(() => {
    // Barra espaciadora sobre el panorama: de hacia 1866 a hoy y vuelta
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.code !== "Space" || !(target === document.body || target.classList.contains("panorama"))) return;
      event.preventDefault();
      setCompare({ today: getCompare().today > 0.5 ? 0 : 1 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className={`app${placesVisible ? "" : " no-places"}${place ? " with-panel" : ""}`}>
      <TopBar
        placesVisible={placesVisible}
        radarVisible={radarVisible}
        onTogglePlaces={() => setPlacesVisible((visible) => !visible)}
        onToggleRadar={() => setRadarVisible((visible) => !visible)}
        onInfo={() => setShowInfo(true)}
      />
      <Panorama
        id={`panorama_id_${scene.id}`}
        key={`panorama_key_${scene.id}`}
        multiResScene={scene}
        todayMultiRes={todayMultiRes}
        places={places}
        selectedPlace={placeId}
        onSelectPlace={selectPlace}
      />
      <CompareLine />
      {radarVisible && <Radar places={placesVisible ? places : []} selected={placeId} onSelect={selectPlace} />}
      {place && (
        <PlacePanel
          place={place}
          previous={places[placeIndex - 1]}
          next={places[placeIndex + 1]}
          onSelect={selectPlace}
          onClose={closePlace}
        />
      )}
      <Dock scenes={scenes} currentScene={scene.id} onSelectScene={setSceneId} places={placesVisible ? places : []} />
      <Info show={showInfo} InfoClose={() => setShowInfo(false)} />
    </main>
  );
};

export default Main;
