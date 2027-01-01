import { onlineIde } from "../onlineIde";

export default function AbstractDatatypeVisualizer() {
  return (
    <div className="sim-content datatype-content">
      <p>
        Untersuche DynArray und Stapel mit Java und verfolge ihre Zustände im
        Debugger. Die Anwendung läuft direkt im Browser.
      </p>
      <p>
        <a href={onlineIde.visualizer} target="_blank" rel="noopener noreferrer">
          Visualizer in einem neuen Fenster öffnen ↗
        </a>
      </p>
      <div className="datatype-workspace">
        <iframe
          className="datatype-visualizer"
          src={onlineIde.visualizer}
          title="Visualisierung abstrakter Datentypen mit Java-IDE"
          loading="lazy"
          allowFullScreen
        />
      </div>
    </div>
  );
}
