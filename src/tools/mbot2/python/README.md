# Vom Block zum MicroPython-Programm

1. Wähle in Blockly das Beispiel **Abstand ausgeben**. Öffne über das Symbol **</>** die [MicroPython-Vorschau](../screenshots/micropython-preview.png). Jeder Stapel mit einem Ereignisblock wird übersetzt. Lose Blöcke werden ausgelassen.
2. Mit **Im Editor öffnen** übernimmst du eine Kopie. Deine Blöcke bleiben erhalten. Änderungen am Text werden nicht in Blöcke zurückübersetzt. Mit **Steuerung → MicroPython** kannst du auch direkt mit Text anfangen.
3. Wähle **Programmausgabe**, drücke **Start** und vergleiche die Ausgabe mit dem Messwert für Ultraschall. Stoppe vor dem Bearbeiten. **Stopp** lässt den Roboter an seiner Position, **Zurücksetzen** bringt ihn zurück zum Start.
4. Probiere das Beispiel **CyberPi bedienen**. Mit dem CyberPi-Symbol neben dem Szenario öffnest du das [Bedienfeld](../screenshots/cyberpi.png). Drücke A, B oder die Mitte des Joysticks. Während die Simulation läuft, funktionieren auch bei geschlossenem Bedienfeld die Pfeiltasten, X für die Mitte und A und B für die Tasten. Im Texteditor bleiben die Tasten für die Bearbeitung frei. Mit der Tastatur erreichst du die Tasten über Tab und betätigst sie mit der Leertaste. Im Editor verlässt du die Einrückung mit Esc, dann Tab.
5. Unter [CyberPi-Grafik](display/README.md) findest du sieben Beispiele zu Text, Farben, Stift, Diagrammen und Tabellen sowie Prüfprogramme für das Gerät. Ziehe das Fenster am Titel und ändere die Größe unten links.
6. Probiere **Joystick-Steuerung**. Auf dem Display erscheint die gewählte Richtung. Unter **Aussehen** findest du Blöcke zum Anzeigen und Löschen von Text. **Sensoren → Ist … gedrückt?** prüft den aktuellen Zustand, auch wenn du eine Taste länger hältst.
7. Über **Datei** kannst du eine UTF-8-Datei bis 100 kB laden oder dein Programm als **main.py** herunterladen. Die Vorschau bietet denselben Download. Speichere den Text vor dem Verlassen der Seite. Das optionale automatische Speichern in Blockly gilt nur für die Blöcke.

```python
import event, mbot2, mbuild, time

@event.start
def on_start():
    # Der rechte Motor ist gespiegelt.
    mbot2.drive_speed(50, -50)
    time.sleep(1)
    mbot2.EM_stop("all")
    print("Abstand in cm", mbuild.ultrasonic2.get(1))
```

**Experiment** Ändere die zweite Drehzahl auf 50. Welche Bewegung beobachtest du? Vergleiche die beiden Encoderwinkel mit den Werten aus `mbot2.EM_get_angle(1)` und `mbot2.EM_get_angle(2)`.

Mit **Auf Roboter übertragen** kannst du die Blockly-Vorschau oder den Text im Editor an ein verbundenes iPad senden. Beachte die [Anleitung zur Verbindung und Übertragung](../hardware/README.md). Der echte Roboter läuft unabhängig von der Simulation.

## Mehrere Aufgaben gleichzeitig

Öffne in Blockly [**Ereignisse**](../screenshots/events.png). Ziehe so viele Start-, Tasten- oder Joystickblöcke auf die Fläche, wie du für dein Programm brauchst. Du kannst auch den ersten Startblock löschen. Ein Programm nur mit Tasten wartet nach **Start** auf deine Eingabe am **CyberPi**.

- **Zwei Aufgaben gleichzeitig** lässt die LEDs im Halbsekundentakt wechseln und zählt jede Sekunde weiter. Öffne **CyberPi** und **Programmausgabe**. Pausiere das Programm und suche die [beiden markierten Warteblöcke](../screenshots/concurrent.png). Ein Warteblock hält nur seinen eigenen Stapel an.
- **Roboter mit Tasten steuern** fährt bei A los und hält bei B an. **Joystick-Steuerung** nutzt die vier Richtungen. **Auch nach dem Loslassen fährt der Roboter weiter.** Drücke die Mitte zum Anhalten.
- **Gemeinsamer Zähler** zeigt, wie zwei Stapel dieselbe Variable verwenden. Setze sie mit A zurück und lasse mit B die LEDs aufleuchten. Probiere einen zweiten B-Stapel aus. Jeder Stapel kann auf denselben Tastendruck reagieren.
- **Hindernisüberwachung** passt zum Szenario „Hindernis“. Ein Stapel meldet über eine gemeinsame Variable, ob der Weg frei ist. Nur der zweite Stapel steuert die Motoren. Das ist wichtig, denn bei widersprüchlichen Befehlen gilt der zuletzt ausgeführte. Auch bei einer gemeinsamen Variable kann die Reihenfolge das Ergebnis ändern.

Diese Beispiele findest du auch im Texteditor. In Python kennzeichnet `global` die gemeinsamen Variablen, denen eine Funktion neue Werte zuweist. Für das reine Lesen brauchst du diese Zeile nicht.

## Zielplattform und Quellen

Ziel ist MicroPython auf dem CyberPi mit originaler Makeblock-Firmware im **Upload-Modus**. Beim Live-Modus läuft Python 3 auf dem Computer. Dabei steuert eine Bibliothek das Gerät über die Verbindung. Desktop-Pakete und deren Verbindungsaufbau sind kein Beleg für die auf dem Gerät vorhandenen Module. Die [Softwareübersicht](https://support.makeblock.com/hc/en-us/articles/7048529365271-Programming-Software) und der [mBlock-Editor](https://python.mblock.cc/) dienen der Einordnung.

- **C** — [Makeblock CyberPi](https://www.yuque.com/makeblock-help-center-en/mcode/cyberpi-api), [PDF-Fassung](https://www.lbotics.at/images/mbot2/files/mBot2_API_cyberpi.pdf). Kennzeichnung MP und gemeinsame Funktionen, Display, Timer, Bewegung und Ereignisse. Die abgedruckten von mBlock 5 erzeugten Programme verwenden Modulimporte und dekorierte Funktionen. Daraus stammen das Startmuster und die Tastenereignisse. Ein eigener Live-Export aus mBlock wurde nicht geprüft.
- **M** — [Makeblock Erweiterungsplatinen](https://www.yuque.com/makeblock-help-center-en/mcode/cyberpi-api-shields), [PDF-Fassung, S. 13–21](https://www.lbotics.at/images/mbot2/files/mbot2_API_mbot2.pdf). Die MP-Einträge beschreiben EM1 links, EM2 rechts und positive Drehung gegen den Uhrzeigersinn an der jeweiligen Welle.
- **S** — [Makeblock mBuild](https://www.yuque.com/makeblock-help-center-en/mcode/cyberpi-api-mbuild), [PDF-Fassung, S. 12–19](https://www.lbotics.at/images/mbot2/files/mbot2_API_mbuild.pdf). Kanalnummern, Hintergrundbits, Farben und Wertebereiche.
- **R** — Referenzcode. [Coletronix](https://github.com/Coletronix/mbot2-ble/blob/main/examples/hello.py) zeigt Start, LEDs, Text, Standardausgabe und Warten. [Fahrbeispiel](https://github.com/PerfecXX/mBot2/blob/main/project/01-mBot2_bluetooth_control/01-basic_movement.py) und [Bewegungsbeispiele](https://cursos.mcielectronics.cl/2026/10/13/mbot-neo-primeros-movimientos/) dienen dem Vorzeichenabgleich. Ein [Linienfolger](https://www.youtube.com/watch?v=G_B1fH9RbTE) verwendet die zusätzliche Form mit Positionsangabe.
- **P** — Vorläufige Abbildung. Die [iPad-Bridge](https://github.com/twyleg-agent/mbot2-ipad-bridge/pull/2) war bei der Recherche nicht zugänglich. Der Projektbericht bestätigt den Übertragungsweg. Für die einzelnen Funktionen hier liegt **keine eigene Messung an einem echten Roboter** vor. Eine Übertragung an ein Gerät erfordert eine ausdrückliche Aktion.

## Kompatibilität

C, M und S bezeichnen dokumentierte Schnittstellen, R eine Ableitung aus Beispielen. P markiert insbesondere Annahmen zu Varianten und Verhalten. Die letzte Spalte bezieht sich ausschließlich auf die Prüfung am Gerät. Für Befehle bedeutet `–` bei der Rückgabe `None`. Zusammengefasste Funktionen haben dieselben Parameter.

| Modul | Funktion | Signatur | Rückgabe | Einheit | Simulation und Beleg | Hardware geprüft |
|---|---|---|---|---|---|---|
| event | start | `@event.start` | Funktion | – | C, R einmal pro Startfunktion | mehrere Startfunktionen laut Projektbericht |
| event | is_press | `@event.is_press(name)` | Dekorator | – | C, P eigener Ablauf je Registrierung | A und B laut Projektbericht, Joystick offen |
| mbot2 | forward, backward, turn_left, turn_right | `(speed=50, t="null")` | – | U/min, s | M dauerhaft oder mit Wartezeit und Stopp | nein |
| mbot2 | drive_speed | `(EM1_speed, EM2_speed)` | – | U/min | M, R unabhängig, −200 bis 200 | nein |
| mbot2 | drive_power | `(EM1_power, EM2_power)` | – | % | M, P linear auf Drehzahl abgebildet | nein |
| mbot2 | EM_set_speed, EM_set_power | `(speed, port="all")`, `(power, port="all")` | – | U/min, % | M sofort, anderer Motor läuft weiter | nein |
| mbot2 | EM_stop | `(port="all")` | – | – | M sofort | nein |
| mbot2 | straight | `(distance, speed=50)` | – | cm, U/min | M blockierend, negativ rückwärts | nein |
| mbot2 | turn | `(angle, speed=50)` | – | °, U/min | M blockierend, positiv nach rechts | nein |
| mbot2 | EM_turn | `(angle, speed, port="all")` | – | °, U/min | M blockierende Wellendrehung | nein |
| mbot2 | EM_get_speed, EM_get_power, EM_get_angle | `(port)` | int | U/min, %, ° | M idealisierte Istwerte mit Wellenvorzeichen | nein |
| mbot2 | EM_reset_angle | `(port="all")` | – | – | M Nullpunkt setzen | nein |
| mbuild | ultrasonic2.get | `(index=1)` | Zahl | cm | S 3–300, ohne Messrauschen | nein |
| mbuild | quad_rgb_sensor.is_line, is_background | `(ch, index=1)` | bool | – | S schwarz bzw. Hintergrund | nein |
| mbuild | quad_rgb_sensor.get_line_sta | `(index=1)` oder `("all", 1)` | int | 0–15 | S, R vier Bits, P Positionsvariante | nein |
| mbuild | quad_rgb_sensor.get_color | `(ch, index=1)` | int | 0xRRGGBB | S Bodenpixel | nein |
| mbuild | quad_rgb_sensor.get_red, get_green, get_blue | `(ch, index=1)` | int | 0–255 | S Farbkanal | nein |
| mbuild | quad_rgb_sensor.get_color_sta, is_color | `(ch, index=1)`, `(color, ch, index=1)` | str, bool | – | S, P englische Farbnamen, Vergleich auch mit Kürzel | nein |
| mbuild | quad_rgb_sensor.get_gray, get_light | `(ch, index=1)` | int | 0–100 | S, P Helligkeit als Näherung für Reflexion und Licht | nein |
| cyberpi | get_rotation, reset_rotation | `("z")`, `(axis="all")` | Zahl, – | ° | C gegen den Uhrzeigersinn positiv, nur z | nein |
| cyberpi | get_yaw, reset_yaw | `()` | int, – | ° | C, P eigener Nullpunkt, −180 bis 180 | nein |
| cyberpi | timer.get, timer.reset | `()` | float, – | s | C Simulationszeit seit Start der Szene bzw. Timer-Reset | nein |
| time | sleep, sleep_ms | `(seconds)`, `(ms)` | – | s, ms | R, P bis zum nächsten passenden Zeitschritt | nein |
| time | time, ticks_ms, ticks_diff | `()`, `()`, `(end, start)` | float, int, int | s, ms, ms | P Simulationszeit ohne Kalender und Zählerüberlauf | nein |
| eingebaut | print | `(*values, sep=" ", end="\\n")` | – | Text | R Standardausgabe, zeilenweise | nein |
| cyberpi | console.print, println, clear | `(message)`, `(message="")`, `()` | – | Text | C Display, zusätzlich Programmausgabe | nein |
| cyberpi | display.show_label, clear | `(message, size=None, x="center", y=None, index=0)`, `()` | – | Text | C, R, P [Grafik, Text und Kompatibilitätsmatrix](display/README.md) | nein |
| cyberpi | led.on, led.off | `(r, g=0, b=0, id="all")`, `(id="all")` | – | RGB 0–255 | C, R fünf LEDs, Nummer 1–5 oder alle, auch Farbnamen | nein |
| cyberpi | controller.is_press | `(name)` | bool | – | C A, B und Joystick | nein |
| cyberpi u. a. | Audio, Funk, Cloud, weitere Ereignisse und Sensoren | – | – | – | nicht unterstützt | nein |

- Bei Motoren sind `1` und `"EM1"` links, `2` und `"EM2"` rechts, `"all"` beide. Vorwärts entspricht EM1 positiv und EM2 negativ. Blockly und die Messwerte verwenden für beide Räder positiv vorwärts und für Winkel positiv nach rechts. Der Generator berücksichtigt die Vorzeichen, übersetzt Farbnamen und skaliert Grau auf 0–255 zurück. Rundung, minimale Entfernung, Zeitauflösung und Zahlendarstellung können abweichen. Leistung ist auf ±100 % begrenzt. Trägheit, Schlupf und Last fehlen.
- Es gibt je einen Sensor mit Index 1. Von links nach rechts gelten L2, L1, R1, R2 bzw. 4, 3, 2, 1. Beim Linienstatus ist L2 das höchste Bit, Hintergrund ist 1. Zwei mittlere schwarze Sensoren ergeben 9. Die drei Prüffunktionen akzeptieren auch `"any"`. Die Farberkennung nutzt Schwellwerte. Uneindeutige Farben ergeben `"unknown"`. Die Kalibrierung der echten Sensoren fehlt.
- Tastennamen sind `a`, `b`, `up`, `down`, `left`, `right`, `middle`. Die Joystickbezeichner entsprechen den [mBlock-Beispielen der CyberPi-API, S. 12–13](https://www.lbotics.at/images/mbot2/files/mBot2_API_cyberpi.pdf#page=12) und den Tasten des simulierten CyberPi.
- Vor einem späteren Hardwareeinsatz müssen insbesondere Importe, Vorzeichen bei freilaufenden Rädern, Fahrstrecken, Drehwinkel, Stopp, Zeitverhalten, Rückgabetypen, Farbkarten und Tastenfolgen am Gerät geprüft werden.

## Laufzeit und Grenzen

Die [WebAssembly-Portierung von MicroPython 1.26.1](https://github.com/micropython/micropython/tree/v1.26.1/ports/webassembly) enthält eine JavaScript-Brücke. Für die Schulumgebung verwenden wir denselben Interpreterkern mit einem reduzierten Port in [scripts/mbot2-micropython](../../../../scripts/mbot2-micropython). Der Build schließt JS-Proxys, native Codeerzeugung, externe Importe und Dateisystem aus. Der Worker lädt sein Wasm von derselben Website. Programme können über die vier Hostfunktionen ausschließlich Zahlen lesen und schreiben, Text ausgeben und einen Takt anfordern. Die Schnittstelle hat keinen Zugriff auf DOM, Speicher des Browsers, Netzwerk oder Hostdateien. Es gibt keine Übersetzung von Python nach JavaScript.

Jeder Start erzeugt einen eigenen Modul-Worker mit 2 MiB Python-Heap. Die Firmware-Module werden vor dem Quelltext geladen. Der Interpreter meldet Fehler mit Zeile aus main.py, deutschem Hinweis und ursprünglicher Diagnose. Die Ausgabe hält bis zu 5.000 Zeilen mit je 512 Zeichen und insgesamt höchstens 2 MiB UTF-8-Text einschließlich Zeilenumbrüchen. Alle Daten bleiben flüchtig. CodeMirror und die Laufzeit laden bei Bedarf. Blockly erzeugt denselben Text für Start, Vorschau, Editor, Datei und beide Übertragungswege. Beide Oberflächen nutzen denselben Interpreter, dieselbe Firmware und dasselbe CyberPi-Bedienfeld.

`bridge.ts` verbindet die Module über die öffentliche RobotAPI mit der Simulation. Der Interpreter bündelt alle Aufgaben eines Takts in einer Antwort an den Worker. Je Antwort übernimmt der Simulator die Befehle, rechnet genau einen Schritt von 1/60 s und sendet neue Sensorwerte. Bei langsamem Gerät vergeht weniger simulierte Zeit. Pause hält die nächste Antwort zurück. Stopp, Kollision, Reset oder Verlassen des Werkzeugs beenden den Worker auch bei Endlosschleifen. Der Austausch per Nachrichten braucht weder SharedArrayBuffer noch Cross-Origin-Isolation oder JSPI. Benötigt werden WebAssembly und Modul-Worker. Ein realer Test auf iPadOS, macOS Safari und in WKWebView steht aus.

### Ereignisse im Interpreter

Der Projektleiter hat auf dem ESP32 mit MicroPython `44.01.008-13-g6cc07873-dirty` vom 21.09.2022 mehrere gleichzeitige Startfunktionen, gemeinsame Variablen, unabhängige Wartezeiten und Tastendrücke während einer Rechenschleife beobachtet. Die Originalprogramme [A – gemeinsamer Zähler](reference/shared.py) und [B – Rechenschleife](reference/busy.py) dienen als Referenz für `events.test.ts`. Test B nutzt im automatischen Lauf 60.000 statt zwei Millionen Durchläufe. Die Reihenfolge einzelner Ausgaben und die Rechenleistung des ESP32 werden nicht nachgebildet. Die genaue interne Zeitplanung der Gerätefirmware ist unbekannt.

1. Beim Laden des Hauptprogramms registriert `event.py` jede dekorierte Funktion im [Port](../../../../scripts/mbot2-micropython/events.c). Erst nach Abschluss des Modulcodes werden die Startfunktionen einmalig bereitgestellt. Reiner Modulcode funktioniert weiter. Eine Endlosschleife auf Modulebene verhindert den Abschluss der Registrierung. Registrierungen aus laufenden Ereignissen werden abgewiesen.
2. Pro Takt liest der Scheduler das gemeinsame Eingabebitfeld. Eine neue Druckflanke aktiviert jeden passenden freien Eintrag. Gehaltene Tasten lösen keine Wiederholung aus. Ein bereits aktiver Stapel verwirft weitere Auslösungen, auch im Takt seines Aufwachens. Diese Annahmen entsprechen den bisherigen Beobachtungen. Die Regel steht in `dispatch`. Kurze Eingaben werden bis zur nächsten Abfrage vorgemerkt. Mehrere Wechsel derselben Taste innerhalb eines Takts können zusammenfallen. Es gibt keine wachsende Warteschlange.
3. Der Scheduler besucht die Einträge reihum. Eine Aufgabe erhält pro Takt höchstens einen Abschnitt mit 1.000 Prüfungen an Schleifen und Funktionsrückgaben. Nach höchstens acht Abschnitten beginnt der nächste Takt beim nächsten ungeprüften Eintrag. Bei maximal 16 Registrierungen kommt jede durchgehend bereite Aufgabe spätestens im zweiten Takt an die Reihe. Die Grenzen zählen VM-Prüfpunkte. Einzelne lange native Operationen können einen Takt verzögern. Der UI-Thread kann den Worker jederzeit beenden.
4. Eine Wartezeit speichert eine Frist auf der gemeinsamen Simulationsuhr. `sleep`, `sleep_ms`, zeitlich begrenzte Motorbefehle und die Schritte von `straight`, `turn` und `EM_turn` geben nur den eigenen Abschnitt ab. Konkurrierende Befehle wirken in Ausführungsreihenfolge. Fahrbefehle mit Wegziel setzen die Drehzahl pro Schritt erneut. Konkurrenz um Motoren oder ein ausgeschöpftes Taktbudget kann den zurückgelegten Weg ändern. Keine Aufgabe erhält exklusiven Zugriff.
5. Eine beendete Funktion verliert ihre Markierung. Eingabefunktionen stehen für den nächsten Druck bereit. Ohne solche Registrierungen endet das Programm nach der letzten Aufgabe. Bei einem unbehandelten Fehler stoppt der gesamte Lauf samt Motoren. Die Fehlermeldung nennt die Nummer der Registrierung, soweit verfügbar den Funktionsnamen, die Zeile und die Ausnahme. Ein Neustart erhält einen frischen Worker.

Emscripten-Fibers auf Basis von Asyncify sichern auch verschachtelte Aufrufe und Ausnahmebehandlung ohne Änderungen am Schülerprogramm oder am MicroPython-Quellarchiv. Beim Wechsel sichert der Port `mp_state_ctx.thread` und den aktuellen Rahmen aus `main.py`. VM, Module und Heap bleiben gemeinsam. Die Speicherbereinigung berücksichtigt die registrierten Funktionen und bei unterbrochenen Aufgaben den Threadzustand, die belegten Python- und C-Stacks und die ausgelagerten Wasm-Register. Der Hauptcode ist vor dem ersten Wechsel schon zurückgekehrt.

Der feste lineare Wasm-Speicher umfasst 16 MiB einschließlich 2 MiB Python-Heap. Für jeden der 16 Einträge sind 32 KiB Python-Stack, 192 KiB C-Stack mit 96 KiB Prüflimit und 256 KiB Asyncify-Speicher reserviert. Damit sind die Kosten im Voraus begrenzt. Es entstehen keine zusätzlichen Worker oder Interpreter pro Stapel. Das Eingabelimit bleibt bei 100.000 UTF-8-Bytes.

### Wie die Markierung funktioniert

Starte das Blockly-Beispiel **Geradeaus fahren** und drücke während der Fahrt auf **Pause**. Der [gelb umrandete Warteblock](../screenshots/blockly-pause.png) zeigt, wo das Programm weiterläuft. Bei einer [Division durch null](../screenshots/blockly-error.png) bleibt der Rechenblock rot umrandet. Öffne **Fehler** oder **Programmausgabe**, um die Ursache zu lesen.

Der Port umschließt mit `MICROPY_WRAP_MP_EXECUTE_BYTECODE` die Ausführung eines Bytecode-Rahmens. Bei aktivierter Markierung hält er den innersten Aufruf aus `main.py` fest. Nach dessen Rückkehr ist wieder der aufrufende Rahmen aktiv. Bei einer Wartezeit in der Firmware bleibt deshalb die Aufrufstelle im eigenen Programm sichtbar. Beim Unterbrechen einer Aufgabe liest `current_line` die Zeilentabelle des Bytecodes nach dem Vorbild von `py/vm.c`. Der Texteditor markiert alle betroffenen Zeilen. Bei Fehlern liefert der letzte Eintrag für `main.py` im Traceback die Zeile, auch wenn der Fehler in einem Firmware-Modul auftritt.

Der Worker sendet die aktiven Zeilen zusammen mit den übrigen Messwerten. Nur die Blockly-Oberfläche kennt die [Zuordnung zu den Blöcken](../README.md#one-program-for-simulation-and-hardware). Sehr kurze Anweisungen können zwischen zwei Takten liegen. Eine Pause hält die Markierung fest. Es gibt weder künstliche Wartezeiten noch ein wachsendes Ausführungsprotokoll. Die Zeilentabelle enthält keine Spalten. Bei mehreren möglichen Ausdrücken auf einer Zeile bleibt die zugehörige Anweisung markiert.

### Unterschiede beim Umstieg

- Für beide Räder bedeutet eine positive Zahl in Blockly Vorwärtsfahrt. Der Generator spiegelt EM2 bei Drehzahl und Encoder und kehrt die z-Achse für den Uhrzeigersinn der Karte um. Die Firmware liefert gerundete Encoderwinkel und mindestens 3 cm Ultraschallabstand. Die Helligkeit durchläuft die ganzzahlige Prozentskala der Firmware und wird wieder auf 0 bis 255 umgerechnet. Das kann Zwischenwerte verändern.
- Es gelten die Rechenregeln von MicroPython. Beispielsweise ergibt `5 / 2` den Wert `2.5`, `round(2.5)` ergibt `2`, und Division durch null löst eine Ausnahme aus. Logische Werte erscheinen als `True` und `False`. Variablen beginnen mit `None`. Der Änderungsblock verwendet bei fehlendem Zahlenwert null und benötigt kein Desktop-Modul. Winkel für die trigonometrischen Blöcke stehen in Grad.
- Eine Wartezeit von null gibt im Simulator einen Takt frei. Bei reinen Rechenschleifen entscheidet das VM-Budget, wann neue Sensorwerte eintreffen. Für ein bestimmtes Messintervall verwende eine explizite Wartezeit. Reale Laufzeiten, Schlupf und Sensortoleranzen können abweichen. Ein Simulationsstopp beendet kein Programm auf dem Roboter.

### Messungen zur Umstellung

Linux-VM, gemeldete CPU Intel Core i7-6700HQ, Node 22.22.1, Vitest 4.1.12. Vor dem Entfernen des bisherigen Interpreters wurden die Programme aus dem Stand `3ad654b` und die neuen Programme direkt gegen dieselbe Simulation ausgeführt. Pro Variante ein Aufwärmlauf und sieben Messläufe, Median in Millisekunden. Gemessen wurde mit `performance.now()` vom Start des Interpreters bis zum letzten Takt einschließlich Initialisierung und Sensorabfragen. Die Programme waren bereits erzeugt. Der Test benutzte die lokale Wasm-Datei ohne Worker-Transport, Darstellung oder Echtzeitbegrenzung.

| Programm | Takte | Bisher | MicroPython ohne Markierung | MicroPython mit Markierung |
|---|---:|---:|---:|---:|
| Leer (Initialisierung und Ende) | 0 | 18,41 | 19,92 | 17,15 |
| Geradeaus | 120 | 13,36 | 16,67 | 35,00 |
| Abstand ausgeben | 0 | 11,05 | 16,78 | 12,48 |
| Quadrat | 608 | 13,21 | 31,36 | 30,82 |
| Hindernis | 270 | 14,62 | 18,78 | 18,48 |
| Linie bis zum Ziel | 656 | 40,06 | 98,79 | 100,61 |
| Zwei Schleifen, 20 × 30 Durchläufe | 600 | 23,08 | 53,89 | 50,74 |

Die letzte Messung setzte beide Motoren auf null, gab pro Durchlauf den Ultraschallwert aus und wartete 16 ms. Beim Linienprogramm entsprechen 10,93 simulierte Sekunden rund 101 ms Rechenzeit mit Markierung. Das ist etwa 2,5-mal so lange wie zuvor. Der Aufwand für Firmware und Austausch pro Takt fällt besonders bei häufigen Sensorabfragen auf. Die zusätzliche Zeilenabfrage kostete dort rund 2 %. Kurze Messungen schwankten stärker. Beim Geradeausfahren entfielen mit Markierung bereits 21 ms auf den Start bis zur ersten Motorantwort, ohne Markierung 10 ms. Die Werte sind keine Garantie für Schulgeräte.

Beim Linienprogramm meldete Node für den gesamten Testprozess bisher 49 ms CPU-Zeit, jetzt 104 ms mit Markierung. Die mediane Änderung des residenten Speichers pro Lauf betrug 0 bzw. 0,38 MiB. Diese Prozesswerte enthalten auch Speicherverwaltung und Testbetrieb. Sie messen keinen isolierten Spitzenverbrauch des Workers.

Im lokalen Produktionsbuild unter dem Pages-Pfad betrug die Zeit vom Startklick bis zur sichtbaren Motordrehzahl bei fünf Starts mit Zurücksetzen im Median 62 ms zuvor und 67 ms mit Markierung (Chromium 161, Playwright, 1440 × 900). Firefox 162 und WebKit 27.2 erreichten mit Markierung bei 1024 × 768 jeweils 127 und 101 ms. Für zwei Sekunden Fahrt wurden in jedem Browser 120 Taktantworten und eine Abschlussmeldung empfangen, zuvor lief die Blockausführung ohne Worker. Die Markierung benötigt keine zusätzlichen Nachrichten. Im abschließenden Test des Produktionsbuilds erreichten Chromium, Firefox und WebKit das Ziel im Linienparcours nach 11,06 bis 11,17 Sekunden ab Startklick bei rund 11 Sekunden simulierter Zeit. Die sechs Beispiele stimmten bei Position, Orientierung, Drehzahlen, Encodern, Sensoren, Ausgabe, Zeit und Missionsstatus überein. Die Referenzwerte stehen in `interpreter.test.ts`.

## Interpreter neu bauen

Der normale Vite-Build verwendet die beiliegenden Dateien aus `runtime/`. Nur zum Aktualisieren des Interpreters werden GNU Make, Python 3 und Emscripten 3.1.69 mit aktiviertem emsdk benötigt. Entpacke das [Quellarchiv v1.26.1](https://codeload.github.com/micropython/micropython/tar.gz/refs/tags/v1.26.1) im Projekt unter `.mp-check/micropython-1.26.1` (SHA-256 `10600e844f02a8b448cf176df71031d2eb3d731097a809a963ce9c35cef3d613`). Das Makefile fixiert Tag, Commit (`647c8b96cae7e202c7a020395b7cfe65e5b8ce04`) und Zeitstempel dieses Archivs. So ändert der Git-Stand der Toolbox nicht die Versionsangabe der Laufzeit. Nutze ein leeres Build-Verzeichnis. Vom Projektstamm aus ausführen.

```sh
make -C scripts/mbot2-micropython -j4 TOP=../../.mp-check/micropython-1.26.1 BUILD=../../.mp-check/build
cp .mp-check/build/micropython.mjs .mp-check/build/micropython.wasm src/tools/mbot2/python/runtime/
npm test -- src/tools/mbot2/python
```

SHA-256 der ausgelieferten Wasm-Datei ist `2bab72e8530270be8255901c2508f98a8d8311d94b7c8b1e498a3f0be34e0069`.

Lizenztexte und Urheberhinweise stehen in [mbot2-third-party-licenses.txt](../../../../public/mbot2-third-party-licenses.txt). Bei Updates auch die Wasm-Importe, die Ausschlüsse in `mpconfigport.h` und das Verhalten bei Endlosschleifen erneut prüfen.

## Browserprüfung der Ereignisse

Nach `npm run build` den lokalen Produktionsstand mit `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` starten. Das optionale [Playwright-Skript](../../../../scripts/mbot2-events.cjs) verwendet die drei Browser von Playwright 1.66.1. Die Testwerkzeuge sind keine Abhängigkeiten der ausgelieferten Anwendung. Beispiel für eine getrennte Installation unter Linux mit vorhandenen Systembibliotheken in einem zweiten Terminal im Projektstamm.

```sh
npm install --prefix .mp-check --no-save playwright@1.66.1
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.mp-check/browsers"
.mp-check/node_modules/.bin/playwright install chromium firefox webkit
NODE_PATH="$PWD/.mp-check/node_modules" SCREENSHOTS=.mp-check node scripts/mbot2-events.cjs
```

Ohne `SCREENSHOTS` werden keine Bilder gespeichert. Mit `PREVIEW_URL` lässt sich ein anderer lokaler Basispfad mit abschließendem Schrägstrich prüfen. Einzelne Browser lassen sich als Argumente angeben, etwa `chromium`. Die Tests prüfen unter anderem das Kopieren und Löschen von Blöcken, alle neuen Beispiele, gleichzeitige Markierungen in beiden Editoren, Eingaben am CyberPi, Unterbrechen zweier Rechenschleifen, das Laden eines alten Projekts und die Rückkehr zum Katalog.

### Beobachtungen im lokalen Produktionsstand

Unter Linux liefen in Chromium 161, Firefox 162 und WebKit 27.2 zwei Endlosschleifen ohne Wartebefehl. In einem Messfenster von zwei Sekunden rückte die auf Zehntelsekunden gerundete Simulationsanzeige jeweils ungefähr zwei Sekunden vor. Beide Schleifen ließen sich über Stopp beenden. Im Chromium-Touchtest blieben während einer Pause des Zählerbeispiels drei Stapel markiert. Nach Fortsetzung, Ende des B-Stapels und Drehung ins Hochformat liefen die beiden Startstapel weiter.

Beim separaten Test des vollständigen Referenzprogramms B mit dem gebündelten Interpreter unter Node 22.22.1 las Taste A bei Takt 550 den Wert 430.997. Die Überwachung zeigte in Takt 2.130 den Endwert 2.000.000. Der Lauf ohne Echtzeitbegrenzung und ohne grafische Oberfläche brauchte hier rund 1,6 Sekunden. Diese Einzelmessung prüft die Unterbrechbarkeit. Der Simulator bildet weder die Rechengeschwindigkeit des ESP32 noch die Leistung eines iPads nach.
