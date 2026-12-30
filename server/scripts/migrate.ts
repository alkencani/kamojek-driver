import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;

async function migrate() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    console.error('DATABASE_URL wajib diisi di file .env sebelum menjalankan migrasi.');
    process.exit(1);
  }

  const migrationsDir = path.resolve(process.cwd(), 'database', 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql') && !f.includes('supabase_rls'))
    .sort();

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl:
      databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? undefined
        : { rejectUnauthorized: false },
  });

  try {
    for (const file of files) {
      const fullPath = path.resolve(migrationsDir, file);
      if (!fullPath.startsWith(migrationsDir + path.sep)) continue;
      const sql = fs.readFileSync(fullPath, 'utf8');
      console.log(`Menjalankan migrasi: ${file}...`);
      await pool.query(sql);
      console.log(`Selesai: ${file}`);
    }
    console.log('Semua migrasi database selesai.');
    console.log('Catatan: Jika memakai Supabase, jalankan juga database/migrations/002_supabase_rls.sql di SQL Editor Supabase.');
  } finally {
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error('Migrasi gagal:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
