import React, { useEffect, useState } from "react";
import Modal from "react-bootstrap/Modal";
import "../i18n/config";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";

import { getLang } from "../lib/Utils";
import { PuzzleService } from "../services/puzzleService";

interface PrivacyProps {
  showIn: boolean;
  setShowIn: (show: boolean) => void;
}

function Privacy({ showIn, setShowIn }: PrivacyProps): React.JSX.Element | null {
  const [markdown, setMarkdown] = useState("");
  const { t } = useTranslation();

  function handleClose() {
    setShowIn(false);
  }

  useEffect(() => {
    if (!showIn) {
      return;
    }
    const lang = getLang() === "es" ? "ES" : "EN";
    PuzzleService.getResource(`./doc/privacy${lang}.md`).then((response) => {
      setMarkdown(response);
    });
  }, [showIn]);

  return (
    <React.Fragment>
      <Modal
        show={showIn}
        size="lg"
        aria-labelledby="privacy-title"
        scrollable
        centered
        onHide={handleClose}
        className="infoModal"
      >
        <Modal.Header closeButton closeLabel={t("common.close")}>
          <Modal.Title id="privacy-title">{t("common.privacy")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
              <ReactMarkdown
                components={{
                  a: ({ node, ...props }) => (
                    <a {...props} target="_blank" rel="noopener noreferrer" />
                  ),
                }}
              >
                {markdown}
              </ReactMarkdown>
        </Modal.Body>
      </Modal>
    </React.Fragment>
  );
}
export default Privacy;
