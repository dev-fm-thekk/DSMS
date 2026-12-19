/**
 * ONE-OFF BOOTSTRAP TOOL (kept for provenance).
 *
 * Turns the macro-DDL in PLAN.md §6.4 (+ the platform tables of §6.9) into real, reviewable SQL:
 *   0001_enums.sql         CREATE TYPE ... from shared ENUMS
 *   0002_tables.sql        CREATE TABLE ... (no foreign keys) + indexes
 *   0003_foreign_keys.sql  all FKs; between tenant tables they are COMPOSITE (tenant_id, x_id)
 *   0005_rls_triggers.sql  RLS policy per tenant table + generic triggers
 *
 * Once those files are committed they are the source of truth: change the schema with NEW migrations by hand.
 * Do not re-run this tool over an applied migration set.
 *
 *   pnpm -F @dsms/backend exec tsx src/db/tools/gen-schema-sql.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { ENUMS } from '@dsms/shared';

const here = dirname(fileURLToPath(import.meta.url));
const PLAN = readFileSync(resolve(here, '../../../../PLAN.md'), 'utf8');
const OUT = resolve(here, '../migrations');

const GLOBAL_TABLES = new Set([
  'users',
  'auth_sessions',
  'otp_challenges',
  'tenants',
  'plans',
  'platform_admins',
]);
const LIBRARY_TABLES = new Set(['skills', 'questions', 'question_options']);
const PLATFORM_TABLES_FROM_69 = new Set(['plans', 'tenants', 'platform_admins']);
const HEADER =
  '-- GENERATED once by src/db/tools/gen-schema-sql.ts from PLAN.md. Edit by hand from now on.\n\n';

// ── text helpers ─────────────────────────────────────────────────────────────
function stripComments(sql: string): string {
  return sql
    .replace(/\/\*(?!\s*(?:AUDIT|TENANT)\s*\*\/)[\s\S]*?\*\//g, '')
    .replace(/--[^\n]*/g, '');
}

/** Split on a delimiter at paren depth 0, outside single quotes. */
function splitTop(sql: string, delimiter: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inQuote = false;
  let cur = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (ch === "'") inQuote = !inQuote;
    if (!inQuote) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === delimiter && depth === 0) {
        parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.filter(Boolean);
}

function sqlFences(region: string): string {
  return [...region.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]!).join('\n');
}

// ── collect statements from the plan ─────────────────────────────────────────
const i641 = PLAN.indexOf('#### 6.4.1 Identity');
const i65 = PLAN.indexOf('### 6.5 Views');
const i69 = PLAN.indexOf('### 6.9 Multi-tenancy objects');
const i7 = PLAN.indexOf('## 7. Core business rules');
if ([i641, i65, i69, i7].some((i) => i < 0)) throw new Error('PLAN.md section markers not found');

const statements = [
  ...splitTop(stripComments(sqlFences(PLAN.slice(i641, i65))), ';'),
  ...splitTop(stripComments(sqlFences(PLAN.slice(i69, i7))), ';').filter((s) => {
    const m = s.match(/^CREATE TABLE (\w+)/);
    return m && PLATFORM_TABLES_FROM_69.has(m[1]!);
  }),
].map((s) => s.replace(/\s+\n/g, '\n').trim());

// ── model ────────────────────────────────────────────────────────────────────
interface Fk {
  table: string;
  cols: string[];
  refTable: string;
  refCols: string[];
  onDelete?: string;
  composite?: boolean;
}
interface Table {
  name: string;
  cols: { name: string; def: string }[];
  constraints: string[]; // raw table-level constraints (CHECK, EXCLUDE, PRIMARY KEY)
  uniques: string[][]; // column lists
  fks: Fk[];
  hasTenantMacro: boolean;
}

const tables: Table[] = [];
const indexes: { name: string; unique: boolean; table: string; rest: string; cols: string }[] = [];

const AUDIT_COLS = [
  { name: 'created_at', def: 'created_at timestamptz NOT NULL DEFAULT now()' },
  { name: 'updated_at', def: 'updated_at timestamptz NOT NULL DEFAULT now()' },
  { name: 'created_by', def: 'created_by uuid' },
  { name: 'updated_by', def: 'updated_by uuid' },
];

for (const stmt of statements) {
  const t = stmt.match(/^CREATE TABLE (\w+) \(([\s\S]*)\)$/);
  if (t) {
    const name = t[1]!;
    const table: Table = {
      name,
      cols: [],
      constraints: [],
      uniques: [],
      fks: [],
      hasTenantMacro: false,
    };
    for (const item of splitTop(t[2]!, ',')) {
      if (item === '/* AUDIT */') {
        for (const c of AUDIT_COLS) table.cols.push(c);
        table.fks.push({ table: name, cols: ['created_by'], refTable: 'users', refCols: ['id'] });
        table.fks.push({ table: name, cols: ['updated_by'], refTable: 'users', refCols: ['id'] });
      } else if (item === '/* TENANT */') {
        table.hasTenantMacro = true;
        table.cols.push({ name: 'tenant_id', def: 'tenant_id uuid NOT NULL' });
        table.fks.push({ table: name, cols: ['tenant_id'], refTable: 'tenants', refCols: ['id'] });
      } else if (item === 'id') {
        table.cols.push({ name: 'id', def: 'id uuid PRIMARY KEY DEFAULT gen_random_uuid()' });
      } else if (/^(CHECK|PRIMARY KEY|UNIQUE|EXCLUDE|FOREIGN KEY|CONSTRAINT)\b/i.test(item)) {
        const fk = item.match(
          /^FOREIGN KEY \(([^)]+)\) REFERENCES (\w+) ?\(([^)]+)\)(?: ON DELETE (CASCADE|RESTRICT|SET NULL))?$/i,
        );
        const uq = item.match(/^UNIQUE ?\(([^)]+)\)$/i);
        if (fk) {
          table.fks.push({
            table: name,
            cols: fk[1]!.split(',').map((c) => c.trim()),
            refTable: fk[2]!,
            refCols: fk[3]!.split(',').map((c) => c.trim()),
            onDelete: fk[4],
            composite: true, // already explicit
          });
        } else if (uq) {
          table.uniques.push(uq[1]!.split(',').map((c) => c.trim()));
        } else {
          table.constraints.push(item);
        }
      } else {
        // a normal column
        let def = item;
        const colName = def.split(/\s+/)[0]!;
        const ref = def.match(
          /\s+REFERENCES\s+(\w+)\s*\((\w+)\)(?:\s+ON DELETE (CASCADE|RESTRICT|SET NULL))?/i,
        );
        if (ref) {
          table.fks.push({
            table: name,
            cols: [colName],
            refTable: ref[1]!,
            refCols: [ref[2]!],
            onDelete: ref[3],
          });
          def = def.replace(ref[0], '');
        }
        if (/\bUNIQUE\b/.test(def) && !/\bCHECK\b/.test(def)) {
          table.uniques.push([colName]);
          def = def.replace(/\s+UNIQUE\b/, '');
        }
        table.cols.push({ name: colName, def: def.trim() });
      }
    }
    tables.push(table);
    continue;
  }
  const ix = stmt.match(
    /^CREATE (UNIQUE )?INDEX (\w+)\s+ON\s+(\w+)\s*(?:USING (\w+))?\s*\(([^)]*(?:\([^)]*\)[^)]*)*)\)([\s\S]*)$/,
  );
  if (ix) {
    indexes.push({
      name: ix[2]!,
      unique: !!ix[1],
      table: ix[3]!,
      cols: ix[5]!.trim(),
      rest: (ix[4] ? `USING ${ix[4]} ` : '') + '|' + (ix[6] ?? '').trim(),
    });
    continue;
  }
  throw new Error('Unrecognised statement:\n' + stmt.slice(0, 200));
}

const byName = new Map(tables.map((t) => [t.name, t]));
const colOf = (t: Table, n: string) => t.cols.find((c) => c.name === n);

// A "tenant table" has a NOT NULL tenant_id (macro, PK, or explicit).
function isTenantTable(t: Table): boolean {
  if (t.hasTenantMacro) return true;
  const c = colOf(t, 'tenant_id');
  return !!c && /NOT NULL|PRIMARY KEY/i.test(c.def);
}
const tenantTables = new Set(tables.filter(isTenantTable).map((t) => t.name));
const composite = new Set(
  tables.filter((t) => isTenantTable(t) && colOf(t, 'id')).map((t) => t.name),
);

// ── 0001 enums ───────────────────────────────────────────────────────────────
{
  let sql =
    HEADER +
    '-- Enum types. Add values with ALTER TYPE ... ADD VALUE in a NEW migration; never edit this file.\n\n';
  for (const [name, values] of Object.entries(ENUMS)) {
    sql += `CREATE TYPE ${name} AS ENUM (${values.map((v) => `'${v}'`).join(', ')});\n`;
  }
  writeFileSync(resolve(OUT, '0001_enums.sql'), sql);
}

// ── 0002 tables ──────────────────────────────────────────────────────────────
{
  let sql = HEADER;
  for (const t of tables) {
    const tenant = isTenantTable(t);
    const lines: string[] = t.cols.map((c) => c.def);
    for (const u of t.uniques) {
      const cols = tenant && !u.includes('tenant_id') ? ['tenant_id', ...u] : u;
      lines.push(`CONSTRAINT ${t.name}_${u.join('_')}_key UNIQUE (${cols.join(', ')})`);
    }
    for (const c of t.constraints) {
      lines.push(c);
    }
    if (composite.has(t.name))
      lines.push(`CONSTRAINT ${t.name}_tenant_id_id_key UNIQUE (tenant_id, id)`);
    sql += `CREATE TABLE ${t.name} (\n  ${lines.join(',\n  ')}\n);\n\n`;
  }
  for (const ix of indexes) {
    const t = byName.get(ix.table);
    if (!t) throw new Error(`index ${ix.name} on unknown table ${ix.table}`);
    const [using, where] = ix.rest.split('|') as [string, string];
    const cols =
      ix.unique && isTenantTable(t) && !/\btenant_id\b/.test(ix.cols)
        ? `tenant_id, ${ix.cols}`
        : ix.cols;
    sql +=
      `CREATE ${ix.unique ? 'UNIQUE ' : ''}INDEX ${ix.name} ON ${ix.table} ${using}(${cols}) ${where};\n`.replace(
        / ;$/,
        ';',
      );
  }
  writeFileSync(resolve(OUT, '0002_tables.sql'), sql);
}

// ── 0003 foreign keys ────────────────────────────────────────────────────────
{
  let sql =
    HEADER +
    '-- Between tenant tables every FK is composite (tenant_id, x_id): a row can never point at another school.\n\n';
  const fkIndexes: string[] = [];
  for (const t of tables) {
    const tenant = isTenantTable(t);
    for (const fk of t.fks) {
      if (!byName.has(fk.refTable))
        throw new Error(`${t.name} references unknown table ${fk.refTable}`);
      const useComposite =
        !fk.composite &&
        tenant &&
        composite.has(fk.refTable) &&
        fk.refCols.length === 1 &&
        fk.refCols[0] === 'id';
      const cols = useComposite ? ['tenant_id', ...fk.cols] : fk.cols;
      const refCols = useComposite ? ['tenant_id', ...fk.refCols] : fk.refCols;
      if (useComposite && fk.onDelete === 'SET NULL') {
        throw new Error(
          `${t.name}.${fk.cols} uses ON DELETE SET NULL with a composite FK (would null tenant_id)`,
        );
      }
      const name = `${t.name}_${fk.cols.join('_')}_fkey`;
      sql += `ALTER TABLE ${t.name} ADD CONSTRAINT ${name} FOREIGN KEY (${cols.join(', ')}) REFERENCES ${fk.refTable} (${refCols.join(', ')})${fk.onDelete ? ' ON DELETE ' + fk.onDelete : ''};\n`;
      // every FK is indexed (PLAN.md §6.7). Skip when a PK/unique already leads with the column(s).
      const lead = fk.cols[0]!;
      const pk = t.cols.find((c) => c.name === lead && /PRIMARY KEY/i.test(c.def));
      const coveredByIndex = indexes.some(
        (i) => i.table === t.name && new RegExp(`^\\(?${lead}\\b`).test(i.cols),
      );
      const coveredByUnique = t.uniques.some((u) => u[0] === lead);
      const coveredByPk = t.constraints.some((c) =>
        new RegExp(`^PRIMARY KEY \\(${lead}\\b`).test(c),
      );
      if (
        !pk &&
        !coveredByIndex &&
        !coveredByUnique &&
        !coveredByPk &&
        !['created_by', 'updated_by', 'tenant_id'].includes(lead)
      ) {
        fkIndexes.push(
          `CREATE INDEX ${t.name}_${fk.cols.join('_')}_fk_idx ON ${t.name} (${fk.cols.join(', ')});`,
        );
      }
    }
  }
  sql +=
    '\n-- Index every foreign key column (lookups, cascades, joins).\n' +
    [...new Set(fkIndexes)].join('\n') +
    '\n';
  writeFileSync(resolve(OUT, '0003_foreign_keys.sql'), sql);
}

// ── 0005 RLS + generic triggers ──────────────────────────────────────────────
{
  let sql =
    HEADER +
    '-- Row-Level Security on every tenant table + generic triggers. See PLAN.md §3A.2, §6.9.\n\n';
  for (const t of tables) {
    const hasTenantCol = !!colOf(t, 'tenant_id');
    if (hasTenantCol && !GLOBAL_TABLES.has(t.name)) {
      sql += `ALTER TABLE ${t.name} ENABLE ROW LEVEL SECURITY;\n`;
      if (LIBRARY_TABLES.has(t.name)) {
        sql += `CREATE POLICY library_read ON ${t.name} FOR SELECT USING (tenant_id IS NULL OR tenant_id = app.current_tenant_id());\n`;
        sql += `CREATE POLICY library_write ON ${t.name} FOR ALL USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());\n`;
      } else {
        sql += `CREATE POLICY tenant_isolation ON ${t.name} USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());\n`;
      }
      sql += `CREATE TRIGGER ${t.name}_tenant_id_immutable BEFORE UPDATE OF tenant_id ON ${t.name} FOR EACH ROW EXECUTE FUNCTION app.tenant_id_immutable();\n`;
    }
    if (colOf(t, 'updated_at')) {
      sql += `CREATE TRIGGER ${t.name}_set_updated_at BEFORE UPDATE ON ${t.name} FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();\n`;
    }
    if (colOf(t, 'version')) {
      sql += `CREATE TRIGGER ${t.name}_bump_version BEFORE UPDATE ON ${t.name} FOR EACH ROW EXECUTE FUNCTION app.bump_version();\n`;
    }
    sql += '\n';
  }
  writeFileSync(resolve(OUT, '0005_rls_triggers.sql'), sql);
}

console.log(
  `generated: ${tables.length} tables (${tenantTables.size} tenant, ${composite.size} composite targets), ${indexes.length} indexes, ${Object.keys(ENUMS).length} enums`,
);
