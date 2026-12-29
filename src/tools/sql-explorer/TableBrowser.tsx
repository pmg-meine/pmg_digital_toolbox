import { useState } from 'react';
import type { Column } from './database';

function ColumnList({ columns }: { columns: Column[] }) {
  return (
    <ul className="sql-columns">
      {columns.map(column => (
        <li key={column.column_name}>
          <div>
            <strong>{column.column_name}</strong>
            <span>{column.data_type === 'character varying' ? 'varchar' : column.data_type}</span>
          </div>
          {column.primary_key && <span>Primärschlüssel</span>}
          {column.foreign_key && <span>Fremdschlüssel → {column.foreign_key}</span>}
          {column.is_nullable === 'YES' && <span>NULL möglich</span>}
        </li>
      ))}
    </ul>
  );
}

type TableBrowserProps = {
  columns: Column[];
  busy: boolean;
  onPreview: (name: string, schema: string) => void;
};

export function TableBrowser({ columns, busy, onPreview }: TableBrowserProps) {
  const [expanded, setExpanded] = useState(false);
  const tables = new Map<string, Column[]>();
  for (const column of columns) {
    const id = `${column.table_schema}.${column.table_name}`;
    const group = tables.get(id);
    if (group) group.push(column);
    else tables.set(id, [column]);
  }

  return (
    <aside className="sql-schema" aria-label="Datenbankschema">
      <h2>Tabellen <span>({tables.size})</span></h2>
      <button type="button" className="sql-schema-toggle" aria-expanded={expanded}
        aria-controls="sql-tables" onClick={() => setExpanded(!expanded)}>
        Tabellen ({tables.size})
      </button>
      <div id="sql-tables">
        {Array.from(tables, ([id, fields]) => {
          const { table_name, table_schema } = fields[0];
          return (
            <details key={id}>
              <summary title={id}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                  <rect x="1.5" y="2" width="13" height="12" rx="1.5" />
                  <path d="M2 6h12M6 6v8" />
                </svg>
                {table_schema === 'public' ? table_name : id}
              </summary>
              <ColumnList columns={fields} />
              <button type="button" className="sql-action" disabled={busy}
                onClick={() => onPreview(table_name, table_schema)}>
                Datensätze ansehen
              </button>
            </details>
          );
        })}
      </div>
    </aside>
  );
}
