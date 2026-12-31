-- Tambah kolom peran internal admin (admin_role) untuk manajemen Tim Admin nyata
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS admin_role TEXT NOT NULL DEFAULT 'Admin Operasional';

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS chk_users_admin_role;

ALTER TABLE users
  ADD CONSTRAINT chk_users_admin_role
  CHECK (admin_role IN ('Super Admin', 'Admin Operasional', 'Admin Keuangan', 'Admin Support'));

-- Pastikan Admin 1 utama selalu berstatus Super Admin dan aktif
UPDATE users
SET admin_role = 'Super Admin',
    is_active = TRUE
WHERE LOWER(email) = 'alkencanistore@gmail.com'
  AND role = 'admin';
