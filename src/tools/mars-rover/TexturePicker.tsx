import { useEffect, useRef, useState } from "react";
import { closeTextures, readTextures, type Textures } from "./textures";

export function TexturePicker({
  change,
}: {
  change: (textures?: Textures) => void;
}) {
  const [status, setStatus] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const active = useRef<Textures>(undefined);
  const generation = useRef(0);

  useEffect(
    () => () => {
      generation.current++;
      if (active.current) closeTextures(active.current);
    },
    [],
  );

  async function load(file: File) {
    const request = ++generation.current;
    setStatus("Vorlage wird gelesen …");
    try {
      const textures = await readTextures(file);
      if (request !== generation.current) {
        closeTextures(textures);
        return;
      }
      active.current = textures;
      change(textures);
      setStatus("Originalgrafiken aktiv.");
    } catch (error) {
      setStatus(
        error instanceof Error && error.message.startsWith("Bitte")
          ? error.message
          : "Grafiken konnten nicht geladen werden. Bitte einen aktuellen Browser verwenden.",
      );
    }
  }

  return (
    <details>
      <summary>Originalgrafiken</summary>
      <p>
        Wähle die ZIP-Vorlage des Planetenszenarios. Die Bilder bleiben nur für
        diese Sitzung im Browser.
      </p>
      <input
        ref={fileInput}
        hidden
        type="file"
        accept=".zip"
        aria-label="Planetenszenario als ZIP"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void load(file);
          event.target.value = "";
        }}
      />
      {active.current ? (
        <button
          className="secondary-button"
          onClick={() => {
            if (active.current) closeTextures(active.current);
            active.current = undefined;
            change(undefined);
            setStatus("");
          }}
        >
          Standardgrafiken verwenden
        </button>
      ) : (
        <button
          className="secondary-button"
          onClick={() => fileInput.current?.click()}
        >
          ZIP auswählen
        </button>
      )}
      <p aria-live="polite">{status}</p>
    </details>
  );
}
