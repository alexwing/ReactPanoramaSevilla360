import React, { useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { setCookie } from "react-simple-cookie-store";
import {
  ArrowCounterclockwise,
  DashLg,
  Fullscreen,
  FullscreenExit,
  GeoAlt,
  GeoAltFill,
  InfoLg,
  Map,
  MapFill,
  Moon,
  PlusLg,
  Sun,
} from "react-bootstrap-icons";
import ThemeContext from "../components/ThemeProvider";
import { ConfigService } from "../services/configService";
import { goTo, initialCamera, zoomBy } from "../viewer";
import { IconButton } from "./IconButton";

interface TopBarProps {
  placesVisible: boolean;
  radarVisible: boolean;
  onTogglePlaces: () => void;
  onToggleRadar: () => void;
  onInfo: () => void;
}

const TopBar = ({ placesVisible, radarVisible, onTogglePlaces, onToggleRadar, onInfo }: TopBarProps): React.JSX.Element => {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useContext(ThemeContext);
  const [fullscreen, setFullscreen] = useState(false);
  const otherLang = i18n.language.startsWith("es") ? "en" : "es";

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.title = t("common.share.title");
  }, [i18n.language, t]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setCookie("theme", next, ConfigService.cookieDays);
  };

  const toggleLang = () => {
    setCookie("puzzleLanguage", otherLang, ConfigService.cookieDays);
    i18n.changeLanguage(otherLang);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  };

  return (
    <header className="top-bar">
      <div className="caption panel">
        <h1>{t("topMenu.title")}</h1>
        <p>{t("topMenu.author")}</p>
      </div>
      <div className="tools">
        <div className="tool-group panel only-wide">
          <IconButton label={t("topMenu.zoomOut")} onClick={() => zoomBy(1 / 0.7)}><DashLg /></IconButton>
          <IconButton label={t("topMenu.zoomIn")} onClick={() => zoomBy(0.7)}><PlusLg /></IconButton>
        </div>
        <div className="tool-group panel">
          <IconButton label={t("topMenu.resetView")} onClick={() => goTo(initialCamera)}><ArrowCounterclockwise /></IconButton>
          <IconButton label={t("topMenu.pois")} pressed={placesVisible} onClick={onTogglePlaces}>
            {placesVisible ? <GeoAltFill /> : <GeoAlt />}
          </IconButton>
          <IconButton label={t("radar.toggle")} pressed={radarVisible} onClick={onToggleRadar}>
            {radarVisible ? <MapFill /> : <Map />}
          </IconButton>
          {document.fullscreenEnabled && (
            <IconButton className="only-wide" label={t(fullscreen ? "topMenu.exitFullscreen" : "topMenu.fullscreen")} onClick={toggleFullscreen}>
              {fullscreen ? <FullscreenExit /> : <Fullscreen />}
            </IconButton>
          )}
          <IconButton label={t(theme === "light" ? "topMenu.dark" : "topMenu.light")} onClick={toggleTheme}>
            {theme === "light" ? <Moon /> : <Sun />}
          </IconButton>
          <IconButton label={otherLang === "en" ? "English" : "Español"} onClick={toggleLang}>
            <b lang={otherLang}>{otherLang.toUpperCase()}</b>
          </IconButton>
          <IconButton label={t("topMenu.about")} onClick={onInfo}><InfoLg /></IconButton>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
