// All records are fictional. Stable SQL sequences and a fixed reference date make
// initialization and reset reproducible without relying on the browser clock.
export const schoolInitialization = `
CREATE TABLE lehrkraefte (id integer PRIMARY KEY, vorname varchar(50) NOT NULL, nachname varchar(50) NOT NULL, kuerzel varchar(5) NOT NULL UNIQUE);
CREATE TABLE klassen (bezeichnung varchar(5) PRIMARY KEY, jahrgang integer NOT NULL, raum varchar(10) NOT NULL UNIQUE, klassenleitung_id integer NOT NULL REFERENCES lehrkraefte(id));
CREATE TABLE schueler (id integer PRIMARY KEY, vorname varchar(50) NOT NULL, nachname varchar(50) NOT NULL, geburtsdatum date NOT NULL, klasse varchar(5) NOT NULL REFERENCES klassen(bezeichnung), wohnort varchar(80) NOT NULL);
CREATE TABLE buecher (id integer PRIMARY KEY, titel varchar(150) NOT NULL, autor varchar(100) NOT NULL, genre varchar(50) NOT NULL, erscheinungsjahr integer NOT NULL);
CREATE TABLE ausleihen (id integer PRIMARY KEY, schueler_id integer NOT NULL REFERENCES schueler(id), buch_id integer NOT NULL REFERENCES buecher(id), ausleihdatum date NOT NULL, faelligkeitsdatum date NOT NULL, rueckgabedatum date);
CREATE TABLE gerichte (id integer PRIMARY KEY, bezeichnung varchar(100) NOT NULL UNIQUE, kategorie varchar(50) NOT NULL, preis numeric(5,2) NOT NULL CHECK (preis > 0));
CREATE TABLE bestellungen (id integer PRIMARY KEY, schueler_id integer NOT NULL REFERENCES schueler(id), gericht_id integer NOT NULL REFERENCES gerichte(id), datum date NOT NULL, anzahl integer NOT NULL CHECK (anzahl > 0));
CREATE TABLE arbeitsgemeinschaften (id integer PRIMARY KEY, bezeichnung varchar(100) NOT NULL UNIQUE, lehrkraft_id integer NOT NULL REFERENCES lehrkraefte(id), wochentag varchar(15) NOT NULL);
CREATE TABLE teilnahmen (schueler_id integer NOT NULL REFERENCES schueler(id), ag_id integer NOT NULL REFERENCES arbeitsgemeinschaften(id), PRIMARY KEY (schueler_id, ag_id));

INSERT INTO lehrkraefte (id, vorname, nachname, kuerzel)
SELECT id,
  (ARRAY['Anna','Ben','Clara','David','Eva','Fatima','Jonas','Sophie','Mert','Nora'])[1 + (id - 1) % 10],
  nachname, 'L' || id
FROM unnest(ARRAY[
  'Meyer', 'Bergmann', 'Kowalski', 'Roth', 'Demir', 'Kruse', 'Hartmann', 'Seidel', 'Jansen', 'Vogt',
  'Yıldız', 'Schulz', 'Krause', 'Pohl', 'Neumann', 'Lehmann', 'Okafor', 'Franke', 'Busch', 'Reimann',
  'Winkler', 'Schuster', 'Berger', 'Keller', 'Weber', 'Reuter', 'Böhm', 'Aydin', 'Petersen', 'Tran',
  'Fischer', 'Lindner', 'Schmitt', 'García', 'Mertens', 'Lorenz', 'Köhler', 'Braun', 'Schubert', 'Singh',
  'Wagner', 'Scholz', 'Zimmermann', 'Nasser', 'Bach', 'Fuchs', 'Winter', 'Sommer', 'Hahn', 'Jung',
  'Yilmaz', 'Krämer', 'Kleinert', 'Vogel', 'Santos', 'Brandes', 'Paulsen', 'Riedel', 'Otto', 'Herrmann',
  'Özdemir', 'Wolff', 'Lenz', 'Liu', 'Schwarz', 'Pfeiffer', 'Behrens', 'Möller', 'Jonas', 'Dietrich'
]) WITH ORDINALITY AS teachers(nachname, id);

-- Reserve the class leads for 10a–c and give every other class its own teacher.
INSERT INTO klassen
SELECT jahrgang::text || chr(97+klasse), jahrgang,
  CASE WHEN jahrgang=10 AND klasse<3 THEN 'R30'||(klasse+1) ELSE 'R'||(100+(jahrgang-5)*6+klasse) END,
  CASE 1+(jahrgang-5)*6+klasse
    WHEN 31 THEN 12 WHEN 32 THEN 18 WHEN 33 THEN 25
    WHEN 12 THEN 31 WHEN 18 THEN 32 WHEN 25 THEN 33
    ELSE 1+(jahrgang-5)*6+klasse
  END
FROM generate_series(5,10) jahrgang CROSS JOIN generate_series(0,5) klasse;

INSERT INTO schueler VALUES
(101,'Emma','Müller','2011-03-15','10a','Meine'),
(102,'Leon','Schmidt','2012-07-22','9b','Rötgesbüttel'),
(103,'Mia','Weber','2011-05-09','10a','Meine'),
(104,'Paul','Fischer','2014-11-18','7c','Vordorf'),
(105,'Lina','Wagner','2013-02-24','8a','Adenbüttel');
-- Expand class capacities into slots, reserving the five specified students.
WITH classes AS (
 SELECT bezeichnung, jahrgang, row_number() OVER (ORDER BY jahrgang, bezeichnung) AS nr FROM klassen
), slots AS (
 SELECT bezeichnung, jahrgang, row_number() OVER (ORDER BY nr, slot) AS position
 FROM classes CROSS JOIN LATERAL generate_series(1,
   (CASE WHEN nr=1 THEN 18 WHEN nr=2 THEN 29 WHEN nr<=23 THEN 24 ELSE 23 END)::integer
   - CASE bezeichnung WHEN '10a' THEN 2 WHEN '9b' THEN 1 WHEN '7c' THEN 1 WHEN '8a' THEN 1 ELSE 0 END) slot
), available_names AS (
 SELECT vorname, nachname
 FROM unnest(ARRAY[
   'Mia','Leon','Emma','Noah','Lina','Finn','Amira','Paul','Sophia','Emil',
   'Aylin','Ömer','Zoë','Luca','Marie','Mila','Elias','Maja','Jonah','Ella',
   'Theo','Leni','Ida','Jakob','Yuna','Samir','Nele','Louis','Sofia','Oskar',
   'Jana','Ben','Clara','Mert','Lea','Yusuf','Malik','Leyla','Alex','Jule'
 ]) AS vorname
 CROSS JOIN unnest(ARRAY[
   'Müller','Schmidt','Weber','Fischer','Wagner','Meyer','Yılmaz','Nguyen','Kaya','Becker',
   'Öztürk','Schneider','Hoffmann','Wolf','Klein','Richter','Schäfer','Koch','König','Peters',
   'Engel','Nowak','Ali','Brandt','Schröder','Hansen','Schulz','Bauer','Krüger','Lange'
 ]) AS nachname
 EXCEPT SELECT vorname, nachname FROM schueler
 EXCEPT SELECT vorname, nachname FROM lehrkraefte
), names AS (
 -- Shuffle the pairs reproducibly so classmates do not all share a surname.
 SELECT vorname, nachname, row_number() OVER (ORDER BY md5(vorname || ' ' || nachname)) AS position
 FROM available_names
)
INSERT INTO schueler
SELECT (105+position)::integer, vorname, nachname,
 make_date((2021-jahrgang-(position%2))::integer, 1, 1) + (position*37%365)::integer,
 bezeichnung,
 (ARRAY['Meine','Meine','Meine','Meine','Rötgesbüttel','Vordorf','Adenbüttel','Groß Schwülper','Didderse','Isenbüttel','Gifhorn','Braunschweig','Abbesbüttel'])[1+(position*7)%13]
FROM slots JOIN names USING (position) ORDER BY position;

INSERT INTO buecher
SELECT i, (ARRAY['Tintenherz','Der Sternenwald','Das Geheimnis der Brücke','Die Zeitmaschine','Reise zum Mond','Das Rätsel im Turm','Natur entdecken','Die kleine Drachenpost','Abenteuer am Meer','Weltraumforscher'])[1+(i-1)%10],
 (ARRAY['Cornelia Funke','Mara Winter','Lena Berg','H. G. Wells','Jules Verne','Mara Winter','Nina Sommer','Lena Berg','Nina Sommer','Jules Verne'])[1+(i-1)%10],
 (ARRAY['Fantasy','Krimi','Abenteuer','Sachbuch','Science-Fiction','Roman','Comic'])[1+(i-1)%7],
 CASE WHEN i=1 THEN 1890 ELSE 1950+(i*7%77) END FROM generate_series(1,500) i;
-- Non-overlapping loan periods; copies 452–500 have never been borrowed.
WITH loans AS (
 SELECT i, CASE WHEN i<=450 THEN i WHEN i<=900 THEN i-449 WHEN i<=1350 THEN i-899 ELSE i-1349 END AS book,
 CASE WHEN i<=450 THEN 0 WHEN i<=900 THEN 1 WHEN i<=1350 THEN 2 ELSE 3 END AS period
 FROM generate_series(1,1500) i
), dated AS (
 SELECT i, book, period, DATE '2026-08-10' + CASE WHEN period=3 THEN 107 ELSE period*35 END + (book%5) AS borrowed FROM loans
)
INSERT INTO ausleihen
SELECT i, CASE WHEN i=1 THEN 101 ELSE 101+(i*37%750) END, book, borrowed, borrowed+21,
 CASE WHEN i=1 OR period=3 OR (period=2 AND book>151 AND book%3=0) THEN NULL ELSE borrowed+14 END FROM dated;

INSERT INTO gerichte
SELECT i, (ARRAY['Pizza Margherita','Spaghetti Bolognese','Gemüse-Curry','Pommes','Apfelschorle','Milchreis','Salat',
 'Kartoffelsuppe','Gemüselasagne','Reispfanne','Falafel','Tomatensuppe','Käsespätzle','Ofenkartoffel','Gemüsewrap',
 'Nudelsalat','Obstsalat','Joghurt','Wasser','Kakao','Apfel','Banane','Brezel','Käsebrötchen','Muffin',
 'Linseneintopf','Chili sin Carne','Gemüseburger','Fisch mit Reis','Hähnchen mit Kartoffeln','Pfannkuchen','Ratatouille',
 'Couscoussalat','Gemüsepizza','Kartoffelgratin','Pudding','Saft','Tee','Quark','Saisonmenü'])[i],
 (ARRAY['Hauptgericht','Hauptgericht','Vegan','Snack','Getränk','Dessert','Vegetarisch',
 'Vegetarisch','Vegetarisch','Vegan','Vegan','Vegan','Vegetarisch','Vegetarisch','Vegan',
 'Vegetarisch','Vegan','Dessert','Getränk','Getränk','Snack','Snack','Snack','Snack','Dessert',
 'Vegan','Vegan','Vegan','Hauptgericht','Hauptgericht','Vegetarisch','Vegan','Vegan','Vegetarisch',
 'Vegetarisch','Dessert','Getränk','Getränk','Dessert','Hauptgericht'])[i],
 CASE WHEN i=19 THEN 0.80 WHEN i=40 THEN 6.50 ELSE 1.20+(i%24)*0.20 END::numeric(5,2)
FROM generate_series(1,40) i;
INSERT INTO bestellungen
SELECT i, 101+(i*37%750), CASE WHEN i%4=0 THEN 1 ELSE 2+(i*13%38) END,
 DATE '2026-08-10' + ((i*7%85)/5)*7 + (i*7%5), 1+CASE WHEN i%10=0 THEN 2 WHEN i%3=0 THEN 1 ELSE 0 END
FROM generate_series(1,5000) i;
INSERT INTO arbeitsgemeinschaften
SELECT i, (ARRAY['Roboter-AG','Raketenbau-AG','Schach-AG','Fußball-AG','Theater-AG','Chor','Schülerzeitung','Technik-AG','Kunst-AG','Schulgarten-AG','Basketball-AG','Foto-AG','Computer-AG','Musik-AG','Umwelt-AG'])[i],
 i, (ARRAY['Montag','Dienstag','Dienstag','Mittwoch','Donnerstag','Freitag'])[1+(i-1)%6] FROM generate_series(1,15) i;
-- Different group sizes, including a unique largest group and a small group.
INSERT INTO teilnahmen
SELECT CASE WHEN ag=1 AND member<=8 THEN 900+member ELSE 101+((member*17+ag*29)%750) END, ag
FROM generate_series(1,15) ag CROSS JOIN LATERAL generate_series(1,
 CASE WHEN ag=1 THEN 35 WHEN ag=15 THEN 5 WHEN ag<=3 THEN 20 ELSE 17 END) member;
`;
