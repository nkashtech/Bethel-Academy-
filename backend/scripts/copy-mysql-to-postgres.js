// Copies every table of the old MySQL database into the new Postgres one (Supabase), once.
//
//   MYSQL_URL=mysql://user:pass@host:port/db  DIRECT_URL=postgresql://...:5432/postgres  node scripts/copy-mysql-to-postgres.js
//   ... node scripts/copy-mysql-to-postgres.js --apply
//
// Without --apply it only reads both sides and prints what it would copy. The Postgres database must already have the
// tables (npx prisma migrate deploy) and be empty: the script refuses to copy into a table that has rows.
// Tables and columns that the Prisma schema no longer has (left from the earlier registration form) are listed and skipped.
const mysql = require('mysql2/promise');
const { Client } = require('pg');
const { Prisma } = require('@prisma/client');

const APPLY = process.argv.includes('--apply');
const BATCH = 200;

function mysqlConfig(url) {
  const u = new URL(url);
  const local = ['localhost', '127.0.0.1'].includes(u.hostname);
  return {
    host: u.hostname, port: Number(u.port || 3306), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
    // Prisma keeps MySQL times in UTC, as text they copy across unchanged; JSON stays as its text.
    dateStrings: true, jsonStrings: true, supportBigNumbers: true, bigNumberStrings: true,
    ...(local ? {} : { ssl: { rejectUnauthorized: false } }),
  };
}

// Models in an order where every table comes after the tables it points to. Links from a table to itself are
// filled in afterwards (see selfLinks).
function ordered(models) {
  const deps = new Map(models.map((m) => [m.name, new Set(m.fields.filter((f) => f.kind === 'object' && f.relationFromFields?.length && f.type !== m.name).map((f) => f.type))]));
  const out = [];
  const done = new Set();
  while (out.length < models.length) {
    const next = models.find((m) => !done.has(m.name) && [...deps.get(m.name)].every((d) => done.has(d)));
    if (!next) throw new Error(`Tables point at each other in a loop: ${models.filter((m) => !done.has(m.name)).map((m) => m.name).join(', ')}`);
    out.push(next);
    done.add(next.name);
  }
  return out;
}
const selfLinks = (m) => m.fields.filter((f) => f.kind === 'object' && f.type === m.name && f.relationFromFields?.length).flatMap((f) => f.relationFromFields);

function value(field, v) {
  if (v === null || v === undefined) return null;
  if (field.type === 'Boolean') return Boolean(Number(v));
  if (field.type === 'Json') return typeof v === 'string' ? v : JSON.stringify(v);
  if (field.type === 'Int') return Number(v);
  return v;
}

async function main() {
  if (!process.env.MYSQL_URL || !process.env.DIRECT_URL) throw new Error('Set MYSQL_URL (the old database) and DIRECT_URL (Postgres, port 5432).');
  const models = ordered(Prisma.dmmf.datamodel.models);
  const my = await mysql.createConnection(mysqlConfig(process.env.MYSQL_URL));
  // Prisma's ?schema= names the school's own schema in a shared database: every table is read and written there only.
  const target = new URL(process.env.DIRECT_URL);
  const schema = target.searchParams.get('schema') || 'public';
  target.search = '';
  const shared = !/localhost|127\.0\.0\.1/.test(target.hostname);
  if (shared && schema === 'public') throw new Error('DIRECT_URL must name the school\'s own schema (?schema=bethel_academy): public belongs to another app.');
  const pg = new Client({ connectionString: target.toString(), ssl: shared ? { rejectUnauthorized: false } : false });
  await pg.connect();
  const ident = /^[a-z_][a-z0-9_]*$/;
  if (!ident.test(schema)) throw new Error(`Unexpected schema name: ${schema}`);
  await pg.query(`SET search_path TO "${schema}"`);
  const tablesThere = Number((await pg.query('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = $1', [schema])).rows[0].n);
  if (!tablesThere) throw new Error(`Schema "${schema}" has no tables: run npx prisma migrate deploy first.`);
  console.log(`Copying into schema "${schema}" (${tablesThere} tables).`);

  const [tables] = await my.query('SHOW TABLES');
  const mysqlTables = tables.map((t) => Object.values(t)[0]);
  const known = new Set(models.map((m) => m.dbName || m.name));
  const skipped = mysqlTables.filter((t) => !known.has(t) && t !== '_prisma_migrations');
  if (skipped.length) console.log(`Not in the schema, not copied: ${skipped.join(', ')}`);

  const report = [];
  for (const m of models) {
    const table = m.dbName || m.name;
    const fields = m.fields.filter((f) => f.kind !== 'object');
    const cols = fields.map((f) => f.dbName || f.name);
    if (!mysqlTables.includes(table)) { report.push([table, 0, 'not in MySQL']); continue; }
    const [mysqlCols] = await my.query(`SHOW COLUMNS FROM \`${table}\``);
    const extra = mysqlCols.map((c) => c.Field).filter((c) => !cols.includes(c));
    if (extra.length) console.log(`${table}: columns not in the schema, not copied: ${extra.join(', ')}`);
    const present = fields.filter((f) => mysqlCols.some((c) => c.Field === (f.dbName || f.name)));
    const [rows] = await my.query(`SELECT ${present.map((f) => `\`${f.dbName || f.name}\``).join(', ')} FROM \`${table}\``);
    const existing = Number((await pg.query(`SELECT COUNT(*) AS n FROM "${schema}"."${table}"`)).rows[0].n);
    if (existing) throw new Error(`"${table}" in Postgres already has ${existing} rows. Copy into an empty database.`);
    if (!APPLY) { report.push([table, rows.length, 'to copy']); continue; }

    const later = selfLinks(m);
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH);
      const params = [];
      const tuples = chunk.map((r) => `(${present.map((f) => { params.push(later.includes(f.name) ? null : value(f, r[f.dbName || f.name])); return `$${params.length}`; }).join(', ')})`);
      await pg.query(`INSERT INTO "${schema}"."${table}" (${present.map((f) => `"${f.dbName || f.name}"`).join(', ')}) VALUES ${tuples.join(', ')}`, params);
    }
    // Links from a row to another row of the same table, now that every row exists.
    const idField = fields.find((f) => f.isId);
    for (const name of later) {
      for (const r of rows.filter((x) => x[name] !== null)) {
        await pg.query(`UPDATE "${schema}"."${table}" SET "${name}" = $1 WHERE "${idField.dbName || idField.name}" = $2`, [r[name], value(idField, r[idField.dbName || idField.name])]);
      }
    }
    // New rows carry on from the highest id copied.
    if (idField?.default?.name === 'autoincrement') {
      const col = idField.dbName || idField.name;
      await pg.query(`SELECT setval(pg_get_serial_sequence('"${schema}"."${table}"', '${col}'), COALESCE(MAX("${col}"), 1), MAX("${col}") IS NOT NULL) FROM "${schema}"."${table}"`);
    }
    const copied = Number((await pg.query(`SELECT COUNT(*) AS n FROM "${schema}"."${table}"`)).rows[0].n);
    report.push([table, rows.length, copied === rows.length ? 'copied' : `ONLY ${copied} COPIED`]);
  }

  console.table(report.map(([table, rows, state]) => ({ table, rows, state })));
  console.log(APPLY ? 'Done.' : 'Nothing was copied. Run again with --apply to copy.');
  await my.end();
  await pg.end();
  if (report.some(([, , s]) => s.startsWith('ONLY'))) process.exit(1);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
