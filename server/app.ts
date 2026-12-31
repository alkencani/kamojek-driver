import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { ZodError } from 'zod';
import {
  hashPassword,
  requireAuth,
  requireRole,
  signAuthToken,
  verifyPassword,
} from './auth.ts';
import { logError, logInfo, ServerConfig } from './config.ts';
import {
  calculateDiscount,
  calculateRideFareFromTariff,
  canRoleTransitionStatus,
  generateOrderCode,
  haversineKm,
} from './domain.ts';
import { createRateLimiter } from './rateLimit.ts';
import { DataRepository } from './repositories/types.ts';
import { OrderEventHub } from './sse.ts';
import {
  DriverDocType,
  OrderStatus,
  PRIMARY_SUPER_ADMIN_EMAIL,
  ProductType,
  ServiceType,
  TariffServiceType,
  toPublicAdminUser,
  toPublicUser,
} from './types.ts';
import {
  adminDriverUpdateSchema,
  chatMessageSchema,
  createAdminSchema,
  createOrderSchema,
  DRIVER_DOC_LABELS,
  DRIVER_DOC_TYPES,
  driverDocTypeSchema,
  driverRegisterSchema,
  driverStatusSchema,
  loginSchema,
  parseValidatedDriverImage,
  registerSchema,
  updateAdminSchema,
  updateOrderStatusSchema,
  upsertProductSchema,
  upsertPromoSchema,
  upsertTariffSchema,
  uuidSchema,
  verifyDriverSchema,
} from './validation.ts';

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function formatZodError(err: ZodError): string {
  const first = err.issues[0];
  return first?.message || 'Input tidak valid.';
}

const PARCEL_EXTRA: Record<'S' | 'M' | 'L', number> = {
  S: 0,
  M: 3000,
  L: 7000,
};

export interface CreateAppOptions {
  config: ServerConfig;
  repo: DataRepository;
  storageMode: 'postgres' | 'memory';
  databaseConfigured?: boolean;
  staticDir?: string;
}

const STATIC_ASSET_EXT_RE = /\.(?:js|mjs|cjs|css|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|map|json|webmanifest|txt|xml)$/i;

export function createApp({
  config,
  repo,
  storageMode,
  databaseConfigured,
  staticDir,
}: CreateAppOptions) {
  const app = express();
  const hub = new OrderEventHub();
  const authMiddleware = requireAuth(config);
  const resolvedStaticDir = path.resolve(staticDir || path.join(process.cwd(), 'dist'));
  const indexHtmlPath = path.join(resolvedStaticDir, 'index.html');
  const hasWebDist = fs.existsSync(indexHtmlPath);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: [
            "'self'",
            'https://nominatim.openstreetmap.org',
            'https://router.project-osrm.org',
            'https://server.arcgisonline.com',
            'https://services.arcgisonline.com',
            ...config.corsOrigins,
          ],
          frameAncestors: ["'self'"],
        },
      },
    })
  );

  // Restricted CORS from env allowlist + same-origin requests (never wildcard '*')
  app.use(
    cors((req, callback) => {
      const origin = req.header('origin');
      const host = req.header('x-forwarded-host') || req.header('host') || '';
      let isSameOrigin = false;
      if (origin && host) {
        try {
          isSameOrigin = new URL(origin).host.toLowerCase() === host.toLowerCase();
        } catch {
          isSameOrigin = false;
        }
      }

      const allowed = !origin || isSameOrigin || config.corsOrigins.includes(origin);
      callback(allowed ? null : new Error('Origin tidak diizinkan oleh CORS.'), {
        origin: allowed ? origin || true : false,
        credentials: false,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    })
  );

  const defaultJsonParser = express.json({ limit: '256kb' });
  const driverRegisterJsonParser = express.json({ limit: '14mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/driver/register') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  const authRateLimit = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 30,
    message: 'Terlalu banyak percobaan login/registrasi. Coba lagi beberapa menit lagi.',
  });

  const orderRateLimit = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 20,
    message: 'Terlalu banyak permintaan order dalam waktu singkat. Coba sebentar lagi.',
  });

  // Helper to verify access to an order (owner customer, assigned driver, or admin)
  const canAccessOrder = (
    auth: NonNullable<Request['auth']>,
    order: { customer_id: string; driver_id: string | null }
  ) => {
    if (auth.role === 'admin') return true;
    if (auth.role === 'customer' && order.customer_id === auth.sub) return true;
    if (auth.role === 'driver' && order.driver_id === auth.sub) return true;
    return false;
  };

  const ensureActiveAdmin = async (req: Request, res: Response) => {
    const actor = await repo.findUserById(req.auth!.sub);
    if (!actor || actor.role !== 'admin' || !actor.is_active) {
      res.status(403).json({ error: 'Akses admin tidak aktif.' });
      return null;
    }
    return actor;
  };

  const checkApprovedDriver = async (userId: string) => {
    const profile = await repo.getDriverProfile(userId);
    if (!profile) {
      return {
        ok: false as const,
        status: 403,
        error: 'Profil driver tidak ditemukan.',
      };
    }
    if (profile.verification_status === 'pending') {
      return {
        ok: false as const,
        status: 403,
        error:
          'Pendaftaran driver Anda masih menunggu verifikasi Admin. Anda baru dapat masuk setelah disetujui.',
      };
    }
    if (profile.verification_status === 'rejected') {
      const reasonSuffix = profile.rejection_reason
        ? ` Alasan: ${profile.rejection_reason}`
        : '';
      return {
        ok: false as const,
        status: 403,
        error: `Pendaftaran driver Anda ditolak oleh Admin.${reasonSuffix}`,
      };
    }
    return { ok: true as const, profile };
  };

  // --- 1. HEALTH CHECK (/health & /api/health) ---
  const buildHealthHandler = (strictDbStatus: boolean) =>
    asyncHandler(async (_req, res) => {
      const dbNotConfigured = databaseConfigured === false;
      const nowIso = new Date().toISOString();

      if (dbNotConfigured) {
        res.status(200).json({
          status: 'ok',
          nama: 'KamOjek',
          service: 'kamojek-api',
          versi: config.appVersion || '1.0.0',
          storageMode,
          database: 'belum_terhubung',
          databaseConnected: false,
          mode: 'simulasi',
          webAvailable: hasWebDist,
          waktu: nowIso,
          timestamp: nowIso,
        });
        return;
      }

      const dbOk = await repo.ping();
      const httpStatus = dbOk || !strictDbStatus ? 200 : 503;
      res.status(httpStatus).json({
        status: dbOk ? 'ok' : 'degraded',
        nama: 'KamOjek',
        service: 'kamojek-api',
        versi: config.appVersion || '1.0.0',
        storageMode,
        database: dbOk ? 'terhubung' : 'terputus',
        databaseConnected: dbOk,
        mode: storageMode === 'postgres' ? 'production' : 'memory',
        webAvailable: hasWebDist,
        waktu: nowIso,
        timestamp: nowIso,
      });
    });

  app.get('/health', buildHealthHandler(true));
  app.get('/api/health', buildHealthHandler(true));

  // --- 2. PUBLIC CATALOGS (read-only) ---
  app.get(
    '/api/tariffs',
    asyncHandler(async (req, res) => {
      const region = typeof req.query.region === 'string' ? req.query.region : undefined;
      const items = await repo.listTariffs(region);
      res.json({ tariffs: items.filter((t) => t.is_active) });
    })
  );

  app.get(
    '/api/products',
    asyncHandler(async (req, res) => {
      const rawType = typeof req.query.type === 'string' ? req.query.type : undefined;
      const productType: ProductType | undefined =
        rawType === 'desain' || rawType === 'jasa' || rawType === 'ebook'
          ? rawType
          : undefined;
      const items = await repo.listProducts({ productType, includeInactive: false });
      res.json({ products: items });
    })
  );

  app.get(
    '/api/promos',
    asyncHandler(async (_req, res) => {
      const items = await repo.listPromos({ includeInactive: false });
      res.json({ promos: items });
    })
  );

  // --- 3. AUTH & DRIVER ONBOARDING ---
  app.post(
    '/api/driver/register',
    driverRegisterJsonParser,
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = driverRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const data = parsed.data;
      const existing = await repo.findUserByEmail(data.email);
      if (existing) {
        res.status(409).json({
          error: 'Email sudah terdaftar. Gunakan email lain atau tunggu verifikasi Admin.',
        });
        return;
      }

      const parsedDocs: Array<{
        docType: DriverDocType;
        mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
        fileName: string;
        imageData: Buffer;
      }> = [];

      for (const docType of DRIVER_DOC_TYPES) {
        const rawDoc = data.documents[docType];
        const label = DRIVER_DOC_LABELS[docType];
        const check = parseValidatedDriverImage(rawDoc.dataUrl, label);
        if ('error' in check) {
          res.status(400).json({ error: check.error });
          return;
        }
        parsedDocs.push({
          docType,
          mimeType: check.mimeType,
          fileName: rawDoc.fileName || `${docType}.${check.mimeType === 'image/png' ? 'png' : check.mimeType === 'image/webp' ? 'webp' : 'jpg'}`,
          imageData: check.buffer,
        });
      }

      const passwordHash = await hashPassword(data.password);
      try {
        const { user, driverProfile } = await repo.createUser({
          email: data.email,
          phone: data.phone,
          fullName: data.fullName,
          passwordHash,
          role: 'driver',
          driverProfile: {
            vehicleType: data.vehicleType,
            vehicleModel: data.vehicleModel,
            plateNumber: data.plateNumber,
            city: data.city,
            verificationStatus: 'pending',
          },
          driverDocuments: parsedDocs,
        });

        logInfo('Driver applicant registered (pending admin verification)', {
          userId: user.id,
          vehicleType: data.vehicleType,
          city: data.city,
        });

        res.status(201).json({
          pendingVerification: true,
          message:
            'Pendaftaran berhasil dikirim dan menunggu persetujuan Admin. Anda dapat login ke Mode Driver/Kurir setelah akun disetujui.',
          applicant: {
            user_id: user.id,
            full_name: user.full_name,
            email: user.email,
            phone: user.phone,
            vehicle_type: driverProfile?.vehicle_type || data.vehicleType,
            vehicle_model: driverProfile?.vehicle_model || data.vehicleModel,
            plate_number: driverProfile?.plate_number || data.plateNumber.toUpperCase(),
            city: driverProfile?.city || data.city,
            verification_status: 'pending',
            documents: DRIVER_DOC_TYPES,
            created_at: user.created_at,
          },
        });
      } catch (err) {
        const pgErr = err as { code?: string };
        if (pgErr?.code === '23505') {
          res.status(409).json({
            error: 'Email atau nomor plat kendaraan sudah terdaftar di sistem.',
          });
          return;
        }
        throw err;
      }
    })
  );

  app.post(
    '/api/driver/login',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user || user.role !== 'driver') {
        res.status(401).json({ error: 'Email atau kata sandi driver salah.' });
        return;
      }
      if (!user.is_active) {
        res.status(403).json({ error: 'Akun driver ini sedang dinonaktifkan oleh Admin.' });
        return;
      }

      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: 'Email atau kata sandi driver salah.' });
        return;
      }

      const gate = await checkApprovedDriver(user.id);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }

      const token = signAuthToken(
        { sub: user.id, role: 'driver', email: user.email },
        config
      );

      res.json({
        token,
        user: toPublicUser(user),
        driverProfile: gate.profile,
      });
    })
  );

  app.post(
    '/api/auth/register',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const data = parsed.data;
      const existing = await repo.findUserByEmail(data.email);
      if (existing) {
        res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk.' });
        return;
      }

      const passwordHash = await hashPassword(data.password);
      const { user, driverProfile } = await repo.createUser({
        email: data.email,
        phone: data.phone,
        fullName: data.fullName,
        passwordHash,
        role: data.role,
        driverProfile:
          data.role === 'driver' && data.vehicleType && data.vehicleModel && data.plateNumber
            ? {
                vehicleType: data.vehicleType,
                vehicleModel: data.vehicleModel,
                plateNumber: data.plateNumber,
                city: data.city || 'Jakarta',
                verificationStatus: 'pending',
              }
            : undefined,
      });

      if (user.role === 'driver') {
        logInfo('Driver registered pending approval', { userId: user.id });
        res.status(201).json({
          pendingVerification: true,
          token: null,
          user: toPublicUser(user),
          driverProfile: driverProfile || null,
          message:
            'Pendaftaran driver menunggu persetujuan Admin sebelum dapat login.',
        });
        return;
      }

      const token = signAuthToken(
        { sub: user.id, role: user.role, email: user.email },
        config
      );

      logInfo('User registered', { userId: user.id, role: user.role });
      res.status(201).json({
        token,
        user: toPublicUser(user),
        driverProfile: null,
      });
    })
  );

  app.post(
    '/api/auth/login',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user || !user.is_active) {
        res.status(401).json({ error: 'Email atau password salah.' });
        return;
      }

      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: 'Email atau password salah.' });
        return;
      }

      let driverProfile = null;
      if (user.role === 'driver') {
        const gate = await checkApprovedDriver(user.id);
        if (!gate.ok) {
          res.status(gate.status).json({ error: gate.error });
          return;
        }
        driverProfile = gate.profile;
      }

      const token = signAuthToken(
        { sub: user.id, role: user.role, email: user.email },
        config
      );

      res.json({
        token,
        user: toPublicUser(user),
        driverProfile,
      });
    })
  );

  app.post(
    '/api/admin/login',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user || user.role !== 'admin') {
        res.status(401).json({ error: 'Email atau kata sandi admin salah.' });
        return;
      }

      if (!user.is_active) {
        res.status(403).json({ error: 'Akun admin ini sedang dinonaktifkan.' });
        return;
      }

      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: 'Email atau kata sandi admin salah.' });
        return;
      }

      const token = signAuthToken(
        { sub: user.id, role: 'admin', email: user.email },
        config
      );

      res.json({
        token,
        user: toPublicAdminUser(user),
      });
    })
  );

  app.get(
    '/api/auth/me',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const user = await repo.findUserById(req.auth!.sub);
      if (!user) {
        res.status(404).json({ error: 'Akun tidak ditemukan.' });
        return;
      }
      const driverProfile =
        user.role === 'driver' ? await repo.getDriverProfile(user.id) : null;
      res.json({
        user: user.role === 'admin' ? toPublicAdminUser(user) : toPublicUser(user),
        driverProfile,
      });
    })
  );

  // --- 4. ORDERS (Customer, Driver Participant, Admin Sync) ---
  app.post(
    '/api/orders',
    authMiddleware,
    requireRole('customer'),
    orderRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const input = parsed.data;

      let distanceKm = 0;
      let subtotal = 0;
      let serviceFee = 0;
      let productId: string | null = null;
      const metadata: Record<string, unknown> = {};

      if (
        input.serviceType === 'motor' ||
        input.serviceType === 'mobil' ||
        input.serviceType === 'kurir' ||
        input.serviceType === 'food'
      ) {
        const tariff = await repo.getTariff(
          input.regionCode,
          input.serviceType as TariffServiceType
        );
        if (!tariff) {
          res.status(400).json({
            error: `Tarif layanan "${input.serviceType}" belum tersedia.`,
          });
          return;
        }
        const pickup = input.pickup!;
        const destination = input.destination!;
        const rawDist = haversineKm(pickup, destination) * 1.28;
        const parcelExtra =
          input.serviceType === 'kurir' && input.parcelSize
            ? PARCEL_EXTRA[input.parcelSize]
            : 0;
        const rideCalc = calculateRideFareFromTariff(tariff, rawDist, parcelExtra);
        distanceKm = rideCalc.distanceKm;

        if (input.serviceType === 'food') {
          const items = input.foodItems || [];
          const foodSubtotal = items.reduce(
            (acc, item) => acc + Math.round(item.unitPrice) * item.quantity,
            0
          );
          subtotal = foodSubtotal + rideCalc.subtotal;
          serviceFee = rideCalc.serviceFee || 2000;
          metadata.foodItems = items;
          metadata.deliveryFee = rideCalc.subtotal;
        } else {
          subtotal = rideCalc.subtotal;
          serviceFee = rideCalc.serviceFee;
          if (input.parcelSize) metadata.parcelSize = input.parcelSize;
        }
      } else {
        // desain, jasa, ebook — price ALWAYS read from server products table
        const product = await repo.getProductById(input.productId!);
        if (!product || !product.is_active) {
          res.status(404).json({ error: 'Produk tidak ditemukan atau sedang nonaktif.' });
          return;
        }
        if (product.product_type !== input.serviceType) {
          res.status(400).json({ error: 'Jenis produk tidak sesuai dengan layanan pesanan.' });
          return;
        }
        productId = product.id;
        subtotal = product.price;
        serviceFee = 0;
        metadata.productTitle = product.title;
        metadata.productCategory = product.category;
      }

      // Apply validated promo server-side
      let discountAmount = 0;
      let appliedPromo: string | null = null;
      if (input.promoCode) {
        const promo = await repo.findActivePromoByCode(input.promoCode);
        if (!promo) {
          res.status(400).json({ error: 'Kode promo tidak valid atau sudah kedaluwarsa.' });
          return;
        }
        if (
          promo.service_scope !== 'semua' &&
          promo.service_scope !== input.serviceType
        ) {
          res.status(400).json({
            error: `Promo ${promo.code} hanya berlaku untuk layanan ${promo.service_scope}.`,
          });
          return;
        }
        if (subtotal < promo.min_order_amount) {
          res.status(400).json({
            error: `Minimal transaksi untuk promo ${promo.code} adalah Rp${promo.min_order_amount}.`,
          });
          return;
        }
        discountAmount = calculateDiscount(
          subtotal,
          promo.discount_percent,
          promo.max_discount
        );
        appliedPromo = promo.code;
      }

      const totalAmount = Math.max(0, subtotal + serviceFee - discountAmount);
      const { order, payment } = await repo.createOrder({
        orderCode: generateOrderCode(input.serviceType),
        serviceType: input.serviceType,
        customerId: req.auth!.sub,
        productId,
        regionCode: input.regionCode,
        pickupName: input.pickup?.name ?? null,
        pickupAddress: input.pickup?.address ?? null,
        pickupLat: input.pickup?.lat ?? null,
        pickupLng: input.pickup?.lng ?? null,
        destinationName: input.destination?.name ?? null,
        destinationAddress: input.destination?.address ?? null,
        destinationLat: input.destination?.lat ?? null,
        destinationLng: input.destination?.lng ?? null,
        distanceKm,
        subtotalAmount: subtotal,
        serviceFee,
        discountAmount,
        totalAmount,
        promoCode: appliedPromo,
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
        metadata,
      });

      logInfo('Order created', {
        orderId: order.id,
        orderCode: order.order_code,
        serviceType: order.service_type,
      });

      res.status(201).json({ order, payment });
    })
  );

  app.get(
    '/api/orders',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      if (auth.role === 'customer') {
        const orders = await repo.listOrdersForCustomer(auth.sub);
        res.json({ orders });
        return;
      }
      if (auth.role === 'driver') {
        const orders = await repo.listOrdersForDriver(auth.sub);
        res.json({ orders });
        return;
      }
      const orders = await repo.listAllOrders({ limit: 100 });
      res.json({ orders });
    })
  );

  app.get(
    '/api/orders/:id',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }
      if (!canAccessOrder(req.auth!, order)) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke order ini.' });
        return;
      }
      const [history, payment] = await Promise.all([
        repo.listOrderHistory(order.id),
        repo.getPaymentByOrderId(order.id),
      ]);
      res.json({ order, history, payment });
    })
  );

  // Fast polling endpoint for synchronized status across customer/driver/admin
  app.get(
    '/api/orders/:id/status',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }
      if (!canAccessOrder(req.auth!, order)) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke status order ini.' });
        return;
      }
      const history = await repo.listOrderHistory(order.id);
      res.json({
        id: order.id,
        order_code: order.order_code,
        status: order.status,
        driver_id: order.driver_id,
        updated_at: order.updated_at,
        history,
      });
    })
  );

  // Real-time Server-Sent Events stream per order
  app.get(
    '/api/orders/:id/stream',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }
      if (!canAccessOrder(req.auth!, order)) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke stream order ini.' });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      res.write(`event: status\ndata: ${JSON.stringify({ status: order.status, orderId: order.id })}\n\n`);

      const unsubscribe = hub.subscribe(order.id, res);
      req.on('close', () => {
        unsubscribe();
      });
    })
  );

  app.patch(
    '/api/orders/:id/status',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const parsed = updateOrderStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }
      if (!canAccessOrder(req.auth!, order)) {
        res.status(403).json({ error: 'Anda tidak memiliki akses untuk mengubah order ini.' });
        return;
      }

      const check = canRoleTransitionStatus(
        req.auth!.role,
        order.status,
        parsed.data.status,
        order.service_type
      );
      if (!check.allowed) {
        res.status(400).json({ error: check.reason || 'Perubahan status tidak diizinkan.' });
        return;
      }

      const updated = await repo.updateOrderStatus(
        order.id,
        parsed.data.status,
        req.auth!.sub,
        req.auth!.role,
        parsed.data.note
      );
      if (!updated) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }

      hub.publish(order.id, 'status', {
        orderId: updated.id,
        status: updated.status,
        updatedAt: updated.updated_at,
      });

      res.json({ order: updated });
    })
  );

  // --- 5. CHAT PER ORDER (participants + admin only) ---
  app.get(
    '/api/orders/:id/messages',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }
      if (!canAccessOrder(req.auth!, order)) {
        res.status(403).json({ error: 'Anda tidak dapat membaca chat order ini.' });
        return;
      }
      const messages = await repo.listChatMessages(order.id);
      res.json({ messages });
    })
  );

  app.post(
    '/api/orders/:id/messages',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const parsed = chatMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: 'Order tidak ditemukan.' });
        return;
      }
      if (!canAccessOrder(req.auth!, order)) {
        res.status(403).json({ error: 'Anda tidak dapat mengirim pesan pada order ini.' });
        return;
      }
      const msg = await repo.addChatMessage({
        orderId: order.id,
        senderId: req.auth!.sub,
        senderRole: req.auth!.role,
        body: parsed.data.body,
      });

      hub.publish(order.id, 'chat', msg);
      res.status(201).json({ message: msg });
    })
  );

  // --- 6. DRIVER ROUTES (role === 'driver' & approved) ---
  app.get(
    '/api/driver/profile',
    authMiddleware,
    requireRole('driver'),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth!.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      res.json({ driverProfile: gate.profile });
    })
  );

  app.patch(
    '/api/driver/status',
    authMiddleware,
    requireRole('driver'),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth!.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const parsed = driverStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const updated = await repo.updateDriverStatus(req.auth!.sub, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Profil driver tidak ditemukan.' });
        return;
      }
      res.json({ driverProfile: updated });
    })
  );

  app.get(
    '/api/driver/orders/available',
    authMiddleware,
    requireRole('driver'),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth!.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const profile = gate.profile;
      if (profile.status !== 'online') {
        res.json({
          orders: [],
          message: 'Aktifkan status Online untuk melihat order masuk.',
        });
        return;
      }
      const orders = await repo.listAvailableOrdersForDriver(profile.vehicle_type);
      res.json({ orders });
    })
  );

  app.post(
    '/api/driver/orders/:id/accept',
    authMiddleware,
    requireRole('driver'),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth!.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      const result = await repo.claimOrderAtomic(idCheck.data, req.auth!.sub);
      if (!result.ok) {
        const messageMap: Record<NonNullable<typeof result.reason>, [number, string]> = {
          not_found: [404, 'Order tidak ditemukan.'],
          already_claimed: [409, 'Order sudah diambil driver lain.'],
          wrong_status: [409, 'Order sudah tidak tersedia.'],
          wrong_vehicle: [403, 'Jenis kendaraan tidak sesuai dengan order ini.'],
          driver_unavailable: [400, 'Status driver harus Online sebelum menerima order.'],
        };
        const [statusCode, msg] = messageMap[result.reason || 'wrong_status'];
        res.status(statusCode).json({ error: msg });
        return;
      }

      hub.publish(result.order!.id, 'status', {
        orderId: result.order!.id,
        status: result.order!.status,
        driverId: result.order!.driver_id,
        updatedAt: result.order!.updated_at,
      });

      res.json({ order: result.order });
    })
  );

  app.post(
    '/api/driver/orders/:id/reject',
    authMiddleware,
    requireRole('driver'),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID order tidak valid.' });
        return;
      }
      // Rejection simply acknowledges this driver skipped the order; order stays open for others.
      res.json({ ok: true, orderId: idCheck.data, message: 'Order dilewati.' });
    })
  );

  // --- 7. ADMIN ROUTES (role === 'admin') ---
  app.get(
    '/api/admin/orders',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const rawService =
        typeof req.query.serviceType === 'string' ? req.query.serviceType : undefined;
      const rawStatus =
        typeof req.query.status === 'string' ? req.query.status : undefined;
      const orders = await repo.listAllOrders({
        serviceType: rawService as ServiceType | undefined,
        status: rawStatus as OrderStatus | undefined,
        limit: Math.min(200, Math.max(1, Number(req.query.limit) || 100)),
      });
      res.json({ orders });
    })
  );

  app.get(
    '/api/admin/drivers',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const city = typeof req.query.city === 'string' ? req.query.city : undefined;
      const status =
        req.query.status === 'online' ||
        req.query.status === 'offline' ||
        req.query.status === 'sibuk'
          ? req.query.status
          : undefined;
      const drivers = await repo.listDrivers({
        city,
        status,
        verificationStatus: 'approved',
      });
      res.json({ drivers });
    })
  );

  app.get(
    '/api/admin/driver-applicants',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const rawStatus =
        req.query.status === 'pending' || req.query.status === 'rejected'
          ? req.query.status
          : 'all';
      const applicants = await repo.listDriverApplicants(rawStatus);
      res.json({ applicants });
    })
  );

  app.get(
    '/api/admin/drivers/:userId/documents/:docType',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID pendaftar tidak valid.' });
        return;
      }
      const docCheck = driverDocTypeSchema.safeParse(req.params.docType);
      if (!docCheck.success) {
        res.status(400).json({ error: 'Jenis dokumen tidak valid.' });
        return;
      }
      const doc = await repo.getDriverDocument(idCheck.data, docCheck.data);
      if (!doc) {
        res.status(404).json({ error: 'Dokumen foto tidak ditemukan.' });
        return;
      }
      const ext =
        doc.mime_type === 'image/png'
          ? 'png'
          : doc.mime_type === 'image/webp'
            ? 'webp'
            : 'jpg';
      res.setHeader('Content-Type', doc.mime_type);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', `inline; filename="${doc.doc_type}.${ext}"`);
      res.send(doc.image_data);
    })
  );

  app.patch(
    '/api/admin/drivers/:userId/verify',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID pendaftar tidak valid.' });
        return;
      }
      const parsed = verifyDriverSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const driver = await repo.verifyDriver(
        idCheck.data,
        parsed.data.decision,
        actor.id,
        parsed.data.reason
      );
      if (!driver) {
        res.status(404).json({ error: 'Pendaftar driver tidak ditemukan.' });
        return;
      }
      logInfo('Admin verified driver applicant', {
        adminId: actor.id,
        driverId: idCheck.data,
        decision: parsed.data.decision,
      });
      res.json({ driver });
    })
  );

  app.patch(
    '/api/admin/drivers/:userId',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID driver tidak valid.' });
        return;
      }
      const parsed = adminDriverUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const driver = await repo.adminUpdateDriver(idCheck.data, parsed.data);
      if (!driver) {
        res.status(404).json({ error: 'Driver tidak ditemukan.' });
        return;
      }
      res.json({ driverProfile: driver });
    })
  );

  app.delete(
    '/api/admin/drivers/:userId',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID driver tidak valid.' });
        return;
      }
      const deleted = await repo.deleteDriver(idCheck.data);
      if (!deleted) {
        res.status(404).json({ error: 'Driver tidak ditemukan.' });
        return;
      }
      logInfo('Admin deleted driver', { adminId: actor.id, driverId: idCheck.data });
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/admin/products',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const products = await repo.listProducts({ includeInactive: true });
      res.json({ products });
    })
  );

  app.post(
    '/api/admin/products',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const parsed = upsertProductSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const product = await repo.upsertProduct({
        ...parsed.data,
        description: parsed.data.description || '',
      });
      res.status(201).json({ product });
    })
  );

  app.put(
    '/api/admin/products/:id',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID produk tidak valid.' });
        return;
      }
      const parsed = upsertProductSchema.safeParse({ ...req.body, id: idCheck.data });
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const product = await repo.upsertProduct({
        ...parsed.data,
        id: idCheck.data,
        description: parsed.data.description || '',
      });
      res.json({ product });
    })
  );

  app.delete(
    '/api/admin/products/:id',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID produk tidak valid.' });
        return;
      }
      const deleted = await repo.deleteProduct(idCheck.data);
      if (!deleted) {
        res.status(404).json({ error: 'Produk tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/admin/promos',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const promos = await repo.listPromos({ includeInactive: true });
      res.json({ promos });
    })
  );

  app.post(
    '/api/admin/promos',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const parsed = upsertPromoSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const promo = await repo.upsertPromo(parsed.data);
      res.status(201).json({ promo });
    })
  );

  app.put(
    '/api/admin/promos/:id',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID promo tidak valid.' });
        return;
      }
      const parsed = upsertPromoSchema.safeParse({ ...req.body, id: idCheck.data });
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const promo = await repo.upsertPromo({ ...parsed.data, id: idCheck.data });
      res.json({ promo });
    })
  );

  app.delete(
    '/api/admin/promos/:id',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID promo tidak valid.' });
        return;
      }
      const deleted = await repo.deletePromo(idCheck.data);
      if (!deleted) {
        res.status(404).json({ error: 'Promo tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/admin/tariffs',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const tariffs = await repo.listTariffs();
      res.json({ tariffs });
    })
  );

  app.put(
    '/api/admin/tariffs',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const parsed = upsertTariffSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const tariff = await repo.upsertTariff(parsed.data);
      res.json({ tariff });
    })
  );

  // --- TIM ADMIN NYATA (Database-backed admin management) ---
  app.get(
    '/api/admin/team',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth!.sub);
      if (!actor || actor.role !== 'admin' || !actor.is_active) {
        res.status(403).json({ error: 'Akses admin tidak aktif.' });
        return;
      }
      const admins = await repo.listAdmins();
      res.json({ admins: admins.map(toPublicAdminUser) });
    })
  );

  app.post(
    '/api/admin/team',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth!.sub);
      if (!actor || actor.role !== 'admin' || !actor.is_active) {
        res.status(403).json({ error: 'Akses admin tidak aktif.' });
        return;
      }

      const parsed = createAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const data = parsed.data;
      const existing = await repo.findUserByEmail(data.email);
      if (existing) {
        res.status(409).json({
          error: 'Email sudah terdaftar di sistem. Gunakan email admin lain yang unik.',
        });
        return;
      }

      const passwordHash = await hashPassword(data.password);
      const { user } = await repo.createUser({
        email: data.email,
        fullName: data.fullName,
        passwordHash,
        role: 'admin',
        adminRole: data.adminRole,
      });

      logInfo('Admin team member added', {
        createdBy: actor.id,
        newAdminId: user.id,
        adminRole: user.admin_role,
      });

      res.status(201).json({ admin: toPublicAdminUser(user) });
    })
  );

  app.patch(
    '/api/admin/team/:id',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth!.sub);
      if (!actor || actor.role !== 'admin' || !actor.is_active) {
        res.status(403).json({ error: 'Akses admin tidak aktif.' });
        return;
      }

      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID admin tidak valid.' });
        return;
      }

      const parsed = updateAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const target = await repo.findUserById(idCheck.data);
      if (!target || target.role !== 'admin') {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }

      if (target.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) {
        res.status(403).json({
          error: `Admin utama (${PRIMARY_SUPER_ADMIN_EMAIL}) tetap Super Admin dan tidak boleh diubah perannya atau dinonaktifkan.`,
        });
        return;
      }

      const updated = await repo.updateAdminMember(target.id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }
      res.json({ admin: toPublicAdminUser(updated) });
    })
  );

  app.delete(
    '/api/admin/team/:id',
    authMiddleware,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth!.sub);
      if (!actor || actor.role !== 'admin' || !actor.is_active) {
        res.status(403).json({ error: 'Akses admin tidak aktif.' });
        return;
      }

      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: 'ID admin tidak valid.' });
        return;
      }

      const target = await repo.findUserById(idCheck.data);
      if (!target || target.role !== 'admin') {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }

      if (target.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) {
        res.status(403).json({
          error: `Admin utama (${PRIMARY_SUPER_ADMIN_EMAIL}) tidak dapat dihapus.`,
        });
        return;
      }

      if (target.id === actor.id) {
        res.status(400).json({
          error: 'Anda tidak dapat menghapus akun admin yang sedang dipakai login.',
        });
        return;
      }

      const deleted = await repo.deleteAdminMember(target.id);
      if (!deleted) {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }

      logInfo('Admin team member removed', { removedBy: actor.id, removedAdminId: target.id });
      res.json({ ok: true });
    })
  );

  // Unknown /api/* routes always return 404 JSON in Bahasa Indonesia
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  });

  // Serve built frontend static assets (single-service Railway deployment: web + API)
  if (hasWebDist) {
    app.use(
      express.static(resolvedStaticDir, {
        index: false,
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
  }

  // Root & SPA fallback for non-API GET/HEAD routes
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      next();
      return;
    }

    if (hasWebDist) {
      if (req.path !== '/' && STATIC_ASSET_EXT_RE.test(req.path)) {
        res.status(404).json({ error: 'File statis tidak ditemukan.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
      return;
    }

    // Friendly fallback if backend runs standalone before frontend build exists
    if (req.path === '/') {
      res.status(200).json({
        status: 'ok',
        nama: 'KamOjek',
        versi: config.appVersion || '1.0.0',
        database: databaseConfigured === false ? 'belum_terhubung' : 'terhubung',
        pesan: 'Server KamOjek aktif. Jalankan build web (npm run build) untuk menampilkan antarmuka.',
        health: '/health',
        apiHealth: '/api/health',
        waktu: new Date().toISOString(),
      });
      return;
    }

    next();
  });

  // 404 fallback for unmatched routes/methods
  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  });

  // Consistent error handler (never leaks stack traces or DB secrets)
  app.use((err: Error & { code?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message === 'Origin tidak diizinkan oleh CORS.') {
      res.status(403).json({ error: err.message });
      return;
    }
    if (err.code === '23505') {
      res.status(409).json({ error: 'Data sudah terdaftar.' });
      return;
    }
    logError('Unhandled API error', { message: err.message, code: err.code });
    res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
  });

  return app;
}
