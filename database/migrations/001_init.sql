-- KamOjek PostgreSQL Schema (Compatible with PostgreSQL 14+, Neon, and Supabase)
-- Run via: npm run db:migrate

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Auto-update updated_at timestamp trigger helper
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. USERS (customer, driver, admin separated strictly by role)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'driver', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. DRIVER PROFILES (linked 1:1 to users with role='driver')
CREATE TABLE IF NOT EXISTS driver_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('motor', 'mobil')),
  vehicle_model TEXT NOT NULL,
  plate_number TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT 'Jakarta',
  status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'sibuk')),
  rating NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (rating >= 1.00 AND rating <= 5.00),
  total_trips INTEGER NOT NULL DEFAULT 0 CHECK (total_trips >= 0),
  last_lat DOUBLE PRECISION CHECK (last_lat IS NULL OR (last_lat >= -11.5 AND last_lat <= 6.5)),
  last_lng DOUBLE PRECISION CHECK (last_lng IS NULL OR (last_lng >= 94.5 AND last_lng <= 141.5)),
  location_updated_at TIMESTAMPTZ,
  verified_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_driver_profiles_status_vehicle
  ON driver_profiles (status, vehicle_type);
CREATE INDEX IF NOT EXISTS idx_driver_profiles_city_status
  ON driver_profiles (LOWER(city), status);
CREATE INDEX IF NOT EXISTS idx_driver_profiles_last_location
  ON driver_profiles (last_lat, last_lng)
  WHERE last_lat IS NOT NULL AND last_lng IS NOT NULL;

DROP TRIGGER IF EXISTS trg_driver_profiles_updated_at ON driver_profiles;
CREATE TRIGGER trg_driver_profiles_updated_at
  BEFORE UPDATE ON driver_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. TARIFFS (motor, mobil, kurir, food per region code)
CREATE TABLE IF NOT EXISTS tariffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region_code TEXT NOT NULL,
  region_name TEXT NOT NULL,
  service_type TEXT NOT NULL CHECK (service_type IN ('motor', 'mobil', 'kurir', 'food')),
  base_fare NUMERIC(12,2) NOT NULL CHECK (base_fare >= 0),
  per_km_rate NUMERIC(12,2) NOT NULL CHECK (per_km_rate >= 0),
  min_fare NUMERIC(12,2) NOT NULL CHECK (min_fare >= 0),
  service_fee NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (service_fee >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (region_code, service_type)
);

CREATE INDEX IF NOT EXISTS idx_tariffs_region_active ON tariffs (region_code, is_active);

DROP TRIGGER IF EXISTS trg_tariffs_updated_at ON tariffs;
CREATE TRIGGER trg_tariffs_updated_at
  BEFORE UPDATE ON tariffs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. PRODUCTS (desain siap jual, jasa desain, ebook)
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  product_type TEXT NOT NULL CHECK (product_type IN ('desain', 'jasa', 'ebook')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  price_max NUMERIC(12,2) CHECK (price_max IS NULL OR price_max >= price),
  file_format TEXT,
  page_count INTEGER CHECK (page_count IS NULL OR page_count > 0),
  estimated_days TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_type_active ON products (product_type, is_active);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. PROMOS
CREATE TABLE IF NOT EXISTS promos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  discount_percent NUMERIC(5,2) NOT NULL CHECK (discount_percent >= 0 AND discount_percent <= 100),
  max_discount NUMERIC(12,2) CHECK (max_discount IS NULL OR max_discount >= 0),
  min_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  service_scope TEXT NOT NULL DEFAULT 'semua'
    CHECK (service_scope IN ('semua', 'motor', 'mobil', 'kurir', 'food', 'desain', 'jasa', 'ebook')),
  valid_until DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promos_code_active ON promos (UPPER(code), is_active);

DROP TRIGGER IF EXISTS trg_promos_updated_at ON promos;
CREATE TRIGGER trg_promos_updated_at
  BEFORE UPDATE ON promos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. ORDERS (motor, mobil, kurir, food, desain, jasa, ebook)
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT NOT NULL UNIQUE,
  service_type TEXT NOT NULL
    CHECK (service_type IN ('motor', 'mobil', 'kurir', 'food', 'desain', 'jasa', 'ebook')),
  customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  driver_id UUID REFERENCES users(id) ON DELETE SET NULL,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  region_code TEXT NOT NULL DEFAULT 'default',
  pickup_name TEXT,
  pickup_address TEXT,
  pickup_lat DOUBLE PRECISION CHECK (pickup_lat IS NULL OR (pickup_lat >= -11.5 AND pickup_lat <= 6.5)),
  pickup_lng DOUBLE PRECISION CHECK (pickup_lng IS NULL OR (pickup_lng >= 94.5 AND pickup_lng <= 141.5)),
  destination_name TEXT,
  destination_address TEXT,
  destination_lat DOUBLE PRECISION CHECK (destination_lat IS NULL OR (destination_lat >= -11.5 AND destination_lat <= 6.5)),
  destination_lng DOUBLE PRECISION CHECK (destination_lng IS NULL OR (destination_lng >= 94.5 AND destination_lng <= 141.5)),
  distance_km NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (distance_km >= 0),
  subtotal_amount NUMERIC(12,2) NOT NULL CHECK (subtotal_amount >= 0),
  service_fee NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (service_fee >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  promo_code TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('tunai', 'qris', 'saldo', 'transfer')),
  status TEXT NOT NULL DEFAULT 'baru'
    CHECK (status IN ('baru', 'diterima', 'menuju_jemput', 'berjalan', 'selesai', 'dibatalkan')),
  notes TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status_service ON orders (status, service_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_driver ON orders (driver_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_available_for_driver
  ON orders (service_type, created_at DESC)
  WHERE status = 'baru' AND driver_id IS NULL;

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. ORDER STATUS HISTORY (full audit trail for customer/driver/admin sync)
CREATE TABLE IF NOT EXISTS order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status TEXT CHECK (from_status IS NULL OR from_status IN ('baru', 'diterima', 'menuju_jemput', 'berjalan', 'selesai', 'dibatalkan')),
  to_status TEXT NOT NULL CHECK (to_status IN ('baru', 'diterima', 'menuju_jemput', 'berjalan', 'selesai', 'dibatalkan')),
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_by_role TEXT NOT NULL CHECK (changed_by_role IN ('customer', 'driver', 'admin', 'system')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON order_status_history (order_id, created_at ASC);

-- 8. CHAT MESSAGES (scoped per order, only order participants + admin may read/write)
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'driver', 'admin')),
  body TEXT NOT NULL CHECK (CHAR_LENGTH(body) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_order ON chat_messages (order_id, created_at ASC);

-- 9. PAYMENTS (status ledger only — NEVER store raw card numbers / CVV / PIN)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('tunai', 'qris', 'saldo', 'transfer')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'menunggu'
    CHECK (status IN ('menunggu', 'dibayar', 'gagal', 'refund')),
  provider TEXT,
  provider_reference TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_status ON payments (status);

DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
