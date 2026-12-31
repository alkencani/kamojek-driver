-- Verifikasi pendaftar driver/kurir nyata + penyimpanan dokumen foto persyaratan di PostgreSQL
ALTER TABLE driver_profiles
  DROP CONSTRAINT IF EXISTS driver_profiles_vehicle_type_check;

ALTER TABLE driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_type_check
  CHECK (vehicle_type IN ('motor', 'mobil', 'kurir'));

ALTER TABLE driver_profiles
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending';

ALTER TABLE driver_profiles
  DROP CONSTRAINT IF EXISTS chk_driver_profiles_verification_status;

ALTER TABLE driver_profiles
  ADD CONSTRAINT chk_driver_profiles_verification_status
  CHECK (verification_status IN ('pending', 'approved', 'rejected'));

ALTER TABLE driver_profiles
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rating_override NUMERIC(3,2);

ALTER TABLE driver_profiles
  DROP CONSTRAINT IF EXISTS chk_driver_profiles_rating_override;

ALTER TABLE driver_profiles
  ADD CONSTRAINT chk_driver_profiles_rating_override
  CHECK (rating_override IS NULL OR (rating_override >= 1.00 AND rating_override <= 5.00));

UPDATE driver_profiles
SET verification_status = 'approved'
WHERE verified_by_admin = TRUE AND verification_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_driver_profiles_verification_status
  ON driver_profiles (verification_status, created_at DESC);

CREATE TABLE IF NOT EXISTS driver_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('ktp', 'sim', 'stnk', 'skck', 'profil')),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_name TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 2097152),
  image_data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, doc_type)
);

CREATE INDEX IF NOT EXISTS idx_driver_documents_user ON driver_documents (user_id);
