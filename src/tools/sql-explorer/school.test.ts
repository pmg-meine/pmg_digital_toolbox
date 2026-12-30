import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { initialize, reset } from './database';
import { scenarios } from './scenarios';

let db: PGlite;
const school = scenarios[0];
beforeAll(async () => { db = await PGlite.create(); await initialize(db, school); }, 60000);
afterAll(async () => { await db.close(); });

async function count(sql: string) {
  return (await db.query<{ n: number }>(sql)).rows[0].n;
}

describe('fictional school scenario', () => {
  it('has the required records, sizes and class distribution', async () => {
    expect(await count('SELECT count(*)::int n FROM schueler')).toBe(850);
    expect(await count('SELECT count(*)::int n FROM klassen')).toBe(36);
    expect(await count("SELECT count(*)::int n FROM schueler WHERE (id, vorname, nachname, geburtsdatum, klasse, wohnort) IN ((101,'Emma','Müller','2011-03-15'::date,'10a','Meine'),(102,'Leon','Schmidt','2012-07-22'::date,'9b','Rötgesbüttel'),(103,'Mia','Weber','2011-05-09'::date,'10a','Meine'),(104,'Paul','Fischer','2014-11-18'::date,'7c','Vordorf'),(105,'Lina','Wagner','2013-02-24'::date,'8a','Adenbüttel'))")).toBe(5);
    expect(await count("SELECT count(*)::int n FROM klassen WHERE (bezeichnung,raum,klassenleitung_id) IN (('10a','R301',12),('10b','R302',18),('10c','R303',25))")).toBe(3);
    const sizes = (await db.query<{ n: number }>('SELECT count(*)::int n FROM schueler GROUP BY klasse ORDER BY n')).rows.map(row => row.n);
    expect(sizes[0]).toBe(18); expect(sizes[1]).toBeGreaterThan(18);
    expect(sizes[35]).toBe(29); expect(sizes[34]).toBeLessThan(29);
    expect(await count('SELECT count(*)::int n FROM schueler WHERE id BETWEEN 101 AND 950')).toBe(850);
  });
  it('gives each of the 70 teachers a distinct surname', async () => {
    expect(await count('SELECT count(*)::int n FROM lehrkraefte')).toBe(70);
    expect(await count('SELECT count(DISTINCT nachname)::int n FROM lehrkraefte')).toBe(70);
  });
  it('distinguishes pupils, class leads and club rosters in the seed', async () => {
    expect(await count(`
      SELECT count(DISTINCT (vorname, nachname))::int n FROM (
        SELECT vorname, nachname FROM schueler
        UNION ALL
        SELECT vorname, nachname FROM lehrkraefte
      ) people
    `)).toBe(850 + 70);
    expect(await count('SELECT count(DISTINCT klassenleitung_id)::int n FROM klassen')).toBe(36);
    expect(await count('SELECT count(DISTINCT bezeichnung)::int n FROM arbeitsgemeinschaften')).toBe(15);
    expect(await count(`
      SELECT count(DISTINCT members)::int n FROM (
        SELECT array_agg(schueler_id ORDER BY schueler_id) AS members
        FROM teilnahmen GROUP BY ag_id
      ) rosters
    `)).toBe(15);
  });
  it('provides varied valid records and non-overlapping loans', async () => {
    expect(await count("SELECT count(*)::int n FROM buecher WHERE titel='Tintenherz' AND autor='Cornelia Funke'")).toBeGreaterThan(0);
    expect(await count('SELECT count(DISTINCT genre)::int n FROM buecher')).toBe(7);
    expect(await count('SELECT count(*)::int n FROM ausleihen WHERE ausleihdatum > DATE \'2026-12-07\' OR faelligkeitsdatum < ausleihdatum OR rueckgabedatum < ausleihdatum OR rueckgabedatum > DATE \'2026-12-07\'')).toBe(0);
    expect(await count("SELECT count(*)::int n FROM ausleihen a JOIN ausleihen b ON a.buch_id=b.buch_id AND a.id<b.id AND a.ausleihdatum <= coalesce(b.rueckgabedatum, DATE '9999-12-31') AND b.ausleihdatum <= coalesce(a.rueckgabedatum, DATE '9999-12-31')")).toBe(0);
    expect(await count("SELECT count(*)::int n FROM ausleihen a JOIN schueler s ON s.id=a.schueler_id WHERE s.klasse='10a' AND a.rueckgabedatum IS NULL AND a.faelligkeitsdatum < '2026-12-07'")).toBeGreaterThan(1);
    expect(await count("SELECT count(*)::int n FROM bestellungen WHERE datum='2026-12-04' AND anzahl>1")).toBeGreaterThan(0);
    expect(await count('SELECT count(*)::int n FROM bestellungen WHERE extract(isodow FROM datum)>5 OR datum > DATE \'2026-12-07\'')).toBe(0);
    expect(await count("SELECT count(*)::int n FROM arbeitsgemeinschaften")).toBe(15);
    expect(await count("SELECT count(*)::int n FROM teilnahmen t JOIN schueler s ON s.id=t.schueler_id WHERE t.ag_id=1 AND s.klasse LIKE '10%'")).toBeGreaterThan(2);
  });
  it('enforces relationships and gives unique answers for ranking exercises', async () => {
    await expect(db.exec("INSERT INTO bestellungen VALUES (9999,9999,1,'2026-12-04',1)")).rejects.toThrow();
    await expect(db.exec('DELETE FROM schueler WHERE id=101')).rejects.toThrow();
    expect(await count('SELECT count(*)::int n FROM gerichte WHERE preis=(SELECT min(preis) FROM gerichte)')).toBe(1);
    expect(await count('SELECT count(*)::int n FROM gerichte WHERE preis=(SELECT max(preis) FROM gerichte)')).toBe(1);
    expect(await count('SELECT count(*)::int n FROM buecher WHERE erscheinungsjahr=(SELECT min(erscheinungsjahr) FROM buecher)')).toBe(1);
    for (const ranking of [
      'SELECT ag_id, count(*) AS total FROM teilnahmen GROUP BY ag_id',
      'SELECT gericht_id, sum(anzahl) AS total FROM bestellungen GROUP BY gericht_id',
      'SELECT b.gericht_id, sum(b.anzahl*g.preis) AS total FROM bestellungen b JOIN gerichte g ON g.id=b.gericht_id GROUP BY b.gericht_id',
    ]) {
      const rows = (await db.query<{ total: string | number }>(`SELECT total FROM (${ranking}) ranking ORDER BY total DESC LIMIT 2`)).rows;
      expect(Number(rows[0].total)).toBeGreaterThan(Number(rows[1].total));
    }
  });
  it('supports the reserved changes and restores the complete seed', async () => {
    const tables = ['schueler', 'klassen', 'lehrkraefte', 'buecher', 'ausleihen', 'gerichte', 'bestellungen', 'arbeitsgemeinschaften', 'teilnahmen'];
    const snapshot = async () => Promise.all(tables.map(table => db.query(`SELECT * FROM ${table} ORDER BY 1, 2`)));
    const before = await snapshot();
    await db.exec("UPDATE schueler SET klasse='10b' WHERE id=101; INSERT INTO schueler VALUES (9999,'Alex','Sommer','2011-06-15','10a','Meine'); UPDATE ausleihen SET rueckgabedatum='2026-12-07' WHERE id=1; DELETE FROM schueler WHERE id=9999;");
    await initialize(db, school);
    expect(await count("SELECT count(*)::int n FROM schueler WHERE id=101 AND klasse='10b'")).toBe(1);
    await reset(db, school);
    expect(await snapshot()).toEqual(before);
    expect(await count('SELECT count(*)::int n FROM ausleihen WHERE id=1 AND rueckgabedatum IS NULL')).toBe(1);
  }, 60000);
});
