import dotenv from 'dotenv';
import { hashPassword } from '../auth.ts';
import { PostgresRepository } from '../repositories/postgresRepository.ts';

dotenv.config();

async function createFirstAdmin() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  const fullName = (process.env.ADMIN_NAME || 'Admin Utama KamOjek').trim();

  if (!databaseUrl) {
    console.error('DATABASE_URL wajib diisi di environment.');
    process.exit(1);
  }
  if (!email || !email.includes('@')) {
    console.error('ADMIN_EMAIL wajib diisi dengan format email yang valid.');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('ADMIN_PASSWORD wajib diisi minimal 10 karakter (tidak ada password default).');
    process.exit(1);
  }

  const repo = new PostgresRepository(databaseUrl);
  try {
    const existing = await repo.findUserByEmail(email);
    if (existing) {
      console.log(`Akun dengan email ${email} sudah terdaftar (role: ${existing.role}).`);
      return;
    }

    const passwordHash = await hashPassword(password);
    const { user } = await repo.createUser({
      email,
      fullName,
      passwordHash,
      role: 'admin',
      adminRole: 'Super Admin',
    });

    console.log(`Admin pertama berhasil dibuat: ${user.email} (id: ${user.id})`);
  } finally {
    await repo.close();
  }
}

createFirstAdmin().catch((err) => {
  console.error('Gagal membuat admin:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
