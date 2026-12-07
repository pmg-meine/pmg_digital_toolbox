import type { PGliteInterface } from '@electric-sql/pglite';
import type { Scenario } from './scenarios';

export function storageName(base: string, scenario: Scenario) {
  return `sql-explorer-v1:${encodeURIComponent(base)}:${scenario.id}`;
}

export async function initialize(db: PGliteInterface, scenario: Scenario) {
  await db.transaction(async tx => {
    await tx.exec('CREATE SCHEMA IF NOT EXISTS toolbox_meta; CREATE TABLE IF NOT EXISTS toolbox_meta.scenario (version integer NOT NULL)');
    const existing = await tx.query<{ version: number }>('SELECT version FROM toolbox_meta.scenario');
    if (existing.rows.length) return;
    await tx.exec(scenario.initialization);
    await tx.query('INSERT INTO toolbox_meta.scenario VALUES ($1)', [scenario.version]);
  });
}

export async function reset(db: PGliteInterface, scenario: Scenario) {
  await db.transaction(async tx => {
    const schemas = await tx.query<{ schema_name: string }>(`SELECT schema_name FROM information_schema.schemata WHERE schema_name NOT LIKE 'pg_%' AND schema_name <> 'information_schema'`);
    for (const { schema_name } of schemas.rows) {
      await tx.exec(`DROP SCHEMA "${schema_name.replaceAll('"', '""')}" CASCADE`);
    }
    await tx.exec('CREATE SCHEMA public; CREATE SCHEMA toolbox_meta; CREATE TABLE toolbox_meta.scenario (version integer NOT NULL)');
    await tx.exec(scenario.initialization);
    await tx.query('INSERT INTO toolbox_meta.scenario VALUES ($1)', [scenario.version]);
  });
}

export type Column = { table_schema: string; table_name: string; column_name: string; data_type: string; is_nullable: string; primary_key: boolean; foreign_key: string | null };
export async function schema(db: PGliteInterface) {
  const result = await db.query<Column>(`SELECT c.table_schema, c.table_name, c.column_name, c.data_type, c.is_nullable,
    EXISTS (SELECT 1 FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage k ON tc.constraint_name=k.constraint_name AND tc.constraint_schema=k.constraint_schema WHERE tc.constraint_type='PRIMARY KEY' AND k.table_schema=c.table_schema AND k.table_name=c.table_name AND k.column_name=c.column_name) AS primary_key,
    (SELECT ccu.table_schema || '.' || ccu.table_name || '.' || ccu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage k ON tc.constraint_name=k.constraint_name AND tc.constraint_schema=k.constraint_schema JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name=ccu.constraint_name AND tc.constraint_schema=ccu.constraint_schema WHERE tc.constraint_type='FOREIGN KEY' AND k.table_schema=c.table_schema AND k.table_name=c.table_name AND k.column_name=c.column_name LIMIT 1) AS foreign_key
    FROM information_schema.columns c JOIN information_schema.tables t ON c.table_schema=t.table_schema AND c.table_name=t.table_name
    WHERE t.table_type='BASE TABLE' AND c.table_schema NOT IN ('information_schema','toolbox_meta') AND c.table_schema NOT LIKE 'pg_%' ORDER BY c.table_schema,c.table_name,c.ordinal_position`);
  return result.rows;
}
export function quoteIdentifier(value: string) { return `"${value.replaceAll('"', '""')}"`; }
