# SQL Explorer PoC

Szenarien werden in `scenarios.ts` registriert. Die Initialisierung erfolgt einmalig in einer Transaktion; die gespeicherte Szenarioversion ist ein Marker, kein automatisches Migrationssignal. Änderungen an bestehenden Datensätzen werden nicht automatisch eingespielt. Inkompatible Änderungen benötigen eine explizite Migration oder einen bestätigten Reset. Der IndexedDB-Name enthält den Vite-Deployment-Basispfad, die Szenario-ID und die Speicherformatversion. PGlites Worker koordiniert Tabs derselben Datenbank. Reset entfernt Datenbankschemas innerhalb dieser einen Datenbank, keine anderen IndexedDB-Datenbanken.

Die Anzeige begrenzt Ergebnisse auf 200 Zeilen; PostgreSQL und PGlite müssen jedoch zunächst das gesamte Ergebnis erzeugen und übertragen. Teure Abfragen können daher viel Speicher und Zeit benötigen. Es gibt derzeit keinen Abbruch und kein Zeitlimit. Das Schließen des Tabs kann bei einer laufenden Abfrage nötig sein. Kein SQL oder Datenbankinhalt wird durch das Werkzeug an einen Dienst übertragen.

Automatisierte Tests verwenden PGlite im Speicher. IndexedDB, gleichzeitige Tabs, Worker-Assets auf GitHub Pages sowie Bedienung und Darstellung in Chromium, Firefox, Safari und iPadOS Safari sind noch manuell zu überprüfen. Der Produktionsbau allein belegt diese Laufzeitfälle nicht.

Die Szenario-ID steht als `scenario`-Parameter vor der Hash-Route in der URL. Unbekannte IDs öffnen das erste registrierte Szenario. Die Tabellenvorschau lädt jeweils 100 Zeilen mit LIMIT und OFFSET; bei gleichzeitigen Änderungen an der Tabelle können sich Zeilen zwischen den Seiten verschieben. Ohne eigene Sortierung garantiert SQL keine feste Reihenfolge.

Die Schuldatenbank (Version 4) beschreibt eine fiktive Schule im Schuljahr
2026/2027 mit dem festen Stichtag 07.12.2026. Namen und Datensätze sind
synthetisch und werden deterministisch erzeugt. Alle Personen haben verschiedene
vollständige Namen. Die 70 Lehrkräfte haben außerdem unterschiedliche Nachnamen.
Jede Klasse hat eine eigene Klassenleitung. Bereits gespeicherte Datenbanken
werden beim Öffnen nicht überschrieben. Erst „Datenbank zurücksetzen“ übernimmt
die neue Version und verwirft nach Bestätigung die lokalen Änderungen.

Standardmäßig arbeitet der Explorer temporär im Arbeitsspeicher. Datenbank und
Verlauf gehen beim Neuladen verloren. Erst nach ausdrücklicher Auswahl werden
die vorhandene szenario- und deployment-spezifische IndexedDB-Datenbank und der
lokale Abfrageverlauf geöffnet beziehungsweise gespeichert. Beim Wechsel gehen
ungespeicherte temporäre Änderungen verloren. Keine echten personenbezogenen
Daten eingeben.
