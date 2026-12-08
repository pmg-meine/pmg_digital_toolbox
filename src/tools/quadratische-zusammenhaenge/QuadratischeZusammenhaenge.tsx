import { useEffect, useRef } from "react";

function EmbeddedExercise({ file, title }: { file: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const url = `${import.meta.env.BASE_URL}quadratische-zusammenhaenge/${file}.html`;

  function syncTheme() {
    const documentElement = frame.current?.contentDocument?.documentElement;
    if (documentElement) {
      documentElement.dataset.theme = document.documentElement.dataset.theme || "light";
    }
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
        <iframe className="datatype-visualizer" ref={frame} src={url} title={title} onLoad={syncTheme} />
      </div>
    </div>
  );
}

export function Horizontal() { return <EmbeddedExercise file="1" title="Normalparabel horizontal verschieben" />; }
export function Verschieben() { return <EmbeddedExercise file="2" title="Normalparabel verschieben" />; }
export function VertikalHorizontal() { return <EmbeddedExercise file="3" title="Normalparabel vertikal oder horizontal verschieben" />; }
export function Nullstellen() { return <EmbeddedExercise file="4" title="Nullstellen der Normalparabel" />; }
export function Gleichungen() { return <EmbeddedExercise file="5" title="Quadratische Gleichungen lösen" />; }
export function Achsenabschnitt() { return <EmbeddedExercise file="6" title="y-Achsenabschnitt der verschobenen Normalparabel" />; }
