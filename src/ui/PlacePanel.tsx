import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, BoxArrowUpRight, XLg } from "react-bootstrap-icons";
import { isWikipedia, readWikipedia, type WikiSummary } from "../services/wikipedia";
import { IconButton } from "./IconButton";
import type { Place } from "./places";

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
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; summary: WikiSummary | null }>({ status: "loading", summary: null });
  const external = !isWikipedia(place.url);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [place.id]);

  useEffect(() => {
    if (external) return;
    const request = new AbortController();
    setState({ status: "loading", summary: null });
    readWikipedia(place.url, lang, request.signal)
      .then((summary) => setState({ status: summary ? "ready" : "error", summary }))
      .catch((error) => {
        if (!request.signal.aborted) {
          console.error(error);
          setState({ status: "error", summary: null });
        }
      });
    return () => request.abort();
  }, [place.url, lang, external]);

  const { status, summary } = state;
  const source = summary?.url ?? place.url;

  return (
    <aside
      className="place-panel panel"
      aria-labelledby="place-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <IconButton label={t("place.close")} className="place-close" onClick={onClose}><XLg /></IconButton>
      <div className="place-body" key={place.id}>
        {summary?.image && <img src={summary.image} alt="" />}
        {place.past && <p className="place-gone">{t("place.past")}</p>}
        <h2 id="place-title" ref={headingRef} tabIndex={-1}>{place.name}</h2>
        {external ? (
          <p>{t("place.external")}</p>
        ) : (
          <div aria-live="polite" aria-busy={status === "loading"}>
            {status === "loading" && <p className="place-note">{t("common.loading")}</p>}
            {status === "error" && <p className="place-note">{t("wikiInfo.notFound")}</p>}
            {summary?.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </div>
        )}
        <a href={source} target="_blank" rel="noreferrer">
          {external ? t("place.readAt", { site: new URL(place.url).hostname.replace(/^www\./, "") }) : t("place.readWikipedia")}
          <BoxArrowUpRight aria-hidden="true" />
        </a>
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
