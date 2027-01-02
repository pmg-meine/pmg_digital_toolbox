# Vom Simulator zum mBot2

Der Simulator funktioniert auch ohne iPad oder Broker. **Start, Pause und Stopp gelten nur für die Simulation.** Auf dem CyberPi läuft das übertragene Programm eigenständig. Es kann direkt nach dem Übertragen starten. Auch das Trennen der Verbindung und das Schließen des Browsers halten den echten Roboter nicht an. Benutze für den ersten Versuch ein Programm ohne Motorbefehle.

## Zwei Verbindungen zum Broker

Die Toolbox bleibt auf HTTPS. In der iPad-App funktioniert die direkte Verbindung über WebKit ohne Broker. Am Computer brauchst du einen lokalen Broker und eine iPad-App im selben Netz. Die beiden Adressen können unterschiedliche Protokolle haben.

| Verbindung | Beispiel für ein vertrauenswürdiges Netz | Beispiel mit TLS |
| --- | --- | --- |
| Browser zum Broker auf dem Computer oder Terminalserver | `ws://127.0.0.1:8765` (Standard) | `wss://localhost:8765` |
| iPad zum Broker im lokalen Netz | `ws://192.168.1.23:8766` | `wss://broker.schule.example:8766` |

**Unverschlüsselt** bedeutet, dass auf diesem Weg jemand Kopplungsdaten, Sitzungsschlüssel, Programme, Befehle und Ausgaben mitlesen oder verändern kann. WS benötigt kein Zertifikat. Nutze es nur in ausdrücklich vertrauenswürdigen Netzen wie einem isolierten Unterrichtsnetz. Eine private IP-Adresse allein genügt dafür nicht. Verwende in gemeinsam genutzten oder unbekannten Netzen WSS für beide Verbindungen.

## Verbinden und beobachten

1. Öffne das Tablet-Symbol in der oberen Leiste. In der iPad-App wählst du **App verbinden**. Am Computer wählst du **iPad verbinden**, prüfst die Browser-Adresse und wählst **Kopplung starten**. Erlaube bei Bedarf den Zugriff auf das lokale Netzwerk. Prüfe die angezeigte iPad-Adresse und scanne den Code mit der mBot2-App. Alternativ zeigt **Manuell koppeln** die Angaben für die Eingabe am iPad. Halte den Code geheim. Mit **Code erneuern** verliert der alte Code seine Gültigkeit.
2. Tippe auf **Roboter suchen**. Vergleiche Name und Kennung mit deinem Roboter. Die Signalstärke allein reicht bei mehreren Robotern im Raum nicht aus. Wähle **Verbinden** in der passenden Zeile. Das geht schon während der Suche. Die Suche endet dann automatisch.
3. Mit **Ausgabe starten** kannst du ein laufendes Programm beobachten. Schließe das Fenster mit dem Kreuz und öffne in der Simulation **Programmausgabe → Roboter**. Zeitstempel sind standardmäßig eingeschaltet. Mit den Symbolen neben der Quelle kannst du den gesamten noch vorhandenen Verlauf der gewählten Quelle kopieren oder als Textdatei herunterladen. Beide Aktionen übernehmen die Einstellung für Zeitstempel. Unter **Optionen** kannst du die Zeitstempel ausschalten oder die Anzeige leeren. Beim Hochscrollen pausiert das automatische Scrollen. Mit dem Pfeil nach unten springst du zur neuesten Zeile. **System** zeigt den Verbindungs- und Übertragungsverlauf. Während einer Unterbrechung können Zeilen fehlen.
4. Zum Beenden öffne das Tablet-Symbol erneut. **Roboter trennen** gibt den Roboter frei. **Verbindung beenden** beendet auch die Verbindung zur App. Bei einer kurzen Unterbrechung kannst du im gleichen Tab **Erneut verbinden** wählen. Nach Ablauf der Sitzung oder Neuladen der Seite musst du neu koppeln.

## Wenn die Kopplung scheitert

Der Browser meldet häufig nur, dass die Verbindung fehlgeschlagen ist.

- Prüfe, ob der Broker auf dem Computer oder im richtigen Raum auf dem Terminalserver läuft. Vergleiche Protokoll und Port mit der Konfiguration.
- Prüfe in den Website-Berechtigungen, ob der Browser auf das lokale Netzwerk bzw. den eigenen Rechner zugreifen darf. Starte die Kopplung danach erneut.
- Sperrt der Browser WS auf einer HTTPS-Seite als gemischten Inhalt, frage nach einem WSS-Zugang. Schalte keine Schutzfunktionen ab. Bei WSS müssen Zertifikatskette und Hostname oder IP-Adresse zum jeweiligen Ziel passen.
- Lass die Freigabe am Broker prüfen. Er muss beim Verbindungsaufbau den genauen Ursprung der Toolbox (Origin mit Schema, Host und effektivem Port) sowie die lokale Zieladresse samt Port (Host) prüfen. Die Freigabe gilt für den gesamten Ursprung.
- Falls der Code erscheint, aber das iPad keine Verbindung bekommt, prüfe die LAN-Adresse, die Netzfreigabe der App und die Gültigkeit des Codes. Bei WS benötigen alle Beteiligten Version 0.2.0.

## Programm übertragen

Wähle in Blockly **Abstand ausgeben** und vergleiche die **MicroPython-Vorschau** mit dem Quelltext unter **Auf Roboter übertragen** (Pfeil nach oben). Im MicroPython-Editor wird der aktuelle Text einschließlich ungespeicherter Änderungen verwendet. Prüfe Kennung, Dateiname, Größe in UTF-8-Bytes und Inhalt. Am gekoppelten Computer startet **Programm übertragen** die Übertragung ohne weitere Rückfrage am iPad. In der eingebetteten Toolbox öffnet **Übertragung anfragen** die Bestätigung auf dem iPad. Nachträgliche Änderungen betreffen erst die nächste Übertragung.

Starte die Übertragung nur, wenn der richtige Roboter ausgewählt ist und das bisherige Programm überschrieben werden darf. Ein Abbruch stellt das alte Programm nicht wieder her. Sobald das Schreiben abgeschlossen wird, ist kein sicherer Abbruch mehr möglich. Beim Neustart kann Bluetooth kurz getrennt werden. Die App verbindet sich erneut. **Programm übertragen** bestätigt den Empfang der Datei. Prüfe am Roboter, ob das Programm läuft. Prüfe den Roboter auch nach Verbindungsverlust, bevor du erneut überträgst. Der Browser wiederholt die Übertragung nie automatisch.

## Ansichten mit synthetischen Testdaten

[Kopplung am Computer](../screenshots/hardware-broker.png) · [Browser und iPad über WS](../screenshots/hardware-ws.png) · [WSS im Browser und WS am iPad](../screenshots/hardware-endpoints.png)

[Roboterauswahl](../screenshots/hardware-discovery.png) · [Übertragung](../screenshots/hardware-upload.png) · [Ausgabe auf dem Tablet](../screenshots/hardware-console.png) · [Schmale Ansicht](../screenshots/hardware-narrow.png)

## Schnittstellen und Datenschutz

- Grundlage ist [mbot2_protocol 0.2.0 aus PR #4](https://github.com/pmg-meine/mbot2_protocol/tree/8738cdb45cce14477510eadcfdbdf77a1c240720). [protocol.lock.json](protocol/protocol.lock.json) hält die Commit-IDs fest. Unter `protocol/v0.2.0` liegen Spezifikation, Schemas und Testdaten. Aktualisiere sie zusammen und prüfe alle Szenarien und Adressfälle.
- WS bietet ausschließlich 0.2.0 an. Für bestehende WSS- und WebKit-Installationen bleibt [0.1.0](https://github.com/pmg-meine/mbot2_protocol/tree/b31f9470849d6ba2419c0f74a2c3c1d1d389ff62) mit eigenen Schemas verfügbar. Bei einer Brokersitzung sind Wiederaufnahme und `bridge.hello` an die ausgehandelte Version gebunden. Die Wiederaufnahme nutzt dieselbe Browser-Adresse. Bei Fehlern gibt es keinen automatischen Wechsel von WSS auf WS.
- `MbotClient` ordnet Antworten über eindeutige IDs zu, begrenzt offene Anfragen auf 32 und wartet höchstens zehn Sekunden. Die lokal gebündelte MIT-Bibliothek `@cfworker/json-schema` prüft die originalen Schemas (Draft 2020-12) einschließlich der methodenspezifischen Ergebnisse. So entfällt ein zweiter, handgeschriebener Satz von Prüfregeln. Die Schema-URLs dienen nur als Schlüssel. Es werden keine Schemas aus dem Netzwerk geladen. Die vorhandene Bibliothek `qrcode` erzeugt das Bild lokal.
- `HardwareSession` verwaltet genau eine Verbindung pro Werkzeuginstanz. Sie trennt Verbindung, Roboterwahl, Ausgabe und Übertragung von der Simulationslaufzeit. Der Tab hält Sitzungsschlüssel ausschließlich im Arbeitsspeicher. Bei erfolgreicher Wiederaufnahme wechselt der Schlüssel. Eine erneute Aushandlung liest den Status von App, Roboter und offener Übertragung und abonniert die Ausgabe bei Bedarf neu. Es gibt keine automatische Suche nach lokalen Diensten.
- Nur **Kopplung starten** öffnet die erste Browser-Verbindung. Erlaubt sind `ws://` und `wss://` mit `127.0.0.1`, `localhost` oder `[::1]` und einem dezimalen Port von 1 bis 65535 ohne führende Nullen. Zusätze wie Pfade, Anmeldedaten oder Abfrageparameter sind ausgeschlossen.
- Für QR-Code und manuelle Eingabe gilt das [Kopplungsobjekt v1](protocol/v0.2.0/spec/pairing.md) mit der unveränderten Adresse des Brokers für das iPad. Der Browser prüft Schreibweise und IP-Adressen. Er löst diesen Namen nicht auf und öffnet keine Verbindung dorthin. Für WS sind nur private IPv4-Adressen (RFC 1918) und lokale IPv6-Adressen aus `fc00::/7` zulässig. Broker und iPad müssen auch alle DNS-Antworten prüfen. Die App muss vor dem Senden der Zugangsdaten die tatsächliche Gegenstelle und den Port prüfen. Keine Inhalte, Codes oder Schlüssel protokollieren.
- Für WKWebView gilt als abzustimmende Adapterkonvention `window.webkit.messageHandlers.mbot2.postMessage(objekt)`. Antworten kommen als Rückgabe oder Promise oder über ein Fensterereignis `mbot2:message` mit der Nachricht in `CustomEvent.detail` (Objekt oder JSON-Text). Benachrichtigungen nutzen dasselbe Ereignis. Bei Kanalverlust sendet die App `mbot2:disconnect`. Die App muss nur das vertrauenswürdige Hauptdokument zulassen, den Kanal bei Navigation freigeben und die native Bestätigung erzwingen. Diese Namen gehören zum Adapter und sind im gemeinsamen Nachrichtenprotokoll nicht festgelegt. Beim erneuten Verbinden fragt der Client den aktuellen Status ab.
- Die Konsole bündelt Aktualisierungen alle 100 ms. Für die Roboterübertragung werden maximal 65.536 ausstehende UTF-8-Bytes und 1.024 Fragmente gepuffert. Die Verläufe von Roboter und Simulation halten jeweils bis zu 5.000 Zeilen und 2 MiB UTF-8-Text einschließlich Zeilenumbrüchen. Der Systemverlauf hält 100 Einträge. Die Konsole zeigt die Anzahl entfernter Zeilen getrennt von Übertragungsverlusten an. Kopieren und Download erfolgen nur auf Anforderung lokal im Browser.

## Prüfung vor dem Unterricht

Mit `npm run dev` steht im Verbindungsfenster **Testmodus ohne Hardware** bereit. Er simuliert die Kopplung, mehrere Roboter, eine native Entscheidung und Konsolenausgaben ohne Netzwerk. Wähle auch Ablauf, Ablehnung, Abbruch, Verbindungsfehler, Unterbrechung und unbestätigten Start. Für den automatischen Durchlauf nutze `npm test -- src/tools/mbot2/hardware`. Die Screenshots zeigen Testdaten. Folgende Prüfungen mit echter Hardware stehen aus.

1. **Direkt auf dem iPad** – Öffne die bereitgestellte Seite im WKWebView und verbinde die App. Prüfe, dass kein QR-Code und keine Brokeranfrage erscheinen. Verweigere Bluetooth, erlaube es anschließend und prüfe die Statusanzeige. Lade die Seite neu und verbinde erneut. Vergleiche die angezeigte Verbindung mit der App.
2. **Über den Broker** – Verwende zwei Windows-Sitzungen am gleichen Terminalserver mit zwei iPads und zwei Robotern. Prüfe im Browser zuerst den reinen Simulationsbetrieb ohne lokale Anfragen. Prüfe die gehostete HTTPS-Seite in Chromium und Firefox mit erteilter und verweigerter lokaler Netzwerkfreigabe. Teste beide Adresspaare aus der Tabelle sowie eine gemischte Konfiguration. Prüfe die Warnung für jeden WS-Weg und einen WSS-Fehler ohne Wechsel zu WS. Starte beide Kopplungen. Prüfe unterschiedliche Codes, den LAN-Endpunkt, Ablauf, Erneuerung und manuelle Eingabe. Ein alter Code darf keinen Zugang mehr gewähren. Kopple jeweils nur das zugehörige iPad.
3. **Auf beiden Wegen** – Wähle während der Suche gezielt den zweiten Roboter und beobachte dessen bestehendes Programm. Prüfe die Zuordnung der Ausgabe auch bei gleichen Gerätenamen. Teste einen Abbruch und in der eingebetteten Toolbox auch die Ablehnung. Übertrage anschließend das Blockly-Beispiel und einen ungespeicherten MicroPython-Text mit Umlauten. Vergleiche Vorschau, exportierte Datei und empfangenen Text. Prüfe, dass nur die eingebettete Toolbox am iPad nachfragt. Prüfe Fortschritt, Ergebnis und Konsolenausgabe. Währenddessen dürfen Simulation und Editor unabhängig funktionieren.
4. **Unterbrechungen** – Unterbrich Bluetooth und danach separat das Netz vor und nach der Dateibestätigung. Prüfe die Wiederaufnahme innerhalb der Frist, den Ablauf danach und die explizite Trennung. Achte auf doppelte Übertragungen, veraltete Anzeigen und Ausgaben aus der jeweils anderen Sitzung. Prüfe mit einem reinen Ausgabeprogramm, dass Simulationsstopp und Browserende den CyberPi nicht anhalten.

### Vergleich nach der Umstellung auf MicroPython

Der Projektleiter hat den bisherigen Upload auf Originalfirmware bestätigt. Wiederhole die folgenden Prüfungen mit dem neuen Stand sowohl direkt im iPad als auch über den Broker. Nutze eine freie Testfläche. Ein übertragenes Programm kann sofort losfahren.

- [ ] **Geradeaus fahren** simulieren, die Vorschau als `main.py` speichern und mit der Übertragung vergleichen. Der Text enthält nur Firmware-Aufrufe und gewöhnliches MicroPython. Prüfe, dass weder Block-IDs noch Markierungscode oder Importe aus der Simulation vorkommen.
- [ ] Beide Fahrtrichtungen und eine Drehung prüfen. Nach dem Warten beide Encoder ausgeben. Vergleiche die Vorzeichen der Rohwerte von EM1 und EM2, die in Blockly angezeigten Winkel und die Gyroskoprichtung.
- [ ] **Abstand ausgeben** bei einem bekannten Abstand ausführen. Beschriftung, Reihenfolge und Messwert in den Ausgaben **Simulation** und **Roboter** vergleichen.
- [ ] **Quadrat fahren** mit vier Wiederholungen und Wartezeiten prüfen. Unterschiede bei Strecke und Drehwinkel festhalten.
- [ ] Eine Variable auf 20 setzen, zweimal um 5 erhöhen und mit einem Text mit Umlauten ausgeben. Prüfe die Ausgabe 30 und den unveränderten Text.
- [ ] Diese Programme mehrfach ohne Neustart der Bridge übertragen. Anschließend die Vorschau im Texteditor öffnen und unverändert erneut übertragen. Bestätigungsstatus, Programmstart und Zuordnung der Ausgabe zum richtigen Gerät prüfen.

### Ereignisprogramme auf dem mBot2 prüfen

Übertrage die folgenden Blockly-Programme direkt aus der Vorschau auf beiden Wegen und vergleiche jeweils den Inhalt mit der exportierten `main.py`. Protokolliere Firmwareversion und Abweichungen. Die bisherigen Versuche mit [Referenzprogramm A](../python/reference/shared.py) und [B](../python/reference/busy.py) stammen vom Projektleiter. Die neu erzeugten Programme müssen noch auf dem Gerät geprüft werden.

- [ ] **Zwei Aufgaben gleichzeitig** ausführen. Die LEDs wechseln zweimal pro Zählschritt. Beide Aufgaben bleiben aktiv.
- [ ] **Gemeinsamer Zähler** testen. A setzt zurück, B lässt die LEDs aufleuchten. Währenddessen läuft der Zähler weiter. Einen zweiten B-Stapel ergänzen. Halten, Loslassen und erneutes Drücken während und nach der Wartezeit vergleichen.
- [ ] **Roboter mit Tasten steuern** und **Joystick-Steuerung** mit frei drehenden Rädern testen. A startet, B stoppt. Alle vier Richtungen, Weiterfahrt nach dem Loslassen und Stopp durch die Mitte prüfen.
- [ ] **Hindernisüberwachung** mit freilaufenden Rädern und einem Hindernis am Sensor testen. Bei Rot müssen die Motoren stehen bleiben. Danach die Sensorfreigabe prüfen. Abschließend ohne Neustart der Bridge erneut übertragen.
