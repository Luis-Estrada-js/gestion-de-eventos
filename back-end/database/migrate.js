import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

export async function ejecutarMigraciones(pool) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(191) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  for (const version of files) {
    const [applied] = await pool.execute(
      'SELECT version FROM schema_migrations WHERE version = ? LIMIT 1',
      [version]
    );
    if (applied.length) continue;

    const source = await readFile(path.join(directory, version), 'utf8');
    const statements = source.split(';').map((statement) => statement.trim()).filter(Boolean);
    for (const statement of statements) await pool.query(statement);
    await pool.execute('INSERT INTO schema_migrations (version) VALUES (?)', [version]);
    console.log(`Migración aplicada: ${version}`);
  }
}
