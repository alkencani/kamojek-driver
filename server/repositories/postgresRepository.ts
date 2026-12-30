import pg from 'pg';
import {
  ChatMessageRecord,
  DriverProfileRecord,
  DriverStatus,
  DriverVehicleType,
  DriverWithUser,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentRecord,
  ProductRecord,
  ProductType,
  PromoRecord,
  TariffRecord,
  TariffServiceType,
  UserRecord,
  UserRole,
} from '../types.ts';
import {
  ClaimOrderResult,
  CreateOrderInput,
  CreateUserInput,
  DataRepository,
  OrderFilter,
} from './types.ts';

const { Pool } = pg;

function mapOrder(row: Record<string, unknown>): OrderRecord {
  return {
    ...(row as unknown as OrderRecord),
    distance_km: Number(row.distance_km || 0),
    subtotal_amount: Number(row.subtotal_amount || 0),
    service_fee: Number(row.service_fee || 0),
    discount_amount: Number(row.discount_amount || 0),
    total_amount: Number(row.total_amount || 0),
    metadata: (row.metadata as Record<string, unknown>) || {},
  };
}

function mapTariff(row: Record<string, unknown>): TariffRecord {
  return {
    ...(row as unknown as TariffRecord),
    base_fare: Number(row.base_fare || 0),
    per_km_rate: Number(row.per_km_rate || 0),
    min_fare: Number(row.min_fare || 0),
    service_fee: Number(row.service_fee || 0),
  };
}

function mapProduct(row: Record<string, unknown>): ProductRecord {
  return {
    ...(row as unknown as ProductRecord),
    price: Number(row.price || 0),
    price_max: row.price_max === null ? null : Number(row.price_max),
  };
}

function mapPromo(row: Record<string, unknown>): PromoRecord {
  return {
    ...(row as unknown as PromoRecord),
    discount_percent: Number(row.discount_percent || 0),
    max_discount: row.max_discount === null ? null : Number(row.max_discount),
    min_order_amount: Number(row.min_order_amount || 0),
    valid_until:
      row.valid_until instanceof Date
        ? row.valid_until.toISOString().slice(0, 10)
        : String(row.valid_until).slice(0, 10),
  };
}

export class PostgresRepository implements DataRepository {
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
      ssl:
        connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
          ? undefined
          : { rejectUnauthorized: false },
    });
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const res = await this.pool.query(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );
    return (res.rows[0] as UserRecord) || null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const res = await this.pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
    return (res.rows[0] as UserRecord) || null;
  }

  async createUser(
    input: CreateUserInput
  ): Promise<{ user: UserRecord; driverProfile?: DriverProfileRecord }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const userRes = await client.query(
        `INSERT INTO users (email, phone, full_name, password_hash, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          input.email.toLowerCase(),
          input.phone || null,
          input.fullName,
          input.passwordHash,
          input.role,
        ]
      );
      const user = userRes.rows[0] as UserRecord;
      let driverProfile: DriverProfileRecord | undefined;

      if (input.role === 'driver' && input.driverProfile) {
        const dpRes = await client.query(
          `INSERT INTO driver_profiles (user_id, vehicle_type, vehicle_model, plate_number, city, status)
           VALUES ($1, $2, $3, $4, $5, 'offline')
           RETURNING *`,
          [
            user.id,
            input.driverProfile.vehicleType,
            input.driverProfile.vehicleModel,
            input.driverProfile.plateNumber.toUpperCase(),
            input.driverProfile.city || 'Jakarta',
          ]
        );
        driverProfile = dpRes.rows[0] as DriverProfileRecord;
      }

      await client.query('COMMIT');
      return { user, driverProfile };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getDriverProfile(userId: string): Promise<DriverProfileRecord | null> {
    const res = await this.pool.query(
      'SELECT * FROM driver_profiles WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    return (res.rows[0] as DriverProfileRecord) || null;
  }

  async updateDriverStatus(
    userId: string,
    patch: { status: DriverStatus; lat?: number; lng?: number; city?: string }
  ): Promise<DriverProfileRecord | null> {
    const hasCoords = patch.lat !== undefined && patch.lng !== undefined;
    const res = await this.pool.query(
      `UPDATE driver_profiles
       SET status = $2,
           last_lat = CASE WHEN $3 THEN $4 ELSE last_lat END,
           last_lng = CASE WHEN $3 THEN $5 ELSE last_lng END,
           location_updated_at = CASE WHEN $3 THEN NOW() ELSE location_updated_at END,
           city = COALESCE($6, city)
       WHERE user_id = $1
       RETURNING *`,
      [userId, patch.status, hasCoords, patch.lat ?? null, patch.lng ?? null, patch.city ?? null]
    );
    return (res.rows[0] as DriverProfileRecord) || null;
  }

  async listDrivers(filter?: { city?: string; status?: DriverStatus }): Promise<DriverWithUser[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (filter?.status) {
      params.push(filter.status);
      clauses.push(`dp.status = $${params.length}`);
    }
    if (filter?.city) {
      params.push(filter.city);
      clauses.push(`LOWER(dp.city) = LOWER($${params.length})`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await this.pool.query(
      `SELECT dp.*, u.full_name, u.email, u.phone, u.is_active
       FROM driver_profiles dp
       INNER JOIN users u ON u.id = dp.user_id
       ${where}
       ORDER BY dp.updated_at DESC`,
      params
    );
    return res.rows as DriverWithUser[];
  }

  async adminUpdateDriver(
    userId: string,
    patch: {
      status?: DriverStatus;
      verifiedByAdmin?: boolean;
      city?: string;
      vehicleModel?: string;
    }
  ): Promise<DriverProfileRecord | null> {
    const res = await this.pool.query(
      `UPDATE driver_profiles
       SET status = COALESCE($2, status),
           verified_by_admin = COALESCE($3, verified_by_admin),
           city = COALESCE($4, city),
           vehicle_model = COALESCE($5, vehicle_model)
       WHERE user_id = $1
       RETURNING *`,
      [
        userId,
        patch.status ?? null,
        patch.verifiedByAdmin ?? null,
        patch.city ?? null,
        patch.vehicleModel ?? null,
      ]
    );
    return (res.rows[0] as DriverProfileRecord) || null;
  }

  async listTariffs(regionCode?: string): Promise<TariffRecord[]> {
    const res = regionCode
      ? await this.pool.query(
          'SELECT * FROM tariffs WHERE region_code = LOWER($1) ORDER BY service_type ASC',
          [regionCode]
        )
      : await this.pool.query(
          'SELECT * FROM tariffs ORDER BY region_code ASC, service_type ASC'
        );
    return res.rows.map(mapTariff);
  }

  async getTariff(regionCode: string, serviceType: TariffServiceType): Promise<TariffRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM tariffs
       WHERE service_type = $2
         AND is_active = TRUE
         AND region_code IN (LOWER($1), 'default')
       ORDER BY CASE WHEN region_code = LOWER($1) THEN 0 ELSE 1 END
       LIMIT 1`,
      [regionCode, serviceType]
    );
    return res.rows[0] ? mapTariff(res.rows[0]) : null;
  }

  async upsertTariff(input: {
    regionCode: string;
    regionName: string;
    serviceType: TariffServiceType;
    baseFare: number;
    perKmRate: number;
    minFare: number;
    serviceFee: number;
    isActive: boolean;
  }): Promise<TariffRecord> {
    const res = await this.pool.query(
      `INSERT INTO tariffs (region_code, region_name, service_type, base_fare, per_km_rate, min_fare, service_fee, is_active)
       VALUES (LOWER($1), $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (region_code, service_type)
       DO UPDATE SET
         region_name = EXCLUDED.region_name,
         base_fare = EXCLUDED.base_fare,
         per_km_rate = EXCLUDED.per_km_rate,
         min_fare = EXCLUDED.min_fare,
         service_fee = EXCLUDED.service_fee,
         is_active = EXCLUDED.is_active
       RETURNING *`,
      [
        input.regionCode,
        input.regionName,
        input.serviceType,
        input.baseFare,
        input.perKmRate,
        input.minFare,
        input.serviceFee,
        input.isActive,
      ]
    );
    return mapTariff(res.rows[0]);
  }

  async listProducts(filter?: {
    productType?: ProductType;
    includeInactive?: boolean;
  }): Promise<ProductRecord[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (!filter?.includeInactive) {
      clauses.push('is_active = TRUE');
    }
    if (filter?.productType) {
      params.push(filter.productType);
      clauses.push(`product_type = $${params.length}`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await this.pool.query(
      `SELECT * FROM products ${where} ORDER BY created_at DESC`,
      params
    );
    return res.rows.map(mapProduct);
  }

  async getProductById(id: string): Promise<ProductRecord | null> {
    const res = await this.pool.query('SELECT * FROM products WHERE id = $1 LIMIT 1', [id]);
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }

  async upsertProduct(input: {
    id?: string;
    slug?: string;
    productType: ProductType;
    category: string;
    title: string;
    description: string;
    price: number;
    priceMax?: number | null;
    fileFormat?: string;
    pageCount?: number | null;
    estimatedDays?: string;
    isSample: boolean;
    isActive: boolean;
  }): Promise<ProductRecord> {
    if (input.id) {
      const res = await this.pool.query(
        `UPDATE products
         SET slug = COALESCE($2, slug),
             product_type = $3,
             category = $4,
             title = $5,
             description = $6,
             price = $7,
             price_max = $8,
             file_format = $9,
             page_count = $10,
             estimated_days = $11,
             is_sample = $12,
             is_active = $13
         WHERE id = $1
         RETURNING *`,
        [
          input.id,
          input.slug ?? null,
          input.productType,
          input.category,
          input.title,
          input.description,
          input.price,
          input.priceMax ?? null,
          input.fileFormat ?? null,
          input.pageCount ?? null,
          input.estimatedDays ?? null,
          input.isSample,
          input.isActive,
        ]
      );
      if (res.rows[0]) return mapProduct(res.rows[0]);
    }
    const res = await this.pool.query(
      `INSERT INTO products (slug, product_type, category, title, description, price, price_max, file_format, page_count, estimated_days, is_sample, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        input.slug ?? null,
        input.productType,
        input.category,
        input.title,
        input.description,
        input.price,
        input.priceMax ?? null,
        input.fileFormat ?? null,
        input.pageCount ?? null,
        input.estimatedDays ?? null,
        input.isSample,
        input.isActive,
      ]
    );
    return mapProduct(res.rows[0]);
  }

  async deleteProduct(id: string): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM products WHERE id = $1', [id]);
    return (res.rowCount || 0) > 0;
  }

  async listPromos(filter?: { includeInactive?: boolean }): Promise<PromoRecord[]> {
    const res = filter?.includeInactive
      ? await this.pool.query('SELECT * FROM promos ORDER BY created_at DESC')
      : await this.pool.query(
          'SELECT * FROM promos WHERE is_active = TRUE AND valid_until >= CURRENT_DATE ORDER BY created_at DESC'
        );
    return res.rows.map(mapPromo);
  }

  async findActivePromoByCode(code: string): Promise<PromoRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM promos
       WHERE UPPER(code) = UPPER($1)
         AND is_active = TRUE
         AND valid_until >= CURRENT_DATE
       LIMIT 1`,
      [code]
    );
    return res.rows[0] ? mapPromo(res.rows[0]) : null;
  }

  async upsertPromo(input: {
    id?: string;
    code: string;
    title: string;
    discountPercent: number;
    maxDiscount?: number | null;
    minOrderAmount: number;
    serviceScope: 'semua' | OrderRecord['service_type'];
    validUntil: string;
    isActive: boolean;
  }): Promise<PromoRecord> {
    if (input.id) {
      const res = await this.pool.query(
        `UPDATE promos
         SET code = UPPER($2),
             title = $3,
             discount_percent = $4,
             max_discount = $5,
             min_order_amount = $6,
             service_scope = $7,
             valid_until = $8,
             is_active = $9
         WHERE id = $1
         RETURNING *`,
        [
          input.id,
          input.code,
          input.title,
          input.discountPercent,
          input.maxDiscount ?? null,
          input.minOrderAmount,
          input.serviceScope,
          input.validUntil,
          input.isActive,
        ]
      );
      if (res.rows[0]) return mapPromo(res.rows[0]);
    }
    const res = await this.pool.query(
      `INSERT INTO promos (code, title, discount_percent, max_discount, min_order_amount, service_scope, valid_until, is_active)
       VALUES (UPPER($1), $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.code,
        input.title,
        input.discountPercent,
        input.maxDiscount ?? null,
        input.minOrderAmount,
        input.serviceScope,
        input.validUntil,
        input.isActive,
      ]
    );
    return mapPromo(res.rows[0]);
  }

  async deletePromo(id: string): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM promos WHERE id = $1', [id]);
    return (res.rowCount || 0) > 0;
  }

  async createOrder(
    input: CreateOrderInput
  ): Promise<{ order: OrderRecord; payment: PaymentRecord }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const orderRes = await client.query(
        `INSERT INTO orders (
           order_code, service_type, customer_id, product_id, region_code,
           pickup_name, pickup_address, pickup_lat, pickup_lng,
           destination_name, destination_address, destination_lat, destination_lng,
           distance_km, subtotal_amount, service_fee, discount_amount, total_amount,
           promo_code, payment_method, status, notes, metadata
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'baru',$21,$22
         ) RETURNING *`,
        [
          input.orderCode,
          input.serviceType,
          input.customerId,
          input.productId ?? null,
          input.regionCode,
          input.pickupName ?? null,
          input.pickupAddress ?? null,
          input.pickupLat ?? null,
          input.pickupLng ?? null,
          input.destinationName ?? null,
          input.destinationAddress ?? null,
          input.destinationLat ?? null,
          input.destinationLng ?? null,
          input.distanceKm,
          input.subtotalAmount,
          input.serviceFee,
          input.discountAmount,
          input.totalAmount,
          input.promoCode ?? null,
          input.paymentMethod,
          input.notes ?? null,
          JSON.stringify(input.metadata || {}),
        ]
      );
      const order = mapOrder(orderRes.rows[0]);

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, changed_by_role, note)
         VALUES ($1, NULL, 'baru', $2, 'customer', 'Pesanan dibuat.')`,
        [order.id, input.customerId]
      );

      const payRes = await client.query(
        `INSERT INTO payments (order_id, method, amount, status)
         VALUES ($1, $2, $3, 'menunggu')
         RETURNING *`,
        [order.id, input.paymentMethod, input.totalAmount]
      );
      const payment = {
        ...(payRes.rows[0] as PaymentRecord),
        amount: Number(payRes.rows[0].amount || 0),
      };

      await client.query('COMMIT');
      return { order, payment };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getOrderById(id: string): Promise<OrderRecord | null> {
    const res = await this.pool.query('SELECT * FROM orders WHERE id = $1 LIMIT 1', [id]);
    return res.rows[0] ? mapOrder(res.rows[0]) : null;
  }

  async listOrdersForCustomer(customerId: string): Promise<OrderRecord[]> {
    const res = await this.pool.query(
      'SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 100',
      [customerId]
    );
    return res.rows.map(mapOrder);
  }

  async listOrdersForDriver(driverId: string): Promise<OrderRecord[]> {
    const res = await this.pool.query(
      'SELECT * FROM orders WHERE driver_id = $1 ORDER BY created_at DESC LIMIT 100',
      [driverId]
    );
    return res.rows.map(mapOrder);
  }

  async listAvailableOrdersForDriver(vehicleType: DriverVehicleType): Promise<OrderRecord[]> {
    const services = vehicleType === 'mobil' ? ['mobil'] : ['motor', 'kurir', 'food'];
    const res = await this.pool.query(
      `SELECT * FROM orders
       WHERE status = 'baru'
         AND driver_id IS NULL
         AND service_type = ANY($1::text[])
       ORDER BY created_at ASC
       LIMIT 50`,
      [services]
    );
    return res.rows.map(mapOrder);
  }

  async listAllOrders(filter?: OrderFilter): Promise<OrderRecord[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (filter?.serviceType) {
      params.push(filter.serviceType);
      clauses.push(`service_type = $${params.length}`);
    }
    if (filter?.status) {
      params.push(filter.status);
      clauses.push(`status = $${params.length}`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    params.push(filter?.limit || 100);
    const res = await this.pool.query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    return res.rows.map(mapOrder);
  }

  // Atomic transaction ensuring two drivers can NEVER claim the same order
  async claimOrderAtomic(orderId: string, driverId: string): Promise<ClaimOrderResult> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const dpRes = await client.query(
        'SELECT * FROM driver_profiles WHERE user_id = $1 FOR UPDATE',
        [driverId]
      );
      const driver = dpRes.rows[0] as DriverProfileRecord | undefined;
      if (!driver || driver.status !== 'online') {
        await client.query('ROLLBACK');
        return { ok: false, reason: 'driver_unavailable' };
      }

      const services =
        driver.vehicle_type === 'mobil' ? ['mobil'] : ['motor', 'kurir', 'food'];

      const updRes = await client.query(
        `UPDATE orders
         SET driver_id = $2, status = 'diterima', accepted_at = NOW()
         WHERE id = $1
           AND status = 'baru'
           AND driver_id IS NULL
           AND service_type = ANY($3::text[])
         RETURNING *`,
        [orderId, driverId, services]
      );

      if (updRes.rows.length === 0) {
        const checkRes = await client.query(
          'SELECT status, driver_id, service_type FROM orders WHERE id = $1',
          [orderId]
        );
        await client.query('ROLLBACK');
        if (checkRes.rows.length === 0) return { ok: false, reason: 'not_found' };
        const existing = checkRes.rows[0];
        if (existing.driver_id) return { ok: false, reason: 'already_claimed' };
        if (existing.status !== 'baru') return { ok: false, reason: 'wrong_status' };
        return { ok: false, reason: 'wrong_vehicle' };
      }

      const order = mapOrder(updRes.rows[0]);

      await client.query(
        `UPDATE driver_profiles SET status = 'sibuk' WHERE user_id = $1`,
        [driverId]
      );

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, changed_by_role, note)
         VALUES ($1, 'baru', 'diterima', $2, 'driver', 'Order diterima oleh driver.')`,
        [orderId, driverId]
      );

      await client.query('COMMIT');
      return { ok: true, order };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateOrderStatus(
    orderId: string,
    toStatus: OrderStatus,
    changedBy: string,
    changedByRole: UserRole | 'system',
    note?: string
  ): Promise<OrderRecord | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const curRes = await client.query(
        'SELECT * FROM orders WHERE id = $1 FOR UPDATE',
        [orderId]
      );
      if (curRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }
      const prev = mapOrder(curRes.rows[0]);

      const updRes = await client.query(
        `UPDATE orders
         SET status = $2,
             completed_at = CASE WHEN $2 = 'selesai' THEN NOW() ELSE completed_at END,
             cancelled_at = CASE WHEN $2 = 'dibatalkan' THEN NOW() ELSE cancelled_at END
         WHERE id = $1
         RETURNING *`,
        [orderId, toStatus]
      );
      const updated = mapOrder(updRes.rows[0]);

      if (toStatus === 'selesai') {
        await client.query(
          `UPDATE payments SET status = 'dibayar', paid_at = NOW()
           WHERE order_id = $1 AND method = 'tunai'`,
          [orderId]
        );
        if (updated.driver_id) {
          await client.query(
            `UPDATE driver_profiles
             SET status = 'online', total_trips = total_trips + 1
             WHERE user_id = $1`,
            [updated.driver_id]
          );
        }
      } else if (toStatus === 'dibatalkan' && updated.driver_id) {
        await client.query(
          `UPDATE driver_profiles
           SET status = 'online'
           WHERE user_id = $1 AND status = 'sibuk'`,
          [updated.driver_id]
        );
      }

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, changed_by_role, note)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [orderId, prev.status, toStatus, changedBy, changedByRole, note ?? null]
      );

      await client.query('COMMIT');
      return updated;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async listOrderHistory(orderId: string): Promise<OrderStatusHistoryRecord[]> {
    const res = await this.pool.query(
      'SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at ASC',
      [orderId]
    );
    return res.rows as OrderStatusHistoryRecord[];
  }

  async getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const res = await this.pool.query(
      'SELECT * FROM payments WHERE order_id = $1 LIMIT 1',
      [orderId]
    );
    if (!res.rows[0]) return null;
    return {
      ...(res.rows[0] as PaymentRecord),
      amount: Number(res.rows[0].amount || 0),
    };
  }

  async listChatMessages(orderId: string): Promise<ChatMessageRecord[]> {
    const res = await this.pool.query(
      'SELECT * FROM chat_messages WHERE order_id = $1 ORDER BY created_at ASC',
      [orderId]
    );
    return res.rows as ChatMessageRecord[];
  }

  async addChatMessage(input: {
    orderId: string;
    senderId: string;
    senderRole: UserRole;
    body: string;
  }): Promise<ChatMessageRecord> {
    const res = await this.pool.query(
      `INSERT INTO chat_messages (order_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.orderId, input.senderId, input.senderRole, input.body]
    );
    return res.rows[0] as ChatMessageRecord;
  }
}
