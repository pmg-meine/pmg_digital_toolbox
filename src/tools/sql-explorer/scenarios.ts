export type Scenario = {
  id: string;
  name: string;
  description: string;
  version: number;
  example: string;
  initialization: string;
};

// Data is generated exclusively from stable sequences; no real persons are used.
export const scenarios: Scenario[] = [{
  id: 'schule', name: 'Schuldatenbank', version: 1,
  description: 'Eine fiktive Schule mit Bibliothek, Mensa und Arbeitsgemeinschaften.',
  example: "SELECT *\nFROM schueler\nWHERE klasse = '10a';",
  initialization: `
CREATE TABLE lehrkraefte (id integer PRIMARY KEY, vorname text NOT NULL, nachname text NOT NULL, kuerzel text NOT NULL UNIQUE);
CREATE TABLE klassen (bezeichnung text PRIMARY KEY, jahrgang integer NOT NULL, raum text, klassenleitung_id integer REFERENCES lehrkraefte(id));
CREATE TABLE schueler (id integer PRIMARY KEY, vorname text NOT NULL, nachname text NOT NULL, geburtsdatum date, klasse text REFERENCES klassen(bezeichnung), wohnort text);
CREATE TABLE buecher (id integer PRIMARY KEY, titel text NOT NULL, autor text, genre text, erscheinungsjahr integer);
CREATE TABLE ausleihen (id integer PRIMARY KEY, schueler_id integer REFERENCES schueler(id), buch_id integer REFERENCES buecher(id), ausleihdatum date, faelligkeitsdatum date, rueckgabedatum date);
CREATE TABLE gerichte (id integer PRIMARY KEY, bezeichnung text NOT NULL, kategorie text, preis numeric(5,2));
CREATE TABLE bestellungen (id integer PRIMARY KEY, schueler_id integer REFERENCES schueler(id), gericht_id integer REFERENCES gerichte(id), datum date, anzahl integer);
CREATE TABLE arbeitsgemeinschaften (id integer PRIMARY KEY, bezeichnung text NOT NULL, lehrkraft_id integer REFERENCES lehrkraefte(id), wochentag text);
CREATE TABLE teilnahmen (schueler_id integer REFERENCES schueler(id), ag_id integer REFERENCES arbeitsgemeinschaften(id), PRIMARY KEY (schueler_id, ag_id));
INSERT INTO lehrkraefte SELECT i, (ARRAY['Anna','Ben','Clara','David','Eva'])[1+i%5], (ARRAY['Meyer','Schulz','Weber','Fischer','Wagner'])[1+i%5], 'L'||i FROM generate_series(1,70) i;
INSERT INTO klassen SELECT (5+(i-1)/4)::text || chr(97+(i-1)%4), 5+(i-1)/4, 'R'||(100+i), i FROM generate_series(1,36) i;
INSERT INTO schueler SELECT i, (ARRAY['Mia','Leon','Emma','Noah','Lina','Finn','Amira','Paul','Sophia','Emil'])[1+i%10], (ARRAY['Meyer','Schulz','Weber','Fischer','Wagner','Becker','Hoffmann','Koch','Bauer','Richter','Wolf'])[1+(i*7)%11], DATE '2006-01-01' + (i*7%3000), (5+(i*17%36)/4)::text || chr(97+(i*17%36)%4), (ARRAY['Celle','Hannover','Peine','Gifhorn','Lehrte'])[1+i%5] FROM generate_series(1,850) i;
INSERT INTO buecher SELECT i, 'Buch '||i, 'Autor '||(1+i%80), (ARRAY['Roman','Sachbuch','Krimi','Fantasy'])[1+i%4], 1980+i%45 FROM generate_series(1,500) i;
INSERT INTO ausleihen SELECT i, 1+(i*37%850), 1+(i*13%500), DATE '2024-01-01'+i%700, DATE '2024-01-15'+i%700, CASE WHEN i%3=0 THEN NULL ELSE DATE '2024-01-10'+i%700 END FROM generate_series(1,1500) i;
INSERT INTO gerichte SELECT i, 'Gericht '||i, (ARRAY['vegetarisch','vegan','Fleisch'])[1+i%3], 2.50+(i%15)*0.20 FROM generate_series(1,40) i;
INSERT INTO bestellungen SELECT i, 1+(i*19%850), 1+(i*i%40), DATE '2024-01-01'+i%700, 1+i%3 FROM generate_series(1,5000) i;
INSERT INTO arbeitsgemeinschaften SELECT i, (ARRAY['Theater','Robotik','Musik','Sport','Kunst'])[1+i%5]||' '||i, i, (ARRAY['Montag','Dienstag','Mittwoch','Donnerstag','Freitag'])[1+i%5] FROM generate_series(1,15) i;
INSERT INTO teilnahmen SELECT 1+((i-1)%125), 1+((i-1)/125)*7+((i-1)%7) FROM generate_series(1,250) i;
`,
}];
