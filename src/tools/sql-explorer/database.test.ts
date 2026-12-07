import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { initialize, reset, schema, storageName } from './database';
import { scenarios, type Scenario } from './scenarios';

const school = scenarios[0];
let db: PGlite;
beforeAll(async () => { db = await PGlite.create(); await initialize(db, school); }, 60000);
afterAll(async () => { await db.close(); });

describe('SQL Explorer database', () => {
  it('initializes deterministic relational data only once', async () => {
    await initialize(db, school);
    expect((await db.query('SELECT COUNT(*) AS n FROM schueler')).rows[0]).toEqual({ n: 850 });
    expect((await db.query('SELECT COUNT(*) AS n FROM ausleihen a LEFT JOIN schueler s ON a.schueler_id=s.id WHERE s.id IS NULL')).rows[0]).toEqual({ n: 0 });
    const other = await PGlite.create();
    try { await initialize(other, school); expect((await other.query('SELECT * FROM schueler ORDER BY id')).rows).toEqual((await db.query('SELECT * FROM schueler ORDER BY id')).rows); } finally { await other.close(); }
  }, 60000);
  it('retrieves successive preview pages without truncating the table', async () => {
    const first = await db.query('SELECT * FROM schueler LIMIT 100 OFFSET $1', [0], { rowMode: 'array' });
    const last = await db.query('SELECT * FROM schueler LIMIT 100 OFFSET $1', [800], { rowMode: 'array' });
    expect(first.rows).toHaveLength(100);
    expect(last.rows).toHaveLength(50);
    expect(first.rows).not.toContainEqual(last.rows[0]);
  });
  it('supports curriculum queries and SQL modifications', async () => {
    const queries = [
      "SELECT * FROM schueler WHERE klasse = '10a'",
      "SELECT vorname, nachname FROM schueler WHERE klasse LIKE '10%' ORDER BY nachname ASC",
      'SELECT klasse, COUNT(*) AS anzahl FROM schueler GROUP BY klasse HAVING COUNT(*) > 20 ORDER BY anzahl DESC',
      'SELECT s.vorname, s.nachname, k.raum FROM schueler s, klassen k WHERE s.klasse = k.bezeichnung',
      'SELECT DISTINCT s.vorname, s.nachname FROM schueler s, ausleihen a WHERE s.id = a.schueler_id AND a.rueckgabedatum IS NULL',
      "SELECT id + 2 AS wert FROM schueler WHERE id BETWEEN 1 AND 10 AND id IN (1, 2) AND NOT vorname LIKE '_x%' ORDER BY wert DESC LIMIT 1",
      'SELECT SUM(preis), AVG(preis), MIN(preis), MAX(preis) FROM gerichte',
      'SELECT s.id FROM schueler s JOIN klassen k ON s.klasse=k.bezeichnung LIMIT 1',
    ];
    for (const query of queries) expect((await db.query(query)).fields.length).toBeGreaterThan(0);
    await db.exec("UPDATE schueler SET klasse='10b' WHERE id=101; CREATE TABLE test (id integer PRIMARY KEY); ALTER TABLE test ADD COLUMN name text; INSERT INTO test VALUES (1, 'a'); UPDATE test SET name='b'; DELETE FROM test; DROP TABLE test;");
    await expect(db.query('SELECT missing FROM schueler')).rejects.toThrow();
    await expect(db.query('INSERT INTO schueler (id, vorname, nachname) VALUES (1, $1, $2)', ['A', 'B'])).rejects.toThrow();
  });
  it('discovers arbitrary schemas and restores deleted and added tables', async () => {
    await db.exec('DROP TABLE teilnahmen; CREATE TABLE selbst (wert integer); DELETE FROM ausleihen WHERE id=101');
    expect((await schema(db)).some(column => column.table_name === 'selbst')).toBe(true);
    await reset(db, school);
    const names = (await schema(db)).map(column => column.table_name);
    expect(names).toContain('teilnahmen'); expect(names).not.toContain('selbst');
    expect((await db.query('SELECT COUNT(*) AS n FROM schueler')).rows[0]).toEqual({ n: 850 });
  }, 60000);
  it('supports an unrelated scenario and isolates deployment names', async () => {
    const fixture: Scenario = { id: 'fixture', name: 'Fixture', description: '', version: 1, example: '', initialization: 'CREATE TABLE planets (name text PRIMARY KEY); INSERT INTO planets VALUES (\'Mars\');' };
    const other = await PGlite.create();
    try { await initialize(other, fixture); expect((await schema(other))[0].table_name).toBe('planets'); await reset(db, school); expect((await other.query('SELECT * FROM planets')).rows).toEqual([{ name: 'Mars' }]); } finally { await other.close(); }
    expect(storageName('/one/', school)).not.toBe(storageName('/two/', school));
    expect(storageName('/one/', school)).not.toBe(storageName('/one/', fixture));
  }, 60000);
});
