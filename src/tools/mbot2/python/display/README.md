# CyberPi-Grafik

Öffne **CyberPi** neben dem Szenario und wähle in Blockly oder MicroPython ein Beispiel.
Ziehe das Fenster an der Titelleiste. Am Griff **unten links** kannst du es vergrößern.
Beide Griffe reagieren auch auf die Pfeiltasten, sobald du sie mit Tab auswählst.
Der kreisförmige Pfeil stellt die Ausgangsgröße und Position wieder her. Mit dem
Rahmensymbol wechselst du zwischen der größten Ansicht und deiner letzten Größe.
Das Kreuz schließt nur das Fenster. Beim erneuten Öffnen siehst du den aktuellen
Bildinhalt. Das Layout bleibt im Arbeitsspeicher der Seite.

[Formen auf dem Desktop](../../screenshots/display/shapes.png) ·
[Abstand im Querformat](../../screenshots/display/landscape.png) ·
[Tabelle im Hochformat](../../screenshots/display/portrait.png) ·
[MicroPython im Dunkelmodus](../../screenshots/display/python.png)

## Erste Schritte

Der Bildschirm hat immer 128 × 128 Bildpunkte. Eine größere Ansicht vergrößert
jeden Punkt. Die Richtung 0° zeigt nach oben, 90° nach rechts.

```text
(0,0) ───── x ─────► (127,0)
  │
  y         (64,64)    Start des Stifts
  │
  ▼
(0,127)              (127,127)
```

| Beispiel | Probiere es aus |
| --- | --- |
| [Hallo CyberPi](../../screenshots/display/hello.png) | Ändere unter **Display** Größe, Farbe und Position einer Beschriftung. Die gleiche Nummer ersetzt den bisherigen Text. Für einen einzelnen Text genügt der Block unter **Aussehen**. |
| Geometrische Formen | Unter **Zeichnen** findest du Pixel, Formen, Linienbreite und Füllung. Schalte die Füllung vor dem Kreis aus und vergleiche die Bilder. |
| [Quadrat und Vielecke](../../screenshots/display/polygon.png) | Ändere die Zahl der Ecken. Nach jeder Seite dreht sich der Stift um 360° geteilt durch diese Zahl. |
| [Farbige Spirale](../../screenshots/display/spiral.png) | Jede Seite ist zwei Schritte länger. Die Länge bestimmt auch den Rotanteil. Probiere statt 91° einen Winkel von 90°. |
| Zeichnen mit dem Joystick | Die Richtungstasten bewegen den Stift um acht Pixel. A wechselt zu Gelb, B löscht die Zeichnung. Außerhalb des Bildschirms zeichnest du erst wieder sichtbar, wenn du zurückgehst. |
| Ultraschall-Abstandsmesser | Oben steht die Entfernung in cm. Die Kurve darunter zeigt den Wert geteilt durch sechs, damit die Beschriftung Platz hat. Versetze den Roboter zwischen zwei Läufen. |
| Sensordaten in einer Tabelle | Unter **Diagramme** findest du auch die Tabellenblöcke. Beobachte Entfernung in cm, Helligkeit an L1 und Encoderwinkel von EM1. Der gleiche Platz erhält bei jeder Messung einen neuen Wert. |

Unter **Zeichnen** kannst du eine Farbe wählen oder Rot, Grün und Blau mischen
(je 0 bis 255). Setze den Farbblock in die passende Lücke für Text, LEDs,
Pixel oder Stift. Unter **Zeichenstift** senkt „Starte das Zeichnen“ den
Stift und „Beende das Zeichnen“ hebt ihn an. Mit angehobenem Stift kannst du
den nächsten Startpunkt wählen. Die Stapel teilen sich Stift, Farben und
Bildschirm. Plane zusammengehörige Zeichenbefehle in einem Stapel, damit
andere Stapel den Stift zwischendurch nicht verstellen.

**Programmausgabe** zeigt `print()`. `cyberpi.console` schreibt auf den
simulierten Bildschirm und wie bisher zusätzlich in die Programmausgabe.
Löschen der CyberPi-Konsole lässt den Verlauf im Browser bestehen.
Das Fenster zeigt ausschließlich die Simulation. Die Ausgabe eines verbundenen
Roboters hat eine eigene Quelle in der Programmausgabe.

## Wann erscheint die Zeichnung?

In Blockly kannst du direkt loszeichnen. Für Pixel, Hintergrund, Formen und
Stiftzeichnungen setzt Blockly einmal `cyberpi.screen.enable_autorender()`
vor alle Ereignisstapel. Damit wird auch eine Bewegung mit dem Joystick
sichtbar. Bereits gespeicherte Projekte erhalten die Zeile bei der nächsten
Übersetzung. In einem früher exportierten Python-Programm kannst du sie
direkt nach den Importen einfügen. Für reine Textausgabe, LEDs, Diagramme,
Tabellen und das Auslesen von Farben ist die Zeile in Blockly entbehrlich.

Für eine Animation möchtest du oft erst das fertige Bild zeigen. Wähle
unter **Zeichnen** einmal **Automatisch aktualisieren → aus**. Zeichne
alle Teile des Bildes und füge **Aktualisiere Display** ein. Erst dann
erscheint das Bild. Mit **Automatisch aktualisieren → ein** schaltest du
die Automatik wieder ein. Alle Stapel teilen sich diese Einstellung.

```python
import cyberpi, time

bild = cyberpi.screen
bild.disable_autorender()
for x in range(128):
    bild.fill(0, 0, 0)
    bild.set_pixel(x, 64, 0, 220, 255)
    bild.render()
    time.sleep(0.03)
bild.enable_autorender()
```

So wandert ein Punkt über den Bildschirm. Die leere Fläche zwischen Löschen
und Zeichnen bleibt unsichtbar.

## Belege und Grenzen

Referenz ist die in der Aufgabenbeschreibung untersuchte ESP32-Firmware
`44.01.008-13-g6cc07873-dirty` vom 21.09.2022. Die gemeldete Introspektion
bestätigt die aufgeführten Methodennamen. Eine vorhandene Methode allein
belegt keine Aufrufsignatur.

- **G** steht für den [Gerätetest des Projektleiters](https://github.com/pmg-meine/pmg_digital_toolbox/issues/83#issuecomment-8295834992).
  Der Joystick änderte die Stiftposition und die Zeichnung im Speicher.
  Das Display zeigte die neue Linie erst nach `cyberpi.screen.render()`
  zuverlässig an. Einmaliges `cyberpi.screen.enable_autorender()` im
  Startstapel machte auch spätere Joystick-Bewegungen sichtbar. Der frühere
  Gerätebericht bestätigt außerdem `cyberpi.sprite()` und die Identität
  `cyberpi.screen is cyberpi.background`. Eigene Gerätemessungen stehen aus.
- **D** steht für dokumentierte Aufrufe aus dem [Makeblock-API-Handbuch, S. 19–26](https://www.lbotics.at/images/mbot2/files/mBot2_API_cyberpi.pdf#page=19)
  und dem [CyberPi-Lehrbuch, S. 51–63](https://wro.hu/wp-content/uploads/2025/10/Kreativ_robotika_CyberPi.pdf#page=51).
  Die [CyberPi-Erweiterung für mBlock](https://storage-eu.mblock.cc/ext-eu/extlist/prod/extract/1991332745845940224/e4e57148-ca78-42af-ac0f-ccec7c941b9d/cyberpi/index.js)
  liefert zusätzlich die Vorlagen für Positionen, Größen und Beschriftungsnummern.
- **I** steht für einen bestätigten Namen mit vorläufiger Signatur oder
  Wirkung im Simulator. Vor dem Unterricht auf der Zielfirmware prüfen.
  Das gilt auch für entsprechende Blöcke, besonders Pixel, Helligkeit und
  erweiterte Diagrammeinstellungen. Die Tabelle beschreibt das simulierte
  Verhalten. Die Geräteskripte unten prüfen die offenen Annahmen.

### Ohne ausdrückliche Moduswahl

Der Gerätetest belegt keinen einheitlichen Einschaltzustand aller Funktionen.
Der Simulator unterscheidet daher im Standardmodus die folgenden Fälle.

| Änderung | Löst im Simulator eine Aktualisierung aus? | Grundlage |
| --- | --- | --- |
| Text, Konsole, Diagramm oder Tabelle | Ja, auch in Ereignisstapeln | Bisheriges Verhalten und Beispiele im API-Handbuch. Gerätestart prüfen. |
| Stift beim Programmstart | Ja, bis alle Stapel erstmals auf Eingaben warten | Annäherung an die Zeichenbeispiele im Lehrbuch, S. 56–58 |
| Stift nach dieser ersten Wartephase | Nein. Die Änderung bleibt bis zur nächsten Aktualisierung im Speicher. | G für den Joystick, Zeitpunkt des Übergangs im Simulator angenähert |
| Pixel und Hintergrund | Ja | Bisheriges Verhalten. Auf dem Gerät kann eine zusätzliche Aktualisierung nötig sein. |
| Sprite allein | Nein | [Lehrbuch, S. 60](https://wro.hu/wp-content/uploads/2025/10/Kreativ_robotika_CyberPi.pdf#page=60). Startmodus auf der Zielfirmware prüfen. |

Ein Bild enthält immer alle Ebenen. Auch ein neuer Text kann dadurch eine
wartende Zeichnung sichtbar machen. Der Simulator erkennt die erste
Wartephase am gemeinsamen Zustand „Warte auf Ereignis“. Läuft ein Stapel
dauerhaft, tritt diese Phase unter Umständen nie ein. Für verlässliches
Verhalten in parallelen Programmen den Modus beim Start ausdrücklich wählen.
Dann gilt er unabhängig vom Wartezustand für alle Ebenen.

## Kompatibilitätsmatrix

Alle Namen liegen unter `cyberpi`. Ohne Angabe ist die Rückgabe `None`.
Koordinaten, Größen, Indizes und RGB-Kanäle sind ganze Zahlen. Bewegungen,
Winkel und Messwerte dürfen Dezimalzahlen sein. `farbe` bedeutet drei
RGB-Kanäle, im Simulator auch RGB-Tupel, `0xRRGGBB` oder englische Namen
(`red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `white`,
`black` und `r/o/y/g/c/b/p/w/k`). Für Programme auf dem Gerät bevorzugen
die Blöcke drei Kanäle. Der Simulator begrenzt sie auf 0 bis 255.
Schriftgrößen sind 12, 16, 24 oder 32 Pixel, anfangs 16. Der Browser nutzt
seine lokale Monospace-Schrift. Zeichenbreite, Umlaute, Unicode-Abdeckung,
Kantenglättung und Umbruch können vom Gerät abweichen.

| Aufruf | Bedeutung und Rückgabe im Simulator | Stand |
| --- | --- | --- |
| `display.show_label(message, size=None, x="center", y=None, index=0)` | Text oder Zahl, aktuelle Schriftgröße bei `None`. Nummer 0–7, je bis 2.048 Zeichen, Zeilenumbruch mit `\n`. Linke obere Textecke als x/y oder Position als x. | D, Standardwerte und Überschneidungen prüfen |
| `display.clear()` | Löscht alle sichtbaren Ebenen und Daten, Hintergrund schwarz. | D, Umfang prüfen |
| `display.clear_label(index=0)` | Entfernt die angegebene Beschriftung. | I |
| `display.set_brush(farbe)` | Anfangs weiß. Neue Texte, Diagrammwerte und Tabellenzellen übernehmen die Farbe. | D |
| `display.set_font(size)` | Standard für neue Beschriftungen. | I |
| `display.rotate_to(angle)` | −180, −90, 0, 90 oder 180°. Drehung der Ansicht im Uhrzeigersinn. Die Simulation startet bei 0°, das Lehrbuch nennt 90° als Geräteausrichtung. | D |
| `display.set_bri(value)`, `get_bri()` | 0–100 %, anfangs 100. Abfrage liefert int. Lineare Abdunkelung. | I |
| `display.off()`, `on()` | Bild ausblenden und wieder einblenden, Inhalt bleibt erhalten. | D, Bildspeicher prüfen |
| `display.get_width()`, `get_height()` | Jeweils 128 als int. | I |
| `display.render()`, `set_render_mode(automatic)` | Aktualisieren bzw. Automatik per bool schalten. Blockly verwendet die dokumentierten Methoden von `screen`. | I |
| `console.print(message)`, `println(message="")`, `clear()` | Text oder Zahl fortsetzen, Zeile abschließen oder Konsole leeren. Automatischer Umbruch und Scrollen. | D |
| `console.set_font(size)` | Schriftgröße für Konsolentext. | D |
| `console.set_text_max_len(length)`, `update()`, `show()`, `hide()` | Puffer 1–2.048 Zeichen, anfangs 2.048. Neu umbrechen, anzeigen oder verbergen. | I |
| `screen.fill(farbe)`, `background.fill(farbe)` | Färbt die Hintergrundebene. Auf dem Gerät kann erst eine Skizze oder Aktualisierung die Farbe sichtbar machen. | D |
| `screen.set_background_color(farbe)`, `get_background_color()`, `clean()` | Setzen, als RGB-int lesen oder Fläche in der gespeicherten Farbe löschen. Anfangs schwarz. | I |
| `screen.set_pixel(x,y,farbe)`, `get_color(x,y)`, `get_background_pixel(x,y)`, `is_color(x,y,farbe)` | 0–127. Lesen liefert RGB-int für die Grafik bzw. nur den Hintergrund. Außerhalb −1, Schreiben wirkungslos. Vergleich liefert bool. Ohne Text, Diagramme, Helligkeit oder Drehung. | I |
| `screen.enable_autorender()` | Automatisch aktualisieren. Im Simulator werden auch ausstehende Änderungen sichtbar. | G beim Start mit nachfolgenden Joystick-Zeichnungen, D |
| `screen.disable_autorender()` | Weitere Änderungen bis zum nächsten `render()` oder Wiedereinschalten sammeln. | D, Umfang am Gerät prüfen |
| `screen.render()` | Aktuelles Bild festhalten, ohne den Modus zu wechseln. | G für ausstehende Stiftspuren, D |
| `sketch.start()`, `end()`, `clear()` | Stift senken, anheben, Spuren löschen. Anfangs oben bei (64,64), weiß, Breite und Geschwindigkeit 1. | D |
| `sketch.set_speed(speed)`, `set_size(size)`, `set_color(farbe)` | Geschwindigkeit und Breite 1–10. Langsame Bewegung gibt zwischen Teilschritten die Ausführung frei. 10 zeichnet direkt. Keine Kalibrierung der Dauer. | D |
| `sketch.move(step)`, `move_x(step)`, `move_y(step)`, `move_to(x,y)` | Pixel in Blickrichtung, entlang einer Achse oder zu einem Ziel. Nur sichtbare Teile werden gezeichnet. | D, G für `move_y(-24)` beim Start und `move_x(8)` per Joystick |
| `sketch.cw(angle)`, `ccw(angle)`, `set_angle(angle)` | Rechts, links, absolut. 0° oben, 90° rechts als Startwert. | D |
| `sketch.get_x()`, `get_y()`, `get_size()`, `get_angle()` | Gerundete int-Werte, Richtung 0–359°. | D |
| `sketch.circle(radius,angle=360)` | Bogen rechts vom Stift, Radius in Pixeln. Annäherung mit bis zu 720 Segmenten. | D für zwei Argumente, Vorzeichen und Endlage prüfen |
| `sketch.forward(step)`, `backward(step)`, `set_position(x,y)`, `set_x(x)`, `set_y(y)` | Vor/zurück bzw. ohne Spur versetzen. | I |
| `sketch.set_heading(angle)`, `heading()`, `is_start()`, `reset()` | Richtung setzen, Richtung als int, Stift unten als bool, Ausgangszustand ohne Löschen der Spuren. | I |
| `sprite()`, `s.draw_pixel(pixels,x_size=16,y_size=16)` | Objekt mit lokaler Bitmap. RGB-int-Liste zeilenweise ab links oben, Rest transparent. Maße im Simulator 1–128. Anker in der Mitte bei (64,64). | D, Konstruktion laut Gerätebericht erfolgreich |
| `s.set_size(percent)`, `show()`, `hide()`, `delete()` | Positiver Maßstab, anfangs 100 %. Sichtbar ab Erstellung. Löschen gibt einen von acht Plätzen frei. | D, acht Plätze sind ein Simulationslimit |
| `s.set_position(x,y)`, `set_pixel(x,y,farbe)` | Anker verschieben bzw. lokalen Pixel setzen. Ohne Bitmap beginnt die Simulation mit einer transparenten Fläche 128 × 128. | I |
| `s.set_color(farbe)`, `set_brush(farbe)`, `set_stroke(width)`, `close_brush()` | Umrissfarbe, Breite 1–128, Umriss aus. Anfangs weiß, 1 Pixel. | I |
| `s.set_fill(farbe)`, `close_color()` | Füllfarbe setzen bzw. Füllung aus, anfangs aus. | I |
| `s.draw_line(x1,y1,x2,y2)`, `draw_polyline(points)` | Lokale Linie bzw. Liste aus bis zu 128 Koordinatenpaaren. | I |
| `s.draw_rectangle(x,y,w,h)`, `draw_triangle(x1,y1,x2,y2,x3,y3)` | Linke obere Ecke und positive Maße bzw. Eckpunkte. | I |
| `s.draw_circle(x,y,r)`, `draw_ellipse(x,y,rx,ry)` | Mittelpunkt und Radien in Pixeln. | I |
| `linechart.add(value)`, `set_step(step)` | Neuester Wert rechts, 0 unten, 100 oben. Ab zwei Punkten sichtbar. Abstand 1–128 Pixel, anfangs 1, Eingabe 0 wird auf 1 begrenzt. Bis zu 128 Werte. | D |
| `barchart.add(value)` | Bis 25 Balken, neue Farbe für jeden Balken. Gleiche Farbe aktualisiert im Simulator denselben Balken. Ältester weicht bei Überlauf. | D, Aktualisierung und Überlauf prüfen |
| Beide Diagramme `set_range(low,high)`, `add_data(value)`, `set_data(values)`, `set_data(value,index)` | Zahlenbereich mit low < high, anfangs 0–100, Werte am Rand abgeschnitten. Einzelwert anhängen, Zahlenfolge ersetzen oder vorhandenen Wert ab Index 0 ändern. | I |
| Beide Diagramme `update()`, `show()`, `hide()`, `clear_data()` | Neu anzeigen, einblenden, ausblenden oder leeren. | I |
| `table.add(row,column,value)` | Text oder Zahl, Zeile 1–4, Spalte 1–3. Zelle ersetzen, Abmessungen wachsen mit. Zu lange Werte werden abgeschnitten. Das Lehrbuch beschreibt Lauftext. | D, Grenzen am Gerät prüfen |
| `table.show()`, `hide()`, `clear_data()` | Einblenden, ausblenden oder alle Zellen entfernen. | I |

Positionen für `show_label` sind `top_left`, `top_mid`, `top_right`,
`mid_left`, `center`, `mid_right`, `bottom_left`, `bottom_mid` und `bottom_right`.
Die Simulation bietet keine allgemeine Sprite-Verwaltung oder Kreisdiagramme.
Interne Helfer wie `screen.copy` oder `sketch.get_screen` werden nicht vorausgesetzt.

## Prüfung auf dem Gerät

Jede Datei unter `probes/` ist ein eigenständiges Programm. Lade sie über
**MicroPython → Datei → Importieren**, führe sie zuerst im Simulator aus
und übertrage sie anschließend als eigenes Programm. Aktiviere die Ausgabe
des Roboters. Halte Firmwareversion, Ergebnis, erste abweichende Zeile,
Fehlertyp und ggf. ein Foto des Displays fest. Die folgenden Erwartungen
stammen aus der Simulation. Ein `TypeError` an einem vorläufigen Aufruf ist
ein wichtiger Befund zur Signatur. Bei Fehlern spätere Schritte einzeln testen.

| Programm | Erwartetes Bild bzw. Ausgabe |
| --- | --- |
| [Beschriftungen](probes/labels.py) | „oben“ wechselt nach rechts unten. „Grüße!“ bleibt cyan, bis Nummer 7 entfernt wird. |
| [Drehung](probes/rotation.py) | `Pixel 128 128`. Text wandert im Sekundentakt durch die Ecken. Ausgangslage des Roboters notieren. |
| [Licht](probes/brightness.py) | Soll/Ist 100, 25, 50. Nach einer Sekunde Dunkelheit ist „Licht“ wieder sichtbar. |
| [Konsole](probes/console.py) | „Hallo Welt“ steht in einer Zeile. Lange Zeilen brechen um und scrollen. Am Schluss bleibt „Ende“ in der Ausgabe. |
| [Pixel](probes/pixels.py) | `Alias True`, zwei rote Ecken auf Dunkelblau. Ist die erste Ecke schon in den zwei Sekunden vor `render()` sichtbar? An den Ecken 16711680 und True für Rot, außerhalb −1 und False. Mitte 64. Auf Tupel oder andere Farbtiefe achten. |
| [Aktualisierung](probes/render.py) | Rot erst nach `render()`, anschließend Grün automatisch. |
| [Joystick](probes/joystick.py) | Nach `Start 40` rechts drücken. `Rechts 72` meldet die neue Position. A zeigt die Linie mit `render()`. B schaltet die Automatik ein. Erneut rechts drücken. Bei `Rechts 80` verlängert sich die Linie ohne A. Zum Vergleich nach Neustart mit **Zeichnen mit dem Joystick** gleich rechts drücken. |
| [Stift](probes/sketch.py) | Start `64 64 90 1 False`, danach (84,64), nach dem Bogen (68,80) in Richtung 270°. Letzte Ausgabe prüft x außerhalb des Bildes. |
| [Bitmap](probes/bitmap.py) | Zwei Sekunden vor dem ersten `render()` auf sichtbare Änderungen achten. Danach drei vergrößerte Farbfelder und eine transparente Ecke. Die Gruppe wandert von der Mitte zu (32,32), verschwindet und erscheint wieder. |
| [Sprite-Formen](probes/shapes.py) | Gelbe Konturen und blaue Flächen. Pro Methode `ok` oder Fehler. Prüfe, ob die Formen zusammen sichtbar sind und wo der Ursprung liegt. |
| [Linien](probes/line.py) | Kurve wächst von rechts, Werte am Rand begrenzt. Ausblenden, neu skalieren und leeren. |
| [Balken](probes/bars.py) | 26 verschieden gefärbte Werte für 25 Plätze. Danach drei Balken mit 25, 50 und 75 % Höhe. |
| [Tabelle](probes/table.py) | `Grenzen 4 3`. Erste und letzte Zelle, zwei ungültige Adressen, dann 42 links oben. Aus- und Einblenden. |

Anschließend **Hallo CyberPi**, **Geometrische Formen**, **Zeichnen mit dem
Joystick**, **Ultraschall-Abstandsmesser** und **Sensordaten in einer Tabelle**
aus Blockly über die iPad-Brücke und den Broker übertragen. Vorschau, Download
und Übertragungsinhalt vergleichen. Auf dem Gerät insbesondere Stiftbewegung,
Tasten während des Zeichnens, gleichzeitige Sichtbarkeit von Kurve und Zahl
sowie die Aktualisierung derselben Tabellenzellen prüfen. Die Diagnosen
enthalten keine Motorbefehle.

## Aufbau und Aufwand

- [graphics.py](../firmware/graphics.py) wird mit den anderen simulierten
  Firmwaremodulen in der vorhandenen MicroPython-VM geladen. Alle Aufgaben
  sehen dieselben Objekte. Die bestehenden Zeitbudgets gelten auch für
  Grafikprogramme. Langsame Stiftbewegungen geben zwischen Teilschritten
  an den Scheduler zurück. Die Geschwindigkeitsstufe ist eine Annäherung.
- [interpreter.ts](../interpreter.ts) nutzt den vorhandenen numerischen
  Ein-/Ausgang für Pixel. Ab 100 gilt `100 + 128*y + x` für Schreiben auf den
  Hintergrund und Lesen der zusammengesetzten Grafik. Ab 16484 wird nur der
  Hintergrund gelesen. Kanal 2 übergibt die übrigen Operationen synchron
  innerhalb des Workers, mit Zahlen vor dem ersten senkrechten Strich und
  freiem Text danach. Pro Befehl höchstens 10.000 Byte und 260 Zahlen.
  Keine Änderung am Wasm-Port oder am Geräteprotokoll.
- [Surface.ts](Surface.ts) begrenzt Zeichenarbeit auf den sichtbaren Bereich.
  [Display.ts](Display.ts) verwaltet RGB-Werte mit −1 als Transparenz.
  Reihenfolge von hinten nach vorn ist Hintergrund, Stift, Sprites in
  Erstellungsreihenfolge, Linie, Balken, Tabelle, Beschriftungen, Konsole.
  Eine Fläche mit 128 × 128 int32 belegt 64 KiB. Hintergrund, Stift und acht
  maximale Sprite-Flächen belegen zusammen höchstens 640 KiB an Pixeln.
  Dazu kommen das zuletzt veröffentlichte und das vorbereitete Bild sowie
  begrenzte Text- und Messwertspeicher. Es gibt keine Befehlswarteschlange.
- `dirty` kennzeichnet Änderungen im Bildspeicher. `refreshRequested` zeigt
  an, ob sie beim nächsten `takeFrame()` veröffentlicht werden sollen.
  `takeFrame()` fasst Änderungen pro Simulationstakt zusammen. Im manuellen
  Modus hält `render()` eine Kopie des aktuellen Zustands fest. Weitere
  Aktualisierungen im selben Takt nutzen den Puffer erneut. Bei unverändertem
  Bild entfällt die Übertragung, bei reinen Text-, Drehungs- oder
  Helligkeitsänderungen entfällt das Pixelarray. Im Extremfall sind es
  60 × 64 KiB = 3,75 MiB/s an Pixeln, zuzüglich Metadaten.
  [updatePanel](../bridge.ts) übernimmt Änderungen im Hauptthread.
- [Screen.tsx](Screen.tsx) braucht nur `ScreenFrame` und Alternativtext.
  Es zeichnet RGB und Text auf ein Canvas mit 128 × 128 Pixeln, nutzt dasselbe
  ImageData erneut und skaliert das Ergebnis per CSS. Ein späterer Lieferant
  könnte RGB-Bilder mit leerer Beschriftungsliste bereitstellen.
  [useWindow.ts](useWindow.ts) begrenzt die Fenstergeometrie auf den
  Arbeitsbereich. Eine Größenänderung skaliert nur die Ansicht. Keine neue
  Speicherung, kein Netzabruf und keine Spiegelung physischer Displays.
- [graphics.ts](../../blockly/graphics.ts) liefert Blockdefinitionen,
  Standardwerte und Übersetzungen. Neue Zeichenbefehle mit `draw(...)`
  kennzeichnen. Beim Übersetzen sammelt Blockly die Initialisierung unter
  einem gemeinsamen Schlüssel in `definitions_`. Lose Blöcke tragen nichts
  dazu bei. Die Initialisierung hat keine Blockzuordnung. Explizite
  Moduswechsel behalten ihre Stelle und ihre Zuordnung im jeweiligen Stapel.
  Der [Generator](../../blockly/pythonGenerator.ts)
  ergänzt den [Formenhelfer](shapes.py) nur bei Bedarf einmal je Programm.
  Er zeichnet Umrisse und horizontale Fülllinien mit dokumentierten
  `sketch`-Operationen. Kreise und Ellipsen haben 48 Segmente. Der Helfer
  verwendet den gemeinsamen Stift, setzt Geschwindigkeit 10, Farbe und Breite
  und hebt ihn am Ende an. Er erzeugt keine Sprites und setzt die Zeichenfläche
  nicht zurück. Damit hängen die Formenblöcke nicht von ungeprüften
  Sprite-Signaturen ab. Die Namen der Helfer und des Zeichenstils sind für
  Blockly-Variablen reserviert. Vorschau, Ausführung, Editorübernahme, Download
  und Übertragung verwenden denselben Quelltext.

### Tests

`npm test` prüft mit der gebündelten VM unter anderem die sieben Beispielpaare,
alle neuen Blockvorgaben, die Prüfprogramme, Pixelwerte, Bildschirmwechsel
und parallele Ausführung. Nach `npm run build` und `npm run preview` mit lokal
verfügbarem Playwright im Projektverzeichnis ausführen.

```sh
SCREENSHOTS=images node scripts/mbot2-display.cjs chromium
node scripts/mbot2-display.cjs firefox webkit
node scripts/mbot2-events.cjs
node scripts/mbot2-appearance.cjs chromium
```

### Stichprobe zur Laufzeit

Im lokalen Produktionsbuild unter dem Pages-Pfad lief eine Endlosschleife mit
Pixelzugriffen parallel zu einem zweiten Ereignisstapel mit zehn Diagrammwerten
je simulierter Sekunde. Das Skript verschob und skalierte das Fenster, wartete
anschließend zwei Sekunden und las die Simulationszeit ab. Messung unter Linux
mit Playwright bei 1440 × 900 Pixeln.

| Browser | Ansicht | Simulierte Zeit | Verstrichene Zeit |
| --- | --- | ---: | ---: |
| Chromium 161 | 2D und 3D | 2,6 s | 2,614 s |
| Firefox 162 | 2D | 2,5 s | 2,514 s |
| WebKit 27.2 | 2D | 2,3 s | 2,479 s |

Die Anzeige löst auf 0,1 Sekunden auf. Die Einzelmessungen zeigen, dass die
Simulation während der Bedienung weiterläuft. Sie erlauben keine Aussage zur
Bildrate auf einem iPad oder zur Zeichengeschwindigkeit auf dem ESP32.
