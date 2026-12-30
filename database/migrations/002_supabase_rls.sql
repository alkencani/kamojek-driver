-- Optional Supabase Row Level Security (RLS) policies
-- Run this ONLY on Supabase (requires Supabase `auth` schema / JWT `sub` claim).
-- When using the KamOjek Node.js API with a server-side service role / direct DATABASE_URL,
-- RLS stays enabled to block accidental direct public reads via Supabase anon key!

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE driver_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE promos ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Public catalog read-only (only active rows)
DROP POLICY IF EXISTS "public_read_active_tariffs" ON tariffs;
CREATE POLICY "public_read_active_tariffs"
  ON tariffs FOR SELECT
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_active_products" ON products;
CREATE POLICY "public_read_active_products"
  ON products FOR SELECT
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_active_promos" ON promos;
CREATE POLICY "public_read_active_promos"
  ON promos FOR SELECT
  USING (is_active = TRUE AND valid_until >= CURRENT_DATE);

-- Strictly scoped access for users (self only)
DROP POLICY IF EXISTS "users_read_own_profile" ON users;
CREATE POLICY "users_read_own_profile"
  ON users FOR SELECT
  USING (id = auth.uid());

-- Orders: only customer owner or assigned driver (admin goes through service_role on backend)
DROP POLICY IF EXISTS "orders_select_participant" ON orders;
CREATE POLICY "orders_select_participant"
  ON orders FOR SELECT
  USING (customer_id = auth.uid() OR driver_id = auth.uid());

DROP POLICY IF EXISTS "orders_insert_customer" ON orders;
CREATE POLICY "orders_insert_customer"
  ON orders FOR INSERT
  WITH CHECK (customer_id = auth.uid() AND driver_id IS NULL AND status = 'baru');

-- Order status history: participants only
DROP POLICY IF EXISTS "order_history_select_participant" ON order_status_history;
CREATE POLICY "order_history_select_participant"
  ON order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_status_history.order_id
        AND (o.customer_id = auth.uid() OR o.driver_id = auth.uid())
    )
  );

-- Chat messages: participants only
DROP POLICY IF EXISTS "chat_select_participant" ON chat_messages;
CREATE POLICY "chat_select_participant"
  ON chat_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = chat_messages.order_id
        AND (o.customer_id = auth.uid() OR o.driver_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "chat_insert_participant" ON chat_messages;
CREATE POLICY "chat_insert_participant"
  ON chat_messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = chat_messages.order_id
        AND (o.customer_id = auth.uid() OR o.driver_id = auth.uid())
    )
  );

-- Payments: customer owner or assigned driver read-only
DROP POLICY IF EXISTS "payments_select_participant" ON payments;
CREATE POLICY "payments_select_participant"
  ON payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = payments.order_id
        AND (o.customer_id = auth.uid() OR o.driver_id = auth.uid())
    )
  );
