import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, BoxArrowUpRight, XLg } from "react-bootstrap-icons";
import { isWikipedia, loadSummary, type WikiSummary } from "../services/wikipedia";
import { IconButton } from "./IconButton";
import type { Place } from "./places";

const eraNote = ({ seen, gone }: Place) => (gone ? "place.gone" : seen === "past" ? "place.hidden" : seen === "today" ? "place.later" : null);

const closeTime = 190;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface PlacePanelProps {
  place: Place;
  previous?: Place;
  next?: Place;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** Ficha de un lugar, junto al panorama: no lo tapa ni lo bloquea. */
const PlacePanel = ({ place, previous, next, onSelect, onClose }: PlacePanelProps): React.JSX.Element => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith("es") ? "es" : "en";
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const height = useRef(0);
  const [closing, setClosing] = useState(false);
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; summary: WikiSummary | null }>({ status: "loading", summary: null });
  const external = !isWikipedia(place.url);

  useEffect(() => {
    setClosing(false);
    headingRef.current?.focus({ preventScroll: true });
  }, [place.id]);

  useEffect(() => {
    if (external) return;
    let current = true;
    setState({ status: "loading", summary: null });
    loadSummary(place.url, lang)
      .then((summary) => current && setState({ status: summary ? "ready" : "error", summary }))
      .catch((error) => {
        console.error(error);
        if (current) setState({ status: "error", summary: null });
      });
    return () => {
      current = false;
    };
  }, [place.url, lang, external]);

  // Los vecinos se piden por adelantado para que las flechas no tengan que esperar
  useEffect(() => {
    if (state.status !== "ready") return;
    [previous, next].forEach((other) => {
      if (other && isWikipedia(other.url)) loadSummary(other.url, lang).catch(() => undefined);
    });
  }, [state.status, previous, next, lang]);

  // Al cambiar el contenido, la ficha crece o encoge hasta su nuevo alto en vez de saltar
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const before = height.current;
    height.current = panel.offsetHeight;
    if (before && Math.abs(before - height.current) > 2 && !still()) {
      panel.animate({ height: [`${before}px`, `${height.current}px`] }, { duration: 280, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
    }
  }, [place.id, state.status]);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(onClose, still() ? 0 : closeTime);
    return () => clearTimeout(timer);
  }, [closing, onClose]);

  const close = () => setClosing(true);

  const { status, summary } = state;
  const note = eraNote(place);
  const source = summary?.url ?? place.url;
  const paragraphs = place.about ?? summary?.paragraphs;
  const inSpanish = lang === "en" && !source.includes("//en.wikipedia.org/");

  return (
    <aside
      ref={panelRef}
      className={`place-panel panel${closing ? " place-panel-closing" : ""}`}
      aria-labelledby="place-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <IconButton label={t("place.close")} className="place-close" onClick={close}><XLg /></IconButton>
      <div className="place-body" key={place.id}>
        {!external && status === "loading" && <div className="place-skeleton place-skeleton-image" />}
        {summary?.image && <img className="place-reveal" src={summary.image} alt="" />}
        <div className="place-text">
          {note && <p className="place-era">{t(note)}</p>}
          <h2 id="place-title" ref={headingRef} tabIndex={-1}>{place.name}</h2>
          {external ? (
            place.about?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
          ) : (
            <div aria-live="polite" aria-busy={status === "loading"}>
              {status === "loading" && (
                <>
                  <span className="visually-hidden">{t("common.loading")}</span>
                  {[100, 94, 98, 90, 60].map((width) => <div key={width} className="place-skeleton place-skeleton-line" style={{ width: `${width}%` }} />)}
                </>
              )}
              {status === "error" && !place.about && <p className="place-note">{t("wikiInfo.notFound")}</p>}
              {status !== "loading" && paragraphs?.map((paragraph, index) => <p key={index} className="place-reveal">{paragraph}</p>)}
            </div>
          )}
          <a href={source} target="_blank" rel="noreferrer">
            {external
              ? t("place.readAt", { site: new URL(place.url).hostname.replace(/^www\./, "") })
              : t(inSpanish ? "place.readWikipediaEs" : "place.readWikipedia")}
            <BoxArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
      <nav aria-label={t("place.nav")}>
        <button type="button" disabled={!previous} onClick={() => previous && onSelect(previous.id)}>
          <ArrowLeft aria-hidden="true" /><span>{previous?.name}</span>
        </button>
        <button type="button" disabled={!next} onClick={() => next && onSelect(next.id)}>
          <span>{next?.name}</span><ArrowRight aria-hidden="true" />
        </button>
      </nav>
    </aside>
  );
};

export default PlacePanel;
