import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;

async function seed() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    console.error('DATABASE_URL wajib diisi di file .env sebelum menjalankan seed.');
    process.exit(1);
  }

  const seedFile = path.resolve(process.cwd(), 'database', 'seeds', '001_seed_sample.sql');
  const sql = fs.readFileSync(seedFile, 'utf8');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl:
      databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? undefined
        : { rejectUnauthorized: false },
  });

  try {
    console.log('Menjalankan seed contoh: 001_seed_sample.sql...');
    await pool.query(sql);
    console.log('Seed contoh selesai (tarif, promo, dan produk contoh).');
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seed gagal:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
