import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import { ChevronExpand } from "react-bootstrap-icons";

/** Dos imágenes con el mismo encuadre y una línea que se arrastra entre ellas. */
const BeforeAfter = ({ before, after, label }: { before: string; after: string; label: string }): React.JSX.Element => {
  const [cut, setCut] = useState(50);
  return (
    <div className="before-after" style={{ "--cut": `${cut}%` } as React.CSSProperties}>
      <img src={before} alt="" />
      <img src={after} alt="" />
      <ChevronExpand aria-hidden="true" />
      <input type="range" min={0} max={100} value={cut} aria-label={label} onChange={(event) => setCut(Number(event.target.value))} />
    </div>
  );
};

/** Texto con ilustraciones. `![pie](a "b")` es un comparador; varias imágenes en un párrafo, columnas. */
const Story = ({ children }: { children: string }): React.JSX.Element => (
  <div className="story">
    <ReactMarkdown
      components={{
        p: ({ node, children: content }) => {
          const parts = node?.children.filter((child) => child.type !== "text" || child.value.trim()) ?? [];
          const onlyImages = parts.length > 0 && parts.every((child) => child.type === "element" && child.tagName === "img");
          // Una <figure> no puede ir dentro de un <p>
          return onlyImages ? <div className="figures">{content}</div> : <p>{content}</p>;
        },
        img: ({ src, alt = "", title }) => (
          <figure>
            {title ? <BeforeAfter before={String(src)} after={title} label={alt} /> : <img src={src} alt="" />}
            <figcaption>{alt}</figcaption>
          </figure>
        ),
      }}
    >
      {children}
    </ReactMarkdown>
  </div>
);

export default Story;
