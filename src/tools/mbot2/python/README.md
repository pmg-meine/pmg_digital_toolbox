# Vom Block zum MicroPython-Programm

1. Wähle in Blockly das Beispiel **Abstand ausgeben**. Öffne über das Symbol **</>** die [MicroPython-Vorschau](../screenshots/micropython-preview.png). Nur Blöcke unter dem Startblock werden übersetzt.
2. Mit **Im Editor öffnen** übernimmst du eine Kopie. Deine Blöcke bleiben erhalten. Änderungen am Text werden nicht in Blöcke zurückübersetzt. Mit **Steuerung → MicroPython** kannst du auch direkt mit Text anfangen.
3. Wähle **Programmausgabe**, drücke **Start** und vergleiche die Ausgabe mit dem Messwert für Ultraschall. Stoppe vor dem Bearbeiten. **Stopp** lässt den Roboter an seiner Position, **Zurücksetzen** bringt ihn zurück zum Start.
4. Probiere das Beispiel **CyberPi bedienen**. Mit dem CyberPi-Symbol neben dem Szenario öffnest du das [Bedienfeld](../screenshots/cyberpi.png). Drücke A, B oder die Mitte des Joysticks. Mit der Tastatur erreichst du die Tasten über Tab und betätigst sie mit der Leertaste. Im Editor verlässt du die Einrückung mit Esc, dann Tab.
5. Über **Datei** kannst du eine UTF-8-Datei bis 100 kB laden oder dein Programm als **main.py** herunterladen. Die Vorschau bietet denselben Download. Speichere den Text vor dem Verlassen der Seite. Das optionale automatische Speichern in Blockly gilt nur für die Blöcke.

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

## Zielplattform und Quellen

Ziel ist MicroPython auf dem CyberPi mit originaler Makeblock-Firmware im **Upload-Modus**. Beim Live-Modus läuft Python 3 auf dem Computer. Dabei steuert eine Bibliothek das Gerät über die Verbindung. Desktop-Pakete und deren Verbindungsaufbau sind kein Beleg für die auf dem Gerät vorhandenen Module. Die [Softwareübersicht](https://support.makeblock.com/hc/en-us/articles/7048529365271-Programming-Software) und der [mBlock-Editor](https://python.mblock.cc/) dienen der Einordnung.

- **C** — [Makeblock CyberPi](https://www.yuque.com/makeblock-help-center-en/mcode/cyberpi-api), [PDF-Fassung](https://www.lbotics.at/images/mbot2/files/mBot2_API_cyberpi.pdf). Kennzeichnung MP und gemeinsame Funktionen, Display, Timer, Bewegung und Ereignisse. Die abgedruckten von mBlock 5 erzeugten Programme verwenden Modulimporte und dekorierte Funktionen. Daraus stammen das Startmuster und die Tastenereignisse. Ein eigener Live-Export aus mBlock wurde nicht geprüft.
- **M** — [Makeblock Erweiterungsplatinen](https://www.yuque.com/makeblock-help-center-en/mcode/cyberpi-api-shields), [PDF-Fassung, S. 13–21](https://www.lbotics.at/images/mbot2/files/mbot2_API_mbot2.pdf). Die MP-Einträge beschreiben EM1 links, EM2 rechts und positive Drehung gegen den Uhrzeigersinn an der jeweiligen Welle.
- **S** — [Makeblock mBuild](https://www.yuque.com/makeblock-help-center-en/mcode/cyberpi-api-mbuild), [PDF-Fassung, S. 12–19](https://www.lbotics.at/images/mbot2/files/mbot2_API_mbuild.pdf). Kanalnummern, Hintergrundbits, Farben und Wertebereiche.
- **R** — Referenzcode. [Coletronix](https://github.com/Coletronix/mbot2-ble/blob/main/examples/hello.py) zeigt Start, LEDs, Text, Standardausgabe und Warten. [Fahrbeispiel](https://github.com/PerfecXX/mBot2/blob/main/project/01-mBot2_bluetooth_control/01-basic_movement.py) und [Bewegungsbeispiele](https://cursos.mcielectronics.cl/2026/10/13/mbot-neo-primeros-movimientos/) dienen dem Vorzeichenabgleich. Ein [Linienfolger](https://www.youtube.com/watch?v=G_B1fH9RbTE) verwendet die zusätzliche Form mit Positionsangabe.
- **P** — Vorläufige Abbildung. Die [iPad-Bridge](https://github.com/twyleg-agent/mbot2-ipad-bridge/pull/2) war bei der Recherche nicht zugänglich. Der Projektbericht bestätigt den Übertragungsweg. Für die einzelnen Funktionen hier liegt **keine eigene Messung an einem echten Roboter** vor. Der Simulator verbindet sich mit keinem Gerät.

## Kompatibilität

C, M und S bezeichnen dokumentierte Schnittstellen, R eine Ableitung aus Beispielen. P markiert insbesondere Annahmen zu Varianten und Verhalten. Die letzte Spalte bezieht sich ausschließlich auf die Prüfung am Gerät. Für Befehle bedeutet `–` bei der Rückgabe `None`. Zusammengefasste Funktionen haben dieselben Parameter.

| Modul | Funktion | Signatur | Rückgabe | Einheit | Simulation und Beleg | Hardware geprüft |
|---|---|---|---|---|---|---|
| event | start | `@event.start` | Funktion | – | C, R nach dem Laden einmal aufrufen | nein |
| event | is_press | `@event.is_press(name)` | Dekorator | – | C, P bei neuem Tastendruck, kooperativ | nein |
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
| cyberpi | display.show_label, clear | `(message, size=16, x="center", y=None, index=0)`, `()` | – | Text | C, R, P Text pro Index, ohne Schriftgröße und Pixelposition | nein |
| cyberpi | led.on, led.off | `(r, g=0, b=0, id="all")`, `(id="all")` | – | RGB 0–255 | C, R fünf LEDs, Nummer 1–5 oder alle, auch Farbnamen | nein |
| cyberpi | controller.is_press | `(name)` | bool | – | C A, B und Joystick | nein |
| cyberpi u. a. | Audio, Funk, Cloud, Grafik, weitere Ereignisse und Sensoren | – | – | – | nicht unterstützt | nein |

- Bei Motoren sind `1` und `"EM1"` links, `2` und `"EM2"` rechts, `"all"` beide. Vorwärts entspricht EM1 positiv und EM2 negativ. Blockly und die Messwerte verwenden für beide Räder positiv vorwärts und für Winkel positiv nach rechts. Der Generator berücksichtigt die Vorzeichen, übersetzt Farbnamen und skaliert Grau auf 0–255 zurück. Rundung, minimale Entfernung, Zeitauflösung und Zahlendarstellung können abweichen. Leistung ist auf ±100 % begrenzt. Trägheit, Schlupf und Last fehlen.
- Es gibt je einen Sensor mit Index 1. Von links nach rechts gelten L2, L1, R1, R2 bzw. 4, 3, 2, 1. Beim Linienstatus ist L2 das höchste Bit, Hintergrund ist 1. Zwei mittlere schwarze Sensoren ergeben 9. Die drei Prüffunktionen akzeptieren auch `"any"`. Die Farberkennung nutzt Schwellwerte. Uneindeutige Farben ergeben `"unknown"`. Die Kalibrierung der echten Sensoren fehlt.
- Tastennamen sind `a`, `b`, `up`, `down`, `left`, `right`, `middle`. Startfunktionen laufen nacheinander. Tastenereignisse werden beim Warten und nach den Startfunktionen bearbeitet. Verwende in langen Schleifen z. B. `time.sleep(0.02)`, damit auch andere Ereignisse drankommen. Keine parallelen Firmware-Threads. Der Simulator erlaubt zusätzlich reine Programme auf Modulebene. Für den Upload-Modus zeigen alle Beispiele den Einstieg über `@event.start`.
- Vor einem späteren Hardwareeinsatz müssen insbesondere Importe, Vorzeichen bei freilaufenden Rädern, Fahrstrecken, Drehwinkel, Stopp, Zeitverhalten, Rückgabetypen, Farbkarten und Tastenfolgen am Gerät geprüft werden.

## Laufzeit und Grenzen

Die [WebAssembly-Portierung von MicroPython 1.26.1](https://github.com/micropython/micropython/tree/v1.26.1/ports/webassembly) enthält eine JavaScript-Brücke. Für die Schulumgebung verwenden wir denselben Interpreterkern mit einem reduzierten Port in [scripts/mbot2-micropython](../../../../scripts/mbot2-micropython). Der Build schließt JS-Proxys, native Codeerzeugung, externe Importe und Dateisystem aus. Der Worker lädt sein Wasm von derselben Website. Programme können über die vier Hostfunktionen ausschließlich Zahlen lesen und schreiben, Text ausgeben und einen Takt anfordern. Die Schnittstelle hat keinen Zugriff auf DOM, Speicher des Browsers, Netzwerk oder Hostdateien. Es gibt keine Übersetzung von Python nach JavaScript.

Jeder Start erzeugt einen eigenen Modul-Worker mit 2 MiB Python-Heap. Die Firmware-Module werden vor dem Quelltext geladen. Der Interpreter meldet Fehler mit Zeile aus main.py, deutschem Hinweis und ursprünglicher Diagnose. Die Ausgabe hält höchstens 100 Zeilen mit je 512 Zeichen. Alle Daten bleiben flüchtig. CodeMirror und die Laufzeit laden bei Bedarf. Der Blockly-Start verwendet während der Umstellung weiterhin den bisherigen JavaScript-Interpreter mit Blockmarkierung. Vorschaukopien und handgeschriebene Programme verwenden denselben MicroPython-Pfad.

`bridge.ts` verbindet die Module über die öffentliche RobotAPI mit der Simulation. Nach einer expliziten Warteanforderung oder 1.000 Schleifen- bzw. Rückkehrprüfungen gibt der Interpreter mit Emscripten Asyncify an den Worker zurück. Je Antwort übernimmt der Simulator die Befehle, rechnet genau einen Schritt von 1/60 s und sendet neue Sensorwerte. Bei langsamem Gerät vergeht weniger simulierte Zeit. Pause hält die nächste Antwort zurück. Stopp, Kollision, Reset oder Verlassen des Werkzeugs beenden den Worker auch bei Endlosschleifen. Der Austausch per Nachrichten braucht weder SharedArrayBuffer noch Cross-Origin-Isolation oder JSPI. Benötigt werden WebAssembly und Modul-Worker. Ein realer Test auf iPadOS, macOS Safari und in WKWebView steht aus.

## Interpreter neu bauen

Der normale Vite-Build verwendet die beiliegenden Dateien aus `runtime/`. Nur zum Aktualisieren des Interpreters werden GNU Make, Python 3 und Emscripten 3.1.69 mit aktiviertem emsdk benötigt. Entpacke das [Quellarchiv v1.26.1](https://codeload.github.com/micropython/micropython/tar.gz/refs/tags/v1.26.1) im Projekt unter `.mp-check/micropython-1.26.1` (SHA-256 `10600e844f02a8b448cf176df71031d2eb3d731097a809a963ce9c35cef3d613`). Das Makefile fixiert Tag, Commit (`647c8b96cae7e202c7a020395b7cfe65e5b8ce04`) und Zeitstempel dieses Archivs. So ändert der Git-Stand der Toolbox nicht die Versionsangabe der Laufzeit. Nutze ein leeres Build-Verzeichnis. Vom Projektstamm aus ausführen.

```sh
make -C scripts/mbot2-micropython -j4 TOP=../../.mp-check/micropython-1.26.1 BUILD=../../.mp-check/build
cp .mp-check/build/micropython.mjs .mp-check/build/micropython.wasm src/tools/mbot2/python/runtime/
npm test -- src/tools/mbot2/python
```

SHA-256 der ausgelieferten Wasm-Datei ist `103efe10503185370f954855c12aa8c512a633fc4bcf06c82aa02295ba89d5e9`.

Lizenztexte und Urheberhinweise stehen in [mbot2-third-party-licenses.txt](../../../../public/mbot2-third-party-licenses.txt). Bei Updates auch die Wasm-Importe, die Ausschlüsse in `mpconfigport.h` und das Verhalten bei Endlosschleifen erneut prüfen.
