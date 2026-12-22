import React, { useEffect, useState } from "react";
import Modal from "react-bootstrap/Modal";
import "../i18n/config";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";

import { getLang } from "../lib/Utils";
import { Heart, Github } from "react-bootstrap-icons";
import {
  FacebookShareButton,
  FacebookIcon,
  EmailShareButton,
  EmailIcon,
  TwitterShareButton,
  TwitterIcon,
  LinkedinShareButton,
  LinkedinIcon,
  WhatsappShareButton,
  WhatsappIcon,
  TelegramShareButton,
  TelegramIcon,
} from "react-share";
import { PuzzleService } from "../services/puzzleService";
import Privacy from "./Privacy";
//to function hooks

interface InfoProps {
  show: boolean;
  InfoClose: () => void;
}

function Info({ show = false, InfoClose }: InfoProps): React.JSX.Element | null {
  const [showIn, setShowIn] = useState(false);
  const [markdown, setMarkdown] = useState("");
  const { t } = useTranslation();
  const [showInPrivacy, setShowInPrivacy] = useState(false);

  useEffect(() => {
    setShowIn(show);
  }, [show]);

  function handleClose() {
    InfoClose();
  }

  useEffect(() => {
    if (!showIn) {
      return;
    }
    const lang = getLang() === "es" ? "ES" : "EN";
    PuzzleService.getResource(`./doc/about${lang}.md`).then((response) => {
      setMarkdown(response);
    });
  }, [showIn]);

  const url = `${window.location.origin}/`;
  const quote = t("info.quote");
  const hashtag = t("common.share.hashtag");
  const title = t("common.share.title");

  return !markdown ? null : (
    <React.Fragment>
      <Privacy showIn={showInPrivacy} setShowIn={setShowInPrivacy} />
      <Modal
        show={showIn && !showInPrivacy}
        size="lg"
        aria-labelledby="info-title"
        scrollable
        centered
        onHide={handleClose}
        className="infoModal"
      >
        <Modal.Header closeButton closeLabel={t("common.close")}>
          <Modal.Title id="info-title">{t("topMenu.title")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ReactMarkdown>{markdown}</ReactMarkdown>
          <div className="old-views">
            {(["caption1", "caption2"] as const).map((caption, index) => (
              <figure key={caption}>
                <img src={`./images/1860_0${index + 1}.jpg`} alt="" />
                <figcaption>{t(`info.${caption}`)}</figcaption>
              </figure>
            ))}
          </div>
          <div className="share">
              <h3>{t("info.share")}</h3>
              <EmailShareButton url={url} subject={title} body={quote}>
                <EmailIcon size={40} round={true} />
              </EmailShareButton>
              <FacebookShareButton url={url} hashtag={hashtag}>
                <FacebookIcon size={40} round={true} />
              </FacebookShareButton>
              <TwitterShareButton
                url={url}
                title={quote}
                hashtags={hashtag.split(",")}
              >
                <TwitterIcon size={40} round={true} />
              </TwitterShareButton>
              <LinkedinShareButton
                url={url}
                title={title}
                summary={quote}
                source={title}
              >
                <LinkedinIcon size={40} round={true} />
              </LinkedinShareButton>
              <WhatsappShareButton url={url} title={quote}>
                <WhatsappIcon size={40} round={true} />
              </WhatsappShareButton>
              <TelegramShareButton url={url} title={quote}>
                <TelegramIcon size={40} round={true} />
              </TelegramShareButton>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <a href="https://github.com/alexwing/ReactPanoramaSevilla360" target="_blank" rel="noreferrer">
            <Github size={18} aria-hidden="true" /> GitHub
          </a>
          <a href="https://aaranda.es/en/mappuzzle-gl-en/" target="_blank" rel="noreferrer">aaranda.es</a>
          <a href="https://github.com/sponsors/alexwing" target="_blank" rel="noreferrer">
            <Heart size={18} aria-hidden="true" /> {t("common.donate")}
          </a>
          <button type="button" onClick={() => setShowInPrivacy(true)}>{t("common.privacy")}</button>
        </Modal.Footer>
      </Modal>
    </React.Fragment>
  );
}
export default Info;
