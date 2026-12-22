import React, { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { PanoramaMultiRes } from "../models/Interfaces";
import { getView, PanoramaViewer, photoFrame, zoomRange } from "../viewer";
import PlaceLayer from "../ui/PlaceLayer";
import type { Place } from "../ui/places";

interface PanoramaProps {
  id: string;
  multiResScene: PanoramaMultiRes;
  compareMultiRes?: PanoramaMultiRes;
  places: Place[];
  selectedPlace: string | null;
  onSelectPlace: (id: string) => void;
}

const Panorama = ({
  id,
  multiResScene,
  compareMultiRes,
  places,
  selectedPlace,
  onSelectPlace,
}: PanoramaProps): React.JSX.Element => {
  const { t } = useTranslation();

  // Pannellum solo lee la configuración al montarse; la cámara de partida es la que hubiera en la escena anterior
  const config = useMemo(() => {
    const { yaw, pitch, hfov } = getView();
    return {
      autoLoad: true,
      showControls: false,
      showFullscreenCtrl: false,
      yaw,
      pitch,
      hfov,
      ...photoFrame,
      // Los topes, la rueda y los gestos táctiles los lleva viewer/freeCamera.ts
      mouseZoom: false,
      avoidShowingBackground: false,
      maxHfov: zoomRange.max,
      minHfov: zoomRange.min,
      // Los de Pannellum sin Ctrl ni Mayúsculas, que alejaban y acercaban
      capturedKeyNumbers: [27, 37, 38, 39, 40, 61, 65, 68, 83, 87, 107, 109, 173, 187, 189],
      uiText: { loadingLabel: t("common.loading") },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <PanoramaViewer
      id={id}
      sceneId={`reacpanorama_sceneId__${multiResScene.id}`}
      multiResScene={multiResScene}
      compareMultiRes={compareMultiRes}
      config={config}
    >
      <PlaceLayer places={places} selected={selectedPlace} onSelect={onSelectPlace} />
    </PanoramaViewer>
  );
};

export default memo(Panorama);
