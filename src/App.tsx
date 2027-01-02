import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation, useParams } from "react-router-dom";
import ToolCatalogue from "./components/ToolCatalogue";
import { tools } from "./data/tools";
import VersionSelector from "./components/VersionSelector";
import { channel, readDeveloperMode, saveDeveloperMode } from "./versioning/versions";

function Home() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">
          <span className="eyebrow-dot"></span> PHILIPP MELANCHTHON GYMNASIUM
          MEINE
        </p>
        <h1>
          Entdecken. Verstehen.
          <br />
          <span className="violet-text">Ausprobieren.</span>
        </h1>
        <p className="hero-copy">
          Digitale Werkzeuge und interaktive Simulationen für einen
          anschaulichen Unterricht – direkt im Browser, ohne Anmeldung.
        </p>
        <div className="hero-tags">
          <span>✓ iPad & Computer</span>
          <span>✓ Ohne Installation</span>
          <span>✓ Ohne Anmeldung</span>
          <span>✓ Ohne Tracking</span>
        </div>
        <div className="decor-orbit" aria-hidden="true">
          <span>∑</span>
          <span>⚡</span>
          <span>&lt;/&gt;</span>
        </div>
      </section>
      <section className="catalogue-section" aria-label="Werkzeugkatalog">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DEINE WERKZEUGKISTE</p>
            <h2>
              Alle Werkzeuge{" "}
              <span className="count-marker">{tools.length}</span>
            </h2>
          </div>
          <p>Fach auswählen oder gezielt nach einem Thema suchen.</p>
        </div>
        <ToolCatalogue tools={tools} />
      </section>
      <section className="contribute-band">
        <div>
          <p className="eyebrow">VON LEHRKRÄFTEN · FÜR DEN UNTERRICHT</p>
          <h2>Eine Idee für ein neues Tool?</h2>
          <p>Die Toolbox wächst mit guten Ideen aus dem Kollegium.</p>
        </div>
        <Link className="primary-button" to="/ueber">
          Mitmachen <span aria-hidden="true">→</span>
        </Link>
      </section>
    </>
  );
}

function About() {
  return (
    <>
      <section className="simple-page">
        <Link className="back-link" to="/">
          ← Zurück zur Toolbox
        </Link>
        <p className="eyebrow">GEMEINSAM ENTWICKELN</p>
        <h1>Ein Werkzeugkasten für alle Fächer.</h1>
        <p className="large-paragraph">
          Die PMG Digital Toolbox sammelt kleine, interaktive
          Unterrichtswerkzeuge an einem zentralen Ort. Alle Anwendungen laufen
          direkt im Browser, auf iPad und Computer.
        </p>
        <div className="teacher-info">
          <div>
            <h2>Für das Kollegium</h2>
            <p>
              Die Werkzeuge sind frei zugänglich. Teile einfach einen Link im
              Unterricht oder projiziere die Simulation über den Beamer.
            </p>
          </div>
          <div>
            <h2>Neue Ideen einbringen</h2>
            <p>
              Im GitHub-Repository können vorhandene Tools verbessert und neue
              Module ergänzt werden. Das README erklärt den Ablauf.
            </p>
          </div>
        </div>
        <Link className="primary-button" to="/">
          Werkzeuge entdecken →
        </Link>
      </section>
    </>
  );
}

function Privacy({ onResetTheme }: { onResetTheme: () => void }) {
  const [message, setMessage] = useState("");
  function removeThemes() {
    onResetTheme();
    try { localStorage.removeItem("virtual-memory-visualizer-theme"); setMessage("Theme-Einstellungen entfernt."); }
    catch { setMessage("Der Browserspeicher ist nicht verfügbar."); }
  }
  return <section className="simple-page">
    <Link className="back-link" to="/">← Zurück zur Toolbox</Link>
    <h1>Datenschutz</h1>
    <p>Stand: 31. Dezember 2026</p>
    <h2>Kontakt und Verantwortung</h2>
    <p>Philipp Melanchthon Gymnasium Meine, Neue Straße 1, 38527 Meine, Telefon 05304 909250, sekretariat@pmg-meine.de, Maik Begoin (maik.begoin@pmg-meine.de) als örtlicher Datenschutzbeauftragter. Datenschutzgesetz der Evangelischen Kirche in Deutschland (DSG-EKD) ist geltende Rechtsgrundlage und Informationspflicht, insbesondere nach § 17 DSG-EKD.</p>
    <p><a href="https://pmg-meine.de/datenschutz/" rel="noreferrer">Datenschutzinformationen der Schule</a> · <a href="https://pmg-meine.de/impressum/" rel="noreferrer">Impressum der Schule</a></p>
    <h2>Bereitstellung</h2>
    <p>Die Toolbox wird über GitHub Pages bereitgestellt. Beim Laden der Seite und ihrer Ressourcen erhält GitHub die IP-Adresse und technische Anfragedaten. GitHub dokumentiert die Speicherung von IP-Adressen zu Sicherheitszwecken. Dabei können Daten international übertragen werden. Rechtsgrundlage, Speicherdauer und vertragliche Einzelheiten für diese Bereitstellung müssen noch geklärt werden. Weitere Informationen: <a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection" rel="noreferrer">GitHub Pages</a> und <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noreferrer">GitHub-Datenschutz</a>.</p>
    <h2>Verarbeitung im Browser</h2>
    <p>Simulationen, SQL-Ausführung, Java-Kompilierung und -Ausführung, Datenstrukturvisualisierung sowie PDF- und QR-Code-Erstellung erfolgen lokal im Browser. Das Laden der Anwendung benötigt dennoch Netzwerkanfragen. Selbst geschriebene Programme können bei bewusster Nutzung entsprechender Schnittstellen Netzwerkanfragen auslösen. Bitte keine echten personenbezogenen Daten in den SQL Explorer eingeben.</p>
    <p>Der mBot2-Simulator lädt die vorgegebenen Szenarien, Bodentexturen und bei Bedarf die optionale 3D-Ansicht als Ressourcen derselben Website. Der MicroPython-Editor und die WebAssembly-Laufzeit werden bei Bedarf von derselben Website geladen. MicroPython läuft in einem separaten Web Worker. Steuerung, Sensormessungen, Blockly- und MicroPython-Programme werden lokal im Arbeitsspeicher verarbeitet. Blockly und seine Ressourcen werden erst bei Auswahl der Programmieroberfläche von derselben Website geladen. Auf ausdrücklichen Wunsch kann das Blockly-Programm automatisch im lokalen Browserspeicher (Schlüssel pmg-mbot2-blockly-program-v1) gespeichert und beim erneuten Aktivieren geladen werden. Die lokale Kopie kann im Simulator gelöscht werden. Programmdateien können lokal importiert und exportiert werden.</p>
    <p>Erst wenn du eine Verbindung anforderst, kommuniziert die Toolbox mit der mBot2-App auf dem iPad oder über einen lokalen Vermittlungsdienst (Broker). Der Browser verbindet sich mit dem Broker auf dem eigenen Rechner oder Terminalserver (standardmäßig ws://127.0.0.1:8765). Das iPad nutzt eine eigene Adresse im lokalen Netzwerk. Der Broker kann die weitergeleiteten Nachrichten lesen. Dazu gehören Kopplungsdaten, Roboterkennungen, Statusmeldungen und auf Wunsch die Roboterausgabe. Nur auf deine Übertragungsanfrage wird der ausgewählte Programmtext an die App gesendet. Die App verlangt vor dem Überschreiben eine Bestätigung. Kopplungsdaten, Sitzungsschlüssel und Ausgaben werden in der Toolbox nur im Arbeitsspeicher des Tabs gehalten. Auf Wunsch kannst du die ausgewählte Ausgabe in die Zwischenablage kopieren oder als Textdatei herunterladen. Beim Neuladen ist eine neue Verbindung nötig. Es wird kein Cloud-Dienst genutzt.</p>
    <p>Die Toolbox bleibt über HTTPS erreichbar. Die Verbindungen vom Browser und vom iPad zum Broker können unabhängig voneinander verschlüsselt (WSS) oder unverschlüsselt (WS) sein. Bei WS können Dritte auf dem Verbindungsweg Kopplungsdaten, Sitzungsschlüssel, Befehle, Programme und Ausgaben mitlesen oder verändern. Nutze WS nur in vertrauenswürdigen Netzen.</p>
    <h2>Lokal gespeicherte Daten</h2>
    <p>Eine ausdrücklich gewählte Darstellung wird im Local Storage gespeichert, bis sie zurückgesetzt wird. Der ausdrücklich aktivierte Entwicklermodus wird im Session Storage bis zum Deaktivieren oder Sitzungsende gespeichert. Im SQL Explorer werden Datenbanken und Abfrageverlauf nur nach Auswahl der lokalen Speicherung in IndexedDB beziehungsweise Local Storage gespeichert, bis sie gelöscht werden. Der Browser kann Ressourcen im Cache speichern. Diese lokalen Daten werden nicht durch die Werkzeuge übertragen. Browser-Einstellungen ermöglichen das Löschen von Websitedaten; dabei können auch Daten anderer Anwendungen auf derselben Domain betroffen sein.</p>
    <button type="button" onClick={removeThemes}>Gespeicherte Theme-Einstellungen zurücksetzen</button> <span role="status">{message}</span>
    <p>Die Toolbox verwendet nach ihrer Konzeption keine Tracking-Cookies, Werbung oder Analysedienste. Für den Zugriff auf Endgeräteinformationen ist auch <a href="https://www.gesetze-im-internet.de/ttdsg/__25.html" rel="noreferrer">§ 25 TDDDG</a> relevant; die rechtliche Einordnung dieser konkreten Verarbeitung ist noch zu klären.</p>
    <h2>Externe Links und Rechte</h2>
    <p>Externe Links öffnen Angebote mit eigenen Datenschutzbedingungen. Informationen zu Auskunft, Berichtigung, Löschung und weiteren Rechten sowie zur zuständigen Aufsicht enthält die verlinkte Datenschutzerklärung der Schule. Ihre Anwendbarkeit auf die Toolbox ist noch zu bestätigen.</p>
  </section>;
}

function NotFound() {
  return (
    <section className="simple-page">
      <p className="eyebrow">NICHT GEFUNDEN</p>
      <h1>Diese Seite gibt es leider nicht.</h1>
      <p>Das gesuchte Werkzeug oder die Seite wurde nicht gefunden.</p>
      <Link className="primary-button" to="/">
        Zurück zur Toolbox →
      </Link>
    </section>
  );
}

function SimulationContainer({ title, children }: { title: string; children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [expanded]);

  const label = expanded ? "Vollbild verlassen" : "Vollbild";
  return (
    <section
      className={`simulation-container${expanded ? " simulation-container-expanded" : ""}`}
      aria-label={`${title} – Interaktive Anwendung`}
    >
      <button
        className="simulation-expand-button"
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {expanded ? (
            <path d="M4 8h4V4 M20 8h-4V4 M4 16h4v4 M20 16h-4v4" />
          ) : (
            <path d="M4 8V4h4 M20 8V4h-4 M4 16v4h4 M20 16v4h-4" />
          )}
        </svg>
      </button>
      {children}
    </section>
  );
}

function ToolPage() {
  const { slug } = useParams();
  const tool = tools.find((entry) => entry.slug === slug);
  if (!tool) {
    return <NotFound />;
  }

  const Simulation = tool.component;
  return (
    <div className="tool-page">
      <Link className="back-link" to="/">
        ← Alle Werkzeuge
      </Link>
      <div className="tool-intro">
        <div>
          <p className="eyebrow">
            {tool.subject.toUpperCase()} · {tool.grades}
          </p>
          <h1>{tool.title}</h1>
          <p>{tool.description}</p>
        </div>
        <span className="tool-format">{tool.badge}</span>
      </div>
      <SimulationContainer key={tool.slug} title={tool.title}>
        <Suspense fallback={<p role="status">Werkzeug wird geladen …</p>}>
          <Simulation />
        </Suspense>
      </SimulationContainer>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const [developerMode, setDeveloperMode] = useState(readDeveloperMode);
  const [themePreference, setThemePreference] = useState<string | null>(() => {
    try { return localStorage.getItem("pmg-digital-toolbox:theme"); } catch { return null; }
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
  const darkMode = themePreference === "dark" || (themePreference !== "light" && systemDark);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media?.matches ?? false);
    media?.addEventListener?.("change", update);
    return () => media?.removeEventListener?.("change", update);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = darkMode ? "dark" : "light"; }, [darkMode]);
  function selectTheme(theme: string | null) {
    setThemePreference(theme);
    try {
      if (theme) localStorage.setItem("pmg-digital-toolbox:theme", theme);
      else localStorage.removeItem("pmg-digital-toolbox:theme");
    } catch { /* The selection remains usable for this visit. */ }
  }
  const [confirmation, setConfirmation] = useState(false);
  const taps = useRef<number[]>([]);
  function activateDeveloperMode() {
    const now = Date.now();
    taps.current = [...taps.current.filter((time) => now - time < 3000), now];
    if (taps.current.length === 5) {
      taps.current = [];
      saveDeveloperMode(true);
      setDeveloperMode(true);
      setConfirmation(true);
    }
  }
  const pathname = location.pathname.replace(/\/$/, "");
  const tool = tools.find((entry) => pathname === `/werkzeuge/${entry.slug}`);
  useEffect(() => {
    let title = "PMG Digital Toolbox";
    if (tool) {
      title = `${tool.title} · PMG Digital Toolbox`;
    } else if (pathname === "/ueber") {
      title = "Über das Projekt · PMG Digital Toolbox";
    }
    document.title = title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        tool?.description ?? "Interaktive Werkzeuge für den Unterricht am PMG.",
      );
  }, [pathname, tool]);
  return (
    <>
      <a
        className="skip-link"
        href="#content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Zum Inhalt springen
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link
            to="/"
            className="wordmark"
            aria-label="PMG Digital Toolbox – Startseite"
          >
            <span className="wordmark-pmg">
              PMG
              <span className="plus" aria-hidden="true">
                <i></i>
                <i></i>
                <i></i>
                <i></i>
              </span>
            </span>
            <span className="wordmark-label">
              DIGITAL
              <br />
              TOOLBOX
            </span>
          </Link>
          <nav aria-label="Hauptnavigation" className="nav-links">
            <Link to="/">Werkzeuge</Link>
            <Link to="/ueber">Über das Projekt</Link>
            <a
              href="https://pmg-meine.de/"
              target="_blank"
              rel="noopener noreferrer"
            >
              PMG Website <span aria-hidden="true">↗</span>
            </a>
          </nav>
          <button
            className="theme-switch"
            type="button"
            role="switch"
            aria-label="Dunkelmodus"
            aria-checked={darkMode}
            onClick={() => selectTheme(darkMode ? "light" : "dark")}
          >
            <span className="theme-switch-track" aria-hidden="true">
              <span className="theme-switch-thumb">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18h6M10 21h4M8.5 14.5C7 13.4 6 11.8 6 10a6 6 0 0 1 12 0c0 1.8-1 3.4-2.5 4.5-.7.5-1 1.1-1 1.5h-5c0-.4-.3-1-1-1.5Z" />
                </svg>
              </span>
            </span>
          </button>
        </div>
      </header>
      <main
        id="content"
        tabIndex={-1}
        className={`page-shell${location.pathname.startsWith("/werkzeuge/") ? " wide" : ""}`}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ueber" element={<About />} />
          <Route path="/datenschutz" element={<Privacy onResetTheme={() => selectTheme(null)} />} />
          <Route path="/werkzeuge/:slug" element={<ToolPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            <button className="developer-trigger" type="button" onClick={activateDeveloperMode}><strong>PMG Digital Toolbox</strong></button> · Interaktive Werkzeuge für den
            Unterricht
          </span>
          {(channel === "preview" || developerMode) && <VersionSelector onDisable={() => {
            saveDeveloperMode(false);
            setDeveloperMode(false);
            setConfirmation(false);
          }} />}
          <div className="build-info">
            {import.meta.env.VITE_BUILD_TIME && (
              <span>Build: <time dateTime={import.meta.env.VITE_BUILD_TIME}>{new Date(import.meta.env.VITE_BUILD_TIME).toLocaleString()}</time></span>
            )}
            {import.meta.env.VITE_BUILD_HASH && (
              <span>Commit: <a href={`https://github.com/pmg-meine/pmg_digital_toolbox/commit/${import.meta.env.VITE_BUILD_HASH}`}>{import.meta.env.VITE_BUILD_HASH.slice(0, 7)}</a></span>
            )}
          </div>
          <div className="footer-links">
            {confirmation && <span role="status">Entwicklermodus aktiviert</span>}
            <Link to="/ueber">Projektinformationen</Link>
            <Link to="/datenschutz">Datenschutz</Link>
            <a href="https://pmg-meine.de/impressum/" rel="noreferrer">Impressum</a>
            <a href="https://github.com/pmg-meine/pmg_digital_toolbox">GitHub</a>
            <a
              href="https://pmg-meine.de/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Schulhomepage ↗
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
