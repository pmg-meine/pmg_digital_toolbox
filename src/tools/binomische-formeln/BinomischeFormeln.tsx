import { useEffect, useRef } from "react";

const url = `${import.meta.env.BASE_URL}binomische-formeln/index.html`;

export default function BinomischeFormeln() {
  const frame = useRef<HTMLIFrameElement>(null);

  function syncTheme() {
    const frameDocument = frame.current?.contentDocument;
    if (!frameDocument?.head || !frameDocument.documentElement) return;

    let style = frameDocument.getElementById("toolbox-theme");
    if (!style) {
      style = frameDocument.createElement("style");
      style.id = "toolbox-theme";
      style.textContent = `
        html[data-theme="dark"] body { background: #211b29; color: #f4edf8; }
        html[data-theme="dark"] .card, html[data-theme="dark"] .tabs button.active { background: #302638; color: #f4edf8; }
        html[data-theme="dark"] .tabs button { background: #51435c; color: #fff; }
        html[data-theme="dark"] legend, html[data-theme="dark"] .instr,
        html[data-theme="dark"] .small, html[data-theme="dark"] .score { color: #e0d5e6; }
        html[data-theme="dark"] input.num, html[data-theme="dark"] select { background: #211b29; color: #fff; }
        html[data-theme="dark"] input.num:disabled { background: #51435c; }
        html[data-theme="dark"] input.ok, html[data-theme="dark"] input.bad { color: #1d2a3a; }
        html[data-theme="dark"] .box { color: #1d2a3a; }
      `;
      frameDocument.head.appendChild(style);
    }
    frameDocument.documentElement.dataset.theme = document.documentElement.dataset.theme || "light";
  }

  useEffect(() => {
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sim-content datatype-content">
      <p><a href={url} target="_blank" rel="noopener noreferrer">Übung in einem neuen Fenster öffnen ↗</a></p>
      <div className="datatype-workspace">
        <iframe className="datatype-visualizer" ref={frame} src={url} title="Binomische Formeln üben" onLoad={syncTheme} />
      </div>
    </div>
  );
}
