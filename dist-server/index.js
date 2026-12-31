// server/index.ts
import fs2 from "fs";
import path2 from "path";

// server/app.ts
import cors from "cors";
import express from "express";
import fs from "fs";
import helmet from "helmet";
import path from "path";

// server/auth.ts
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
var BCRYPT_ROUNDS = 10;
async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}
function signAuthToken(payload, config) {
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: config.jwtExpiresIn
  });
}
function requireAuth(config) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      res.status(401).json({ error: "Autentikasi diperlukan. Silakan masuk terlebih dahulu." });
      return;
    }
    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      res.status(401).json({ error: "Token tidak ditemukan." });
      return;
    }
    try {
      const decoded = jwt.verify(token, config.jwtSecret, {
        algorithms: ["HS256"]
      });
      if (!decoded?.sub || !decoded?.role) {
        res.status(401).json({ error: "Token tidak valid." });
        return;
      }
      req.auth = decoded;
      next();
    } catch {
      res.status(401).json({ error: "Sesi login telah berakhir atau token tidak valid." });
    }
  };
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) {
      res.status(401).json({ error: "Autentikasi diperlukan." });
      return;
    }
    if (!roles.includes(req.auth.role)) {
      res.status(403).json({ error: "Anda tidak memiliki akses ke fitur ini." });
      return;
    }
    next();
  };
}

// server/config.ts
import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();
var EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString("hex");
function loadConfig() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const rawOrigins = process.env.CORS_ORIGIN || "http://localhost:3000,http://127.0.0.1:3000";
  const corsOrigins = rawOrigins.split(",").map((o) => o.trim()).filter((o) => o.length > 0 && o !== "*");
  const railwayDomain = (process.env.RAILWAY_PUBLIC_DOMAIN || "").trim();
  if (railwayDomain) {
    const railwayOrigin = railwayDomain.startsWith("http") ? railwayDomain : `https://${railwayDomain}`;
    if (!corsOrigins.includes(railwayOrigin)) {
      corsOrigins.push(railwayOrigin);
    }
  }
  const databaseUrl = (process.env.DATABASE_URL || "").trim();
  const envJwtSecret = (process.env.JWT_SECRET || "").trim();
  const isProd = nodeEnv === "production";
  if (isProd && envJwtSecret && envJwtSecret.length < 32) {
    throw new Error(
      "JWT_SECRET wajib diisi minimal 32 karakter pada mode production."
    );
  }
  if (isProd && databaseUrl && envJwtSecret.length < 32) {
    throw new Error(
      "JWT_SECRET wajib diisi minimal 32 karakter saat DATABASE_URL aktif pada mode production."
    );
  }
  return {
    port: Math.max(1, Number(process.env.PORT) || 4e3),
    host: (process.env.HOST || "0.0.0.0").trim() || "0.0.0.0",
    nodeEnv,
    appVersion: (process.env.npm_package_version || "1.0.0").trim() || "1.0.0",
    databaseUrl,
    jwtSecret: envJwtSecret || EPHEMERAL_DEV_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "12h",
    corsOrigins,
    usingEphemeralJwtSecret: !envJwtSecret
  };
}
var REDACTED_KEYS = /* @__PURE__ */ new Set([
  "password",
  "password_hash",
  "passwordHash",
  "authorization",
  "token",
  "jwt",
  "secret",
  "jwt_secret",
  "database_url",
  "api_key",
  "apikey"
]);
function sanitizeForLog(value) {
  if (value === null || value === void 0) return value;
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sanitizeForLog);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
    } else if (typeof v === "object" && v !== null) {
      out[k] = sanitizeForLog(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}
function logInfo(message, meta) {
  const payload = {
    level: "info",
    time: (/* @__PURE__ */ new Date()).toISOString(),
    message,
    ...meta ? { meta: sanitizeForLog(meta) } : {}
  };
  console.log(JSON.stringify(payload));
}
function logError(message, meta) {
  const payload = {
    level: "error",
    time: (/* @__PURE__ */ new Date()).toISOString(),
    message,
    ...meta ? { meta: sanitizeForLog(meta) } : {}
  };
  console.error(JSON.stringify(payload));
}

// server/domain.ts
import crypto2 from "crypto";
var ALLOWED_STATUS_TRANSITIONS = {
  baru: ["diterima", "dibatalkan"],
  diterima: ["menuju_jemput", "berjalan", "dibatalkan"],
  menuju_jemput: ["berjalan", "dibatalkan"],
  berjalan: ["selesai", "dibatalkan"],
  selesai: [],
  dibatalkan: []
};
function canTransitionStatus(from, to) {
  if (from === to) return false;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}
function canRoleTransitionStatus(role, from, to, serviceType) {
  if (!canTransitionStatus(from, to)) {
    return {
      allowed: false,
      reason: `Transisi status dari "${from}" ke "${to}" tidak valid.`
    };
  }
  if (role === "admin") {
    return { allowed: true };
  }
  if (role === "customer") {
    if (to === "dibatalkan" && (from === "baru" || from === "diterima")) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "Customer hanya dapat membatalkan pesanan saat status baru atau diterima."
    };
  }
  if (serviceType === "desain" || serviceType === "jasa" || serviceType === "ebook") {
    return {
      allowed: false,
      reason: "Pesanan desain/jasa/ebook hanya dapat diproses oleh admin."
    };
  }
  if (to === "dibatalkan" && from !== "selesai") {
    return { allowed: true };
  }
  if (to === "menuju_jemput" || to === "berjalan" || to === "selesai") {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: "Peran driver tidak diizinkan melakukan perubahan status ini."
  };
}
function sanitizePlainText(input) {
  return input.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}
function generateOrderCode(serviceType) {
  const prefixMap = {
    motor: "KMM",
    mobil: "KMC",
    kurir: "KMK",
    food: "KMF",
    desain: "KMD",
    jasa: "KMJ",
    ebook: "KME"
  };
  const rand = crypto2.randomBytes(3).toString("hex").toUpperCase();
  return `${prefixMap[serviceType]}-${rand}`;
}
function haversineKm(a, b) {
  const R = 6371;
  const toRad = (deg) => deg * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
function calculateRideFareFromTariff(tariff, distanceKm, extraAmount = 0) {
  const safeDistance = Math.max(0.5, Number(distanceKm.toFixed(2)));
  const raw = tariff.base_fare + safeDistance * tariff.per_km_rate + Math.max(0, extraAmount);
  const rounded = Math.round(raw / 100) * 100;
  const subtotal = Math.max(tariff.min_fare, rounded);
  const serviceFee = Math.max(0, Number(tariff.service_fee || 0));
  return {
    distanceKm: safeDistance,
    subtotal,
    serviceFee,
    totalBeforeDiscount: subtotal + serviceFee
  };
}
function calculateDiscount(baseAmount, discountPercent, maxDiscount) {
  if (baseAmount <= 0 || discountPercent <= 0) return 0;
  const raw = Math.round(baseAmount * discountPercent / 100);
  if (maxDiscount !== null && maxDiscount >= 0) {
    return Math.min(raw, Math.round(maxDiscount), baseAmount);
  }
  return Math.min(raw, baseAmount);
}

// server/rateLimit.ts
function createRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const cutoff = now - options.windowMs;
    const entry = buckets.get(key) || { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
    if (entry.timestamps.length >= options.maxRequests) {
      res.status(429).json({ error: options.message });
      return;
    }
    entry.timestamps.push(now);
    buckets.set(key, entry);
    if (buckets.size > 5e3) {
      for (const [k, v] of buckets.entries()) {
        if (v.timestamps.every((t) => t <= cutoff)) {
          buckets.delete(k);
        }
      }
    }
    next();
  };
}

// server/sse.ts
var OrderEventHub = class {
  constructor() {
    this.channels = /* @__PURE__ */ new Map();
  }
  subscribe(orderId, res) {
    let set = this.channels.get(orderId);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.channels.set(orderId, set);
    }
    set.add(res);
    return () => {
      const current = this.channels.get(orderId);
      if (!current) return;
      current.delete(res);
      if (current.size === 0) {
        this.channels.delete(orderId);
      }
    };
  }
  publish(orderId, event, data) {
    const clients = this.channels.get(orderId);
    if (!clients || clients.size === 0) return;
    const payload = `event: ${event}
data: ${JSON.stringify(data)}

`;
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  }
};

// server/types.ts
var PRIMARY_SUPER_ADMIN_EMAIL = "alkencanistore@gmail.com";
function toPublicUser(u) {
  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    full_name: u.full_name,
    role: u.role,
    admin_role: u.role === "admin" ? u.admin_role || "Super Admin" : u.admin_role ?? null,
    is_active: u.is_active,
    created_at: u.created_at
  };
}
function toPublicAdminUser(u) {
  const isPrimary = u.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    role: "admin",
    admin_role: isPrimary ? "Super Admin" : u.admin_role || "Admin Operasional",
    is_active: u.is_active,
    is_primary_super_admin: isPrimary,
    created_at: u.created_at
  };
}

// server/validation.ts
import { z } from "zod";
var latSchema = z.number({ message: "Latitude harus berupa angka." }).finite("Latitude tidak valid.").min(-11.5, "Latitude berada di luar wilayah Indonesia.").max(6.5, "Latitude berada di luar wilayah Indonesia.");
var lngSchema = z.number({ message: "Longitude harus berupa angka." }).finite("Longitude tidak valid.").min(94.5, "Longitude berada di luar wilayah Indonesia.").max(141.5, "Longitude berada di luar wilayah Indonesia.");
var uuidSchema = z.string().uuid("Format ID tidak valid.");
var safeString = (min, max, label) => z.string({ message: `${label} wajib diisi.` }).transform((v) => sanitizePlainText(v)).refine((v) => v.length >= min, `${label} minimal ${min} karakter.`).refine((v) => v.length <= max, `${label} maksimal ${max} karakter.`);
var optionalSafeString = (max) => z.string().transform((v) => sanitizePlainText(v)).refine((v) => v.length <= max, `Teks maksimal ${max} karakter.`).optional();
var registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(120),
  password: z.string().min(8, "Password minimal 8 karakter.").max(100, "Password maksimal 100 karakter."),
  fullName: safeString(2, 80, "Nama lengkap"),
  phone: optionalSafeString(24),
  role: z.enum(["customer", "driver"]).default("customer"),
  // Required when role === 'driver'
  vehicleType: z.enum(["motor", "mobil", "kurir"]).optional(),
  vehicleModel: optionalSafeString(60),
  plateNumber: optionalSafeString(20),
  city: optionalSafeString(60)
}).superRefine((data, ctx) => {
  if (data.role === "driver") {
    if (!data.vehicleType) {
      ctx.addIssue({
        code: "custom",
        path: ["vehicleType"],
        message: "Jenis kendaraan (motor, mobil, atau kurir) wajib diisi untuk driver."
      });
    }
    if (!data.vehicleModel) {
      ctx.addIssue({
        code: "custom",
        path: ["vehicleModel"],
        message: "Model kendaraan wajib diisi untuk driver."
      });
    }
    if (!data.plateNumber) {
      ctx.addIssue({
        code: "custom",
        path: ["plateNumber"],
        message: "Nomor plat kendaraan wajib diisi untuk driver."
      });
    }
  }
});
var DRIVER_DOC_TYPES = [
  "ktp",
  "sim",
  "stnk",
  "skck",
  "profil"
];
var DRIVER_DOC_LABELS = {
  ktp: "Foto KTP",
  sim: "Foto SIM",
  stnk: "Foto STNK",
  skck: "Foto SKCK",
  profil: "Foto Profil"
};
var driverDocTypeSchema = z.enum(["ktp", "sim", "stnk", "skck", "profil"]);
var documentInputItemSchema = z.object({
  dataUrl: z.string().min(32, "File foto dokumen wajib diupload.").max(32e5, "Ukuran foto terlalu besar (maksimal 2 MB)."),
  fileName: optionalSafeString(120)
});
var driverRegisterSchema = z.object({
  fullName: safeString(2, 80, "Nama lengkap"),
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(120),
  phone: safeString(8, 24, "Nomor HP"),
  password: z.string({ message: "Kata sandi wajib diisi." }).min(8, "Kata sandi minimal 8 karakter.").max(100, "Kata sandi maksimal 100 karakter."),
  vehicleType: z.enum(["motor", "mobil", "kurir"], {
    message: "Pilih layanan Motor, Mobil, atau Kurir."
  }),
  vehicleModel: safeString(2, 60, "Model kendaraan"),
  plateNumber: safeString(3, 20, "Nomor plat"),
  city: safeString(2, 60, "Kota operasi"),
  documents: z.object({
    ktp: documentInputItemSchema,
    sim: documentInputItemSchema,
    stnk: documentInputItemSchema,
    skck: documentInputItemSchema,
    profil: documentInputItemSchema
  })
});
var MAX_DRIVER_IMAGE_BYTES = 2 * 1024 * 1024;
function parseValidatedDriverImage(rawDataUrl, docLabel) {
  const trimmed = rawDataUrl.trim();
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) {
    return {
      error: `${docLabel}: format foto wajib JPG/JPEG, PNG, atau WebP yang valid.`
    };
  }
  const declaredMime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const base64Clean = match[2].replace(/\s+/g, "");
  let buffer;
  try {
    buffer = Buffer.from(base64Clean, "base64");
  } catch {
    return { error: `${docLabel}: data gambar tidak valid.` };
  }
  if (buffer.length < 64) {
    return { error: `${docLabel}: ukuran foto terlalu kecil atau rusak.` };
  }
  if (buffer.length > MAX_DRIVER_IMAGE_BYTES) {
    return { error: `${docLabel}: ukuran foto maksimal 2 MB.` };
  }
  const isJpeg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  const isPng = buffer[0] === 137 && buffer[1] === 80 && buffer[2] === 78 && buffer[3] === 71 && buffer[4] === 13 && buffer[5] === 10 && buffer[6] === 26 && buffer[7] === 10;
  const isWebp = buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (isJpeg) return { mimeType: "image/jpeg", buffer };
  if (isPng) return { mimeType: "image/png", buffer };
  if (isWebp) return { mimeType: "image/webp", buffer };
  void declaredMime;
  return {
    error: `${docLabel}: isi file bukan gambar JPEG, PNG, atau WebP asli.`
  };
}
var verifyDriverSchema = z.object({
  decision: z.enum(["approved", "rejected"], {
    message: "Keputusan verifikasi harus approved atau rejected."
  }),
  reason: optionalSafeString(240)
});
var loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(120),
  password: z.string().min(1, "Password wajib diisi.").max(100)
});
var createOrderSchema = z.object({
  serviceType: z.enum(["motor", "mobil", "kurir", "food", "desain", "jasa", "ebook"]),
  regionCode: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,40}$/, "Kode wilayah tidak valid.").default("default"),
  paymentMethod: z.enum(["tunai", "qris", "saldo", "transfer"]).default("tunai"),
  pickup: z.object({
    name: safeString(1, 120, "Nama titik jemput"),
    address: safeString(1, 220, "Alamat jemput"),
    lat: latSchema,
    lng: lngSchema
  }).optional(),
  destination: z.object({
    name: safeString(1, 120, "Nama tujuan"),
    address: safeString(1, 220, "Alamat tujuan"),
    lat: latSchema,
    lng: lngSchema
  }).optional(),
  productId: z.string().uuid("Format productId tidak valid.").optional(),
  promoCode: z.string().trim().toUpperCase().max(32).optional(),
  // Note: server recomputes all ride/product fares and NEVER trusts client-supplied total.
  // Food item quantities reference server-computed subtotal validation.
  foodItems: z.array(
    z.object({
      name: safeString(1, 80, "Nama menu"),
      unitPrice: z.number().finite().min(1e3).max(5e6),
      quantity: z.number().int().min(1).max(50)
    })
  ).max(30).optional(),
  parcelSize: z.enum(["S", "M", "L"]).optional(),
  notes: optionalSafeString(400)
}).superRefine((data, ctx) => {
  const needsRoute = data.serviceType === "motor" || data.serviceType === "mobil" || data.serviceType === "kurir" || data.serviceType === "food";
  if (needsRoute) {
    if (!data.pickup) {
      ctx.addIssue({
        code: "custom",
        path: ["pickup"],
        message: "Titik jemput wajib diisi untuk layanan ini."
      });
    }
    if (!data.destination) {
      ctx.addIssue({
        code: "custom",
        path: ["destination"],
        message: "Titik tujuan wajib diisi untuk layanan ini."
      });
    }
  }
  if (data.serviceType === "desain" || data.serviceType === "jasa" || data.serviceType === "ebook") {
    if (!data.productId) {
      ctx.addIssue({
        code: "custom",
        path: ["productId"],
        message: "ID produk wajib diisi untuk pesanan desain/jasa/ebook."
      });
    }
  }
  if (data.serviceType === "food" && (!data.foodItems || data.foodItems.length === 0)) {
    ctx.addIssue({
      code: "custom",
      path: ["foodItems"],
      message: "Keranjang makanan minimal berisi 1 item."
    });
  }
});
var updateOrderStatusSchema = z.object({
  status: z.enum([
    "baru",
    "diterima",
    "menuju_jemput",
    "berjalan",
    "selesai",
    "dibatalkan"
  ]),
  note: optionalSafeString(250)
});
var driverStatusSchema = z.object({
  status: z.enum(["online", "offline", "sibuk"]),
  lat: latSchema.optional(),
  lng: lngSchema.optional(),
  city: optionalSafeString(60)
});
var chatMessageSchema = z.object({
  body: safeString(1, 1e3, "Pesan chat")
});
var upsertProductSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,80}$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung.").optional(),
  productType: z.enum(["desain", "jasa", "ebook"]),
  category: safeString(2, 40, "Kategori"),
  title: safeString(3, 120, "Judul"),
  description: optionalSafeString(600).default(""),
  price: z.number().finite().min(0, "Harga minimal Rp0.").max(1e8),
  priceMax: z.number().finite().min(0).max(1e8).nullable().optional(),
  fileFormat: optionalSafeString(60),
  pageCount: z.number().int().min(1).max(5e3).nullable().optional(),
  estimatedDays: optionalSafeString(40),
  isSample: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true)
});
var upsertPromoSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "Kode promo harus 3-32 karakter huruf besar/angka."),
  title: safeString(3, 120, "Judul promo"),
  discountPercent: z.number().finite().min(0).max(100),
  maxDiscount: z.number().finite().min(0).max(1e7).nullable().optional(),
  minOrderAmount: z.number().finite().min(0).max(1e8).default(0),
  serviceScope: z.enum(["semua", "motor", "mobil", "kurir", "food", "desain", "jasa", "ebook"]).default("semua"),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal berlaku harus YYYY-MM-DD."),
  isActive: z.boolean().optional().default(true)
});
var upsertTariffSchema = z.object({
  regionCode: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,40}$/, "Kode wilayah tidak valid."),
  regionName: safeString(2, 80, "Nama wilayah"),
  serviceType: z.enum(["motor", "mobil", "kurir", "food"]),
  baseFare: z.number().finite().min(0).max(5e6),
  perKmRate: z.number().finite().min(0).max(5e5),
  minFare: z.number().finite().min(0).max(5e6),
  serviceFee: z.number().finite().min(0).max(5e5).default(0),
  isActive: z.boolean().optional().default(true)
});
var adminDriverUpdateSchema = z.object({
  status: z.enum(["online", "offline", "sibuk"]).optional(),
  verifiedByAdmin: z.boolean().optional(),
  city: optionalSafeString(60),
  vehicleModel: optionalSafeString(60),
  ratingOverride: z.number().finite().min(1).max(5).nullable().optional()
});
var ADMIN_ROLE_OPTIONS = [
  "Super Admin",
  "Admin Operasional",
  "Admin Keuangan",
  "Admin Support"
];
var createAdminSchema = z.object({
  fullName: safeString(2, 80, "Nama admin"),
  email: z.string().trim().toLowerCase().email("Format email admin tidak valid.").max(120),
  password: z.string({ message: "Kata sandi wajib diisi." }).min(8, "Kata sandi minimal 8 karakter.").max(100, "Kata sandi maksimal 100 karakter."),
  adminRole: z.enum(ADMIN_ROLE_OPTIONS, {
    message: "Peran admin tidak valid."
  })
});
var updateAdminSchema = z.object({
  adminRole: z.enum(ADMIN_ROLE_OPTIONS, {
    message: "Peran admin tidak valid."
  }).optional(),
  isActive: z.boolean().optional()
}).refine((v) => v.adminRole !== void 0 || v.isActive !== void 0, {
  message: "Minimal satu perubahan (peran atau status aktif) harus dikirim."
});

// server/app.ts
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function formatZodError(err) {
  const first = err.issues[0];
  return first?.message || "Input tidak valid.";
}
var PARCEL_EXTRA = {
  S: 0,
  M: 3e3,
  L: 7e3
};
var STATIC_ASSET_EXT_RE = /\.(?:js|mjs|cjs|css|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|map|json|webmanifest|txt|xml)$/i;
function createApp({
  config,
  repo,
  storageMode,
  databaseConfigured,
  staticDir
}) {
  const app = express();
  const hub = new OrderEventHub();
  const authMiddleware = requireAuth(config);
  const resolvedStaticDir = path.resolve(staticDir || path.join(process.cwd(), "dist"));
  const indexHtmlPath = path.join(resolvedStaticDir, "index.html");
  const hasWebDist = fs.existsSync(indexHtmlPath);
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          connectSrc: [
            "'self'",
            "https://nominatim.openstreetmap.org",
            "https://router.project-osrm.org",
            "https://server.arcgisonline.com",
            "https://services.arcgisonline.com",
            ...config.corsOrigins
          ],
          frameAncestors: ["'self'"]
        }
      }
    })
  );
  app.use(
    cors((req, callback) => {
      const origin = req.header("origin");
      const host = req.header("x-forwarded-host") || req.header("host") || "";
      let isSameOrigin = false;
      if (origin && host) {
        try {
          isSameOrigin = new URL(origin).host.toLowerCase() === host.toLowerCase();
        } catch {
          isSameOrigin = false;
        }
      }
      const allowed = !origin || isSameOrigin || config.corsOrigins.includes(origin);
      callback(allowed ? null : new Error("Origin tidak diizinkan oleh CORS."), {
        origin: allowed ? origin || true : false,
        credentials: false,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
      });
    })
  );
  const defaultJsonParser = express.json({ limit: "256kb" });
  const driverRegisterJsonParser = express.json({ limit: "14mb" });
  app.use((req, res, next) => {
    if (req.path === "/api/driver/register") {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });
  const authRateLimit = createRateLimiter({
    windowMs: 15 * 60 * 1e3,
    maxRequests: 30,
    message: "Terlalu banyak percobaan login/registrasi. Coba lagi beberapa menit lagi."
  });
  const orderRateLimit = createRateLimiter({
    windowMs: 60 * 1e3,
    maxRequests: 20,
    message: "Terlalu banyak permintaan order dalam waktu singkat. Coba sebentar lagi."
  });
  const canAccessOrder = (auth, order) => {
    if (auth.role === "admin") return true;
    if (auth.role === "customer" && order.customer_id === auth.sub) return true;
    if (auth.role === "driver" && order.driver_id === auth.sub) return true;
    return false;
  };
  const ensureActiveAdmin = async (req, res) => {
    const actor = await repo.findUserById(req.auth.sub);
    if (!actor || actor.role !== "admin" || !actor.is_active) {
      res.status(403).json({ error: "Akses admin tidak aktif." });
      return null;
    }
    return actor;
  };
  const checkApprovedDriver = async (userId) => {
    const profile = await repo.getDriverProfile(userId);
    if (!profile) {
      return {
        ok: false,
        status: 403,
        error: "Profil driver tidak ditemukan."
      };
    }
    if (profile.verification_status === "pending") {
      return {
        ok: false,
        status: 403,
        error: "Pendaftaran driver Anda masih menunggu verifikasi Admin. Anda baru dapat masuk setelah disetujui."
      };
    }
    if (profile.verification_status === "rejected") {
      const reasonSuffix = profile.rejection_reason ? ` Alasan: ${profile.rejection_reason}` : "";
      return {
        ok: false,
        status: 403,
        error: `Pendaftaran driver Anda ditolak oleh Admin.${reasonSuffix}`
      };
    }
    return { ok: true, profile };
  };
  const buildHealthHandler = (strictDbStatus) => asyncHandler(async (_req, res) => {
    const dbNotConfigured = databaseConfigured === false;
    const nowIso2 = (/* @__PURE__ */ new Date()).toISOString();
    if (dbNotConfigured) {
      res.status(200).json({
        status: "ok",
        nama: "KamOjek",
        service: "kamojek-api",
        versi: config.appVersion || "1.0.0",
        storageMode,
        database: "belum_terhubung",
        databaseConnected: false,
        mode: "simulasi",
        webAvailable: hasWebDist,
        waktu: nowIso2,
        timestamp: nowIso2
      });
      return;
    }
    const dbOk = await repo.ping();
    const httpStatus = dbOk || !strictDbStatus ? 200 : 503;
    res.status(httpStatus).json({
      status: dbOk ? "ok" : "degraded",
      nama: "KamOjek",
      service: "kamojek-api",
      versi: config.appVersion || "1.0.0",
      storageMode,
      database: dbOk ? "terhubung" : "terputus",
      databaseConnected: dbOk,
      mode: storageMode === "postgres" ? "production" : "memory",
      webAvailable: hasWebDist,
      waktu: nowIso2,
      timestamp: nowIso2
    });
  });
  app.get("/health", buildHealthHandler(true));
  app.get("/api/health", buildHealthHandler(true));
  app.get(
    "/api/tariffs",
    asyncHandler(async (req, res) => {
      const region = typeof req.query.region === "string" ? req.query.region : void 0;
      const items = await repo.listTariffs(region);
      res.json({ tariffs: items.filter((t) => t.is_active) });
    })
  );
  app.get(
    "/api/products",
    asyncHandler(async (req, res) => {
      const rawType = typeof req.query.type === "string" ? req.query.type : void 0;
      const productType = rawType === "desain" || rawType === "jasa" || rawType === "ebook" ? rawType : void 0;
      const items = await repo.listProducts({ productType, includeInactive: false });
      res.json({ products: items });
    })
  );
  app.get(
    "/api/promos",
    asyncHandler(async (_req, res) => {
      const items = await repo.listPromos({ includeInactive: false });
      res.json({ promos: items });
    })
  );
  app.post(
    "/api/driver/register",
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
          error: "Email sudah terdaftar. Gunakan email lain atau tunggu verifikasi Admin."
        });
        return;
      }
      const parsedDocs = [];
      for (const docType of DRIVER_DOC_TYPES) {
        const rawDoc = data.documents[docType];
        const label = DRIVER_DOC_LABELS[docType];
        const check = parseValidatedDriverImage(rawDoc.dataUrl, label);
        if ("error" in check) {
          res.status(400).json({ error: check.error });
          return;
        }
        parsedDocs.push({
          docType,
          mimeType: check.mimeType,
          fileName: rawDoc.fileName || `${docType}.${check.mimeType === "image/png" ? "png" : check.mimeType === "image/webp" ? "webp" : "jpg"}`,
          imageData: check.buffer
        });
      }
      const passwordHash = await hashPassword(data.password);
      try {
        const { user, driverProfile } = await repo.createUser({
          email: data.email,
          phone: data.phone,
          fullName: data.fullName,
          passwordHash,
          role: "driver",
          driverProfile: {
            vehicleType: data.vehicleType,
            vehicleModel: data.vehicleModel,
            plateNumber: data.plateNumber,
            city: data.city,
            verificationStatus: "pending"
          },
          driverDocuments: parsedDocs
        });
        logInfo("Driver applicant registered (pending admin verification)", {
          userId: user.id,
          vehicleType: data.vehicleType,
          city: data.city
        });
        res.status(201).json({
          pendingVerification: true,
          message: "Pendaftaran berhasil dikirim dan menunggu persetujuan Admin. Anda dapat login ke Mode Driver/Kurir setelah akun disetujui.",
          applicant: {
            user_id: user.id,
            full_name: user.full_name,
            email: user.email,
            phone: user.phone,
            vehicle_type: driverProfile?.vehicle_type || data.vehicleType,
            vehicle_model: driverProfile?.vehicle_model || data.vehicleModel,
            plate_number: driverProfile?.plate_number || data.plateNumber.toUpperCase(),
            city: driverProfile?.city || data.city,
            verification_status: "pending",
            documents: DRIVER_DOC_TYPES,
            created_at: user.created_at
          }
        });
      } catch (err) {
        const pgErr = err;
        if (pgErr?.code === "23505") {
          res.status(409).json({
            error: "Email atau nomor plat kendaraan sudah terdaftar di sistem."
          });
          return;
        }
        throw err;
      }
    })
  );
  app.post(
    "/api/driver/login",
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user || user.role !== "driver") {
        res.status(401).json({ error: "Email atau kata sandi driver salah." });
        return;
      }
      if (!user.is_active) {
        res.status(403).json({ error: "Akun driver ini sedang dinonaktifkan oleh Admin." });
        return;
      }
      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: "Email atau kata sandi driver salah." });
        return;
      }
      const gate = await checkApprovedDriver(user.id);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const token = signAuthToken(
        { sub: user.id, role: "driver", email: user.email },
        config
      );
      res.json({
        token,
        user: toPublicUser(user),
        driverProfile: gate.profile
      });
    })
  );
  app.post(
    "/api/auth/register",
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
        res.status(409).json({ error: "Email sudah terdaftar. Silakan masuk." });
        return;
      }
      const passwordHash = await hashPassword(data.password);
      const { user, driverProfile } = await repo.createUser({
        email: data.email,
        phone: data.phone,
        fullName: data.fullName,
        passwordHash,
        role: data.role,
        driverProfile: data.role === "driver" && data.vehicleType && data.vehicleModel && data.plateNumber ? {
          vehicleType: data.vehicleType,
          vehicleModel: data.vehicleModel,
          plateNumber: data.plateNumber,
          city: data.city || "Jakarta",
          verificationStatus: "pending"
        } : void 0
      });
      if (user.role === "driver") {
        logInfo("Driver registered pending approval", { userId: user.id });
        res.status(201).json({
          pendingVerification: true,
          token: null,
          user: toPublicUser(user),
          driverProfile: driverProfile || null,
          message: "Pendaftaran driver menunggu persetujuan Admin sebelum dapat login."
        });
        return;
      }
      const token = signAuthToken(
        { sub: user.id, role: user.role, email: user.email },
        config
      );
      logInfo("User registered", { userId: user.id, role: user.role });
      res.status(201).json({
        token,
        user: toPublicUser(user),
        driverProfile: null
      });
    })
  );
  app.post(
    "/api/auth/login",
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user || !user.is_active) {
        res.status(401).json({ error: "Email atau password salah." });
        return;
      }
      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: "Email atau password salah." });
        return;
      }
      let driverProfile = null;
      if (user.role === "driver") {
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
        driverProfile
      });
    })
  );
  app.post(
    "/api/admin/login",
    authRateLimit,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const user = await repo.findUserByEmail(parsed.data.email);
      if (!user || user.role !== "admin") {
        res.status(401).json({ error: "Email atau kata sandi admin salah." });
        return;
      }
      if (!user.is_active) {
        res.status(403).json({ error: "Akun admin ini sedang dinonaktifkan." });
        return;
      }
      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: "Email atau kata sandi admin salah." });
        return;
      }
      const token = signAuthToken(
        { sub: user.id, role: "admin", email: user.email },
        config
      );
      res.json({
        token,
        user: toPublicAdminUser(user)
      });
    })
  );
  app.get(
    "/api/auth/me",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const user = await repo.findUserById(req.auth.sub);
      if (!user) {
        res.status(404).json({ error: "Akun tidak ditemukan." });
        return;
      }
      const driverProfile = user.role === "driver" ? await repo.getDriverProfile(user.id) : null;
      res.json({
        user: user.role === "admin" ? toPublicAdminUser(user) : toPublicUser(user),
        driverProfile
      });
    })
  );
  app.post(
    "/api/orders",
    authMiddleware,
    requireRole("customer"),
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
      let productId = null;
      const metadata = {};
      if (input.serviceType === "motor" || input.serviceType === "mobil" || input.serviceType === "kurir" || input.serviceType === "food") {
        const tariff = await repo.getTariff(
          input.regionCode,
          input.serviceType
        );
        if (!tariff) {
          res.status(400).json({
            error: `Tarif layanan "${input.serviceType}" belum tersedia.`
          });
          return;
        }
        const pickup = input.pickup;
        const destination = input.destination;
        const rawDist = haversineKm(pickup, destination) * 1.28;
        const parcelExtra = input.serviceType === "kurir" && input.parcelSize ? PARCEL_EXTRA[input.parcelSize] : 0;
        const rideCalc = calculateRideFareFromTariff(tariff, rawDist, parcelExtra);
        distanceKm = rideCalc.distanceKm;
        if (input.serviceType === "food") {
          const items = input.foodItems || [];
          const foodSubtotal = items.reduce(
            (acc, item) => acc + Math.round(item.unitPrice) * item.quantity,
            0
          );
          subtotal = foodSubtotal + rideCalc.subtotal;
          serviceFee = rideCalc.serviceFee || 2e3;
          metadata.foodItems = items;
          metadata.deliveryFee = rideCalc.subtotal;
        } else {
          subtotal = rideCalc.subtotal;
          serviceFee = rideCalc.serviceFee;
          if (input.parcelSize) metadata.parcelSize = input.parcelSize;
        }
      } else {
        const product = await repo.getProductById(input.productId);
        if (!product || !product.is_active) {
          res.status(404).json({ error: "Produk tidak ditemukan atau sedang nonaktif." });
          return;
        }
        if (product.product_type !== input.serviceType) {
          res.status(400).json({ error: "Jenis produk tidak sesuai dengan layanan pesanan." });
          return;
        }
        productId = product.id;
        subtotal = product.price;
        serviceFee = 0;
        metadata.productTitle = product.title;
        metadata.productCategory = product.category;
      }
      let discountAmount = 0;
      let appliedPromo = null;
      if (input.promoCode) {
        const promo = await repo.findActivePromoByCode(input.promoCode);
        if (!promo) {
          res.status(400).json({ error: "Kode promo tidak valid atau sudah kedaluwarsa." });
          return;
        }
        if (promo.service_scope !== "semua" && promo.service_scope !== input.serviceType) {
          res.status(400).json({
            error: `Promo ${promo.code} hanya berlaku untuk layanan ${promo.service_scope}.`
          });
          return;
        }
        if (subtotal < promo.min_order_amount) {
          res.status(400).json({
            error: `Minimal transaksi untuk promo ${promo.code} adalah Rp${promo.min_order_amount}.`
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
        customerId: req.auth.sub,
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
        metadata
      });
      logInfo("Order created", {
        orderId: order.id,
        orderCode: order.order_code,
        serviceType: order.service_type
      });
      res.status(201).json({ order, payment });
    })
  );
  app.get(
    "/api/orders",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const auth = req.auth;
      if (auth.role === "customer") {
        const orders2 = await repo.listOrdersForCustomer(auth.sub);
        res.json({ orders: orders2 });
        return;
      }
      if (auth.role === "driver") {
        const orders2 = await repo.listOrdersForDriver(auth.sub);
        res.json({ orders: orders2 });
        return;
      }
      const orders = await repo.listAllOrders({ limit: 100 });
      res.json({ orders });
    })
  );
  app.get(
    "/api/orders/:id",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      if (!canAccessOrder(req.auth, order)) {
        res.status(403).json({ error: "Anda tidak memiliki akses ke order ini." });
        return;
      }
      const [history, payment] = await Promise.all([
        repo.listOrderHistory(order.id),
        repo.getPaymentByOrderId(order.id)
      ]);
      res.json({ order, history, payment });
    })
  );
  app.get(
    "/api/orders/:id/status",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      if (!canAccessOrder(req.auth, order)) {
        res.status(403).json({ error: "Anda tidak memiliki akses ke status order ini." });
        return;
      }
      const history = await repo.listOrderHistory(order.id);
      res.json({
        id: order.id,
        order_code: order.order_code,
        status: order.status,
        driver_id: order.driver_id,
        updated_at: order.updated_at,
        history
      });
    })
  );
  app.get(
    "/api/orders/:id/stream",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      if (!canAccessOrder(req.auth, order)) {
        res.status(403).json({ error: "Anda tidak memiliki akses ke stream order ini." });
        return;
      }
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();
      res.write(`event: status
data: ${JSON.stringify({ status: order.status, orderId: order.id })}

`);
      const unsubscribe = hub.subscribe(order.id, res);
      req.on("close", () => {
        unsubscribe();
      });
    })
  );
  app.patch(
    "/api/orders/:id/status",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const parsed = updateOrderStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      if (!canAccessOrder(req.auth, order)) {
        res.status(403).json({ error: "Anda tidak memiliki akses untuk mengubah order ini." });
        return;
      }
      const check = canRoleTransitionStatus(
        req.auth.role,
        order.status,
        parsed.data.status,
        order.service_type
      );
      if (!check.allowed) {
        res.status(400).json({ error: check.reason || "Perubahan status tidak diizinkan." });
        return;
      }
      const updated = await repo.updateOrderStatus(
        order.id,
        parsed.data.status,
        req.auth.sub,
        req.auth.role,
        parsed.data.note
      );
      if (!updated) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      hub.publish(order.id, "status", {
        orderId: updated.id,
        status: updated.status,
        updatedAt: updated.updated_at
      });
      res.json({ order: updated });
    })
  );
  app.get(
    "/api/orders/:id/messages",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      if (!canAccessOrder(req.auth, order)) {
        res.status(403).json({ error: "Anda tidak dapat membaca chat order ini." });
        return;
      }
      const messages = await repo.listChatMessages(order.id);
      res.json({ messages });
    })
  );
  app.post(
    "/api/orders/:id/messages",
    authMiddleware,
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const parsed = chatMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const order = await repo.getOrderById(idCheck.data);
      if (!order) {
        res.status(404).json({ error: "Order tidak ditemukan." });
        return;
      }
      if (!canAccessOrder(req.auth, order)) {
        res.status(403).json({ error: "Anda tidak dapat mengirim pesan pada order ini." });
        return;
      }
      const msg = await repo.addChatMessage({
        orderId: order.id,
        senderId: req.auth.sub,
        senderRole: req.auth.role,
        body: parsed.data.body
      });
      hub.publish(order.id, "chat", msg);
      res.status(201).json({ message: msg });
    })
  );
  app.get(
    "/api/driver/profile",
    authMiddleware,
    requireRole("driver"),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      res.json({ driverProfile: gate.profile });
    })
  );
  app.patch(
    "/api/driver/status",
    authMiddleware,
    requireRole("driver"),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const parsed = driverStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const updated = await repo.updateDriverStatus(req.auth.sub, parsed.data);
      if (!updated) {
        res.status(404).json({ error: "Profil driver tidak ditemukan." });
        return;
      }
      res.json({ driverProfile: updated });
    })
  );
  app.get(
    "/api/driver/orders/available",
    authMiddleware,
    requireRole("driver"),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const profile = gate.profile;
      if (profile.status !== "online") {
        res.json({
          orders: [],
          message: "Aktifkan status Online untuk melihat order masuk."
        });
        return;
      }
      const orders = await repo.listAvailableOrdersForDriver(profile.vehicle_type);
      res.json({ orders });
    })
  );
  app.post(
    "/api/driver/orders/:id/accept",
    authMiddleware,
    requireRole("driver"),
    asyncHandler(async (req, res) => {
      const gate = await checkApprovedDriver(req.auth.sub);
      if (!gate.ok) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      const result = await repo.claimOrderAtomic(idCheck.data, req.auth.sub);
      if (!result.ok) {
        const messageMap = {
          not_found: [404, "Order tidak ditemukan."],
          already_claimed: [409, "Order sudah diambil driver lain."],
          wrong_status: [409, "Order sudah tidak tersedia."],
          wrong_vehicle: [403, "Jenis kendaraan tidak sesuai dengan order ini."],
          driver_unavailable: [400, "Status driver harus Online sebelum menerima order."]
        };
        const [statusCode, msg] = messageMap[result.reason || "wrong_status"];
        res.status(statusCode).json({ error: msg });
        return;
      }
      hub.publish(result.order.id, "status", {
        orderId: result.order.id,
        status: result.order.status,
        driverId: result.order.driver_id,
        updatedAt: result.order.updated_at
      });
      res.json({ order: result.order });
    })
  );
  app.post(
    "/api/driver/orders/:id/reject",
    authMiddleware,
    requireRole("driver"),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID order tidak valid." });
        return;
      }
      res.json({ ok: true, orderId: idCheck.data, message: "Order dilewati." });
    })
  );
  app.get(
    "/api/admin/orders",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const rawService = typeof req.query.serviceType === "string" ? req.query.serviceType : void 0;
      const rawStatus = typeof req.query.status === "string" ? req.query.status : void 0;
      const orders = await repo.listAllOrders({
        serviceType: rawService,
        status: rawStatus,
        limit: Math.min(200, Math.max(1, Number(req.query.limit) || 100))
      });
      res.json({ orders });
    })
  );
  app.get(
    "/api/admin/drivers",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const city = typeof req.query.city === "string" ? req.query.city : void 0;
      const status = req.query.status === "online" || req.query.status === "offline" || req.query.status === "sibuk" ? req.query.status : void 0;
      const drivers = await repo.listDrivers({
        city,
        status,
        verificationStatus: "approved"
      });
      res.json({ drivers });
    })
  );
  app.get(
    "/api/admin/driver-applicants",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const rawStatus = req.query.status === "pending" || req.query.status === "rejected" ? req.query.status : "all";
      const applicants = await repo.listDriverApplicants(rawStatus);
      res.json({ applicants });
    })
  );
  app.get(
    "/api/admin/drivers/:userId/documents/:docType",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID pendaftar tidak valid." });
        return;
      }
      const docCheck = driverDocTypeSchema.safeParse(req.params.docType);
      if (!docCheck.success) {
        res.status(400).json({ error: "Jenis dokumen tidak valid." });
        return;
      }
      const doc = await repo.getDriverDocument(idCheck.data, docCheck.data);
      if (!doc) {
        res.status(404).json({ error: "Dokumen foto tidak ditemukan." });
        return;
      }
      const ext = doc.mime_type === "image/png" ? "png" : doc.mime_type === "image/webp" ? "webp" : "jpg";
      res.setHeader("Content-Type", doc.mime_type);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Content-Disposition", `inline; filename="${doc.doc_type}.${ext}"`);
      res.send(doc.image_data);
    })
  );
  app.patch(
    "/api/admin/drivers/:userId/verify",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID pendaftar tidak valid." });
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
        res.status(404).json({ error: "Pendaftar driver tidak ditemukan." });
        return;
      }
      logInfo("Admin verified driver applicant", {
        adminId: actor.id,
        driverId: idCheck.data,
        decision: parsed.data.decision
      });
      res.json({ driver });
    })
  );
  app.patch(
    "/api/admin/drivers/:userId",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID driver tidak valid." });
        return;
      }
      const parsed = adminDriverUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const driver = await repo.adminUpdateDriver(idCheck.data, parsed.data);
      if (!driver) {
        res.status(404).json({ error: "Driver tidak ditemukan." });
        return;
      }
      res.json({ driverProfile: driver });
    })
  );
  app.delete(
    "/api/admin/drivers/:userId",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await ensureActiveAdmin(req, res);
      if (!actor) return;
      const idCheck = uuidSchema.safeParse(req.params.userId);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID driver tidak valid." });
        return;
      }
      const deleted = await repo.deleteDriver(idCheck.data);
      if (!deleted) {
        res.status(404).json({ error: "Driver tidak ditemukan." });
        return;
      }
      logInfo("Admin deleted driver", { adminId: actor.id, driverId: idCheck.data });
      res.json({ ok: true });
    })
  );
  app.get(
    "/api/admin/products",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (_req, res) => {
      const products = await repo.listProducts({ includeInactive: true });
      res.json({ products });
    })
  );
  app.post(
    "/api/admin/products",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const parsed = upsertProductSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const product = await repo.upsertProduct({
        ...parsed.data,
        description: parsed.data.description || ""
      });
      res.status(201).json({ product });
    })
  );
  app.put(
    "/api/admin/products/:id",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID produk tidak valid." });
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
        description: parsed.data.description || ""
      });
      res.json({ product });
    })
  );
  app.delete(
    "/api/admin/products/:id",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID produk tidak valid." });
        return;
      }
      const deleted = await repo.deleteProduct(idCheck.data);
      if (!deleted) {
        res.status(404).json({ error: "Produk tidak ditemukan." });
        return;
      }
      res.json({ ok: true });
    })
  );
  app.get(
    "/api/admin/promos",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (_req, res) => {
      const promos = await repo.listPromos({ includeInactive: true });
      res.json({ promos });
    })
  );
  app.post(
    "/api/admin/promos",
    authMiddleware,
    requireRole("admin"),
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
    "/api/admin/promos/:id",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID promo tidak valid." });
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
    "/api/admin/promos/:id",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID promo tidak valid." });
        return;
      }
      const deleted = await repo.deletePromo(idCheck.data);
      if (!deleted) {
        res.status(404).json({ error: "Promo tidak ditemukan." });
        return;
      }
      res.json({ ok: true });
    })
  );
  app.get(
    "/api/admin/tariffs",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (_req, res) => {
      const tariffs = await repo.listTariffs();
      res.json({ tariffs });
    })
  );
  app.put(
    "/api/admin/tariffs",
    authMiddleware,
    requireRole("admin"),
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
  app.get(
    "/api/admin/team",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth.sub);
      if (!actor || actor.role !== "admin" || !actor.is_active) {
        res.status(403).json({ error: "Akses admin tidak aktif." });
        return;
      }
      const admins = await repo.listAdmins();
      res.json({ admins: admins.map(toPublicAdminUser) });
    })
  );
  app.post(
    "/api/admin/team",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth.sub);
      if (!actor || actor.role !== "admin" || !actor.is_active) {
        res.status(403).json({ error: "Akses admin tidak aktif." });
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
          error: "Email sudah terdaftar di sistem. Gunakan email admin lain yang unik."
        });
        return;
      }
      const passwordHash = await hashPassword(data.password);
      const { user } = await repo.createUser({
        email: data.email,
        fullName: data.fullName,
        passwordHash,
        role: "admin",
        adminRole: data.adminRole
      });
      logInfo("Admin team member added", {
        createdBy: actor.id,
        newAdminId: user.id,
        adminRole: user.admin_role
      });
      res.status(201).json({ admin: toPublicAdminUser(user) });
    })
  );
  app.patch(
    "/api/admin/team/:id",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth.sub);
      if (!actor || actor.role !== "admin" || !actor.is_active) {
        res.status(403).json({ error: "Akses admin tidak aktif." });
        return;
      }
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID admin tidak valid." });
        return;
      }
      const parsed = updateAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const target = await repo.findUserById(idCheck.data);
      if (!target || target.role !== "admin") {
        res.status(404).json({ error: "Akun admin tidak ditemukan." });
        return;
      }
      if (target.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) {
        res.status(403).json({
          error: `Admin utama (${PRIMARY_SUPER_ADMIN_EMAIL}) tetap Super Admin dan tidak boleh diubah perannya atau dinonaktifkan.`
        });
        return;
      }
      const updated = await repo.updateAdminMember(target.id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: "Akun admin tidak ditemukan." });
        return;
      }
      res.json({ admin: toPublicAdminUser(updated) });
    })
  );
  app.delete(
    "/api/admin/team/:id",
    authMiddleware,
    requireRole("admin"),
    asyncHandler(async (req, res) => {
      const actor = await repo.findUserById(req.auth.sub);
      if (!actor || actor.role !== "admin" || !actor.is_active) {
        res.status(403).json({ error: "Akses admin tidak aktif." });
        return;
      }
      const idCheck = uuidSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ error: "ID admin tidak valid." });
        return;
      }
      const target = await repo.findUserById(idCheck.data);
      if (!target || target.role !== "admin") {
        res.status(404).json({ error: "Akun admin tidak ditemukan." });
        return;
      }
      if (target.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) {
        res.status(403).json({
          error: `Admin utama (${PRIMARY_SUPER_ADMIN_EMAIL}) tidak dapat dihapus.`
        });
        return;
      }
      if (target.id === actor.id) {
        res.status(400).json({
          error: "Anda tidak dapat menghapus akun admin yang sedang dipakai login."
        });
        return;
      }
      const deleted = await repo.deleteAdminMember(target.id);
      if (!deleted) {
        res.status(404).json({ error: "Akun admin tidak ditemukan." });
        return;
      }
      logInfo("Admin team member removed", { removedBy: actor.id, removedAdminId: target.id });
      res.json({ ok: true });
    })
  );
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Endpoint tidak ditemukan." });
  });
  if (hasWebDist) {
    app.use(
      express.static(resolvedStaticDir, {
        index: false,
        maxAge: "1d",
        setHeaders: (res, filePath) => {
          if (filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-cache");
          }
        }
      })
    );
  }
  app.get("*", (req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/")) {
      next();
      return;
    }
    if (hasWebDist) {
      if (req.path !== "/" && STATIC_ASSET_EXT_RE.test(req.path)) {
        res.status(404).json({ error: "File statis tidak ditemukan." });
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexHtmlPath);
      return;
    }
    if (req.path === "/") {
      res.status(200).json({
        status: "ok",
        nama: "KamOjek",
        versi: config.appVersion || "1.0.0",
        database: databaseConfigured === false ? "belum_terhubung" : "terhubung",
        pesan: "Server KamOjek aktif. Jalankan build web (npm run build) untuk menampilkan antarmuka.",
        health: "/health",
        apiHealth: "/api/health",
        waktu: (/* @__PURE__ */ new Date()).toISOString()
      });
      return;
    }
    next();
  });
  app.use((_req, res) => {
    res.status(404).json({ error: "Endpoint tidak ditemukan." });
  });
  app.use((err, _req, res, _next) => {
    if (err.message === "Origin tidak diizinkan oleh CORS.") {
      res.status(403).json({ error: err.message });
      return;
    }
    if (err.code === "23505") {
      res.status(409).json({ error: "Data sudah terdaftar." });
      return;
    }
    logError("Unhandled API error", { message: err.message, code: err.code });
    res.status(500).json({ error: "Terjadi kesalahan pada server." });
  });
  return app;
}

// server/repositories/memoryRepository.ts
import crypto3 from "crypto";
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
var MemoryRepository = class {
  constructor() {
    this.users = /* @__PURE__ */ new Map();
    this.drivers = /* @__PURE__ */ new Map();
    this.driverDocuments = /* @__PURE__ */ new Map();
    this.tariffs = /* @__PURE__ */ new Map();
    this.products = /* @__PURE__ */ new Map();
    this.promos = /* @__PURE__ */ new Map();
    this.orders = /* @__PURE__ */ new Map();
    this.history = [];
    this.payments = /* @__PURE__ */ new Map();
    this.chats = [];
    this.seedDefaults();
  }
  seedDefaults() {
    const ts = nowIso();
    const baseTariffs = [
      ["default", "Default Indonesia", "motor", 5e3, 2400, 8e3, 0],
      ["default", "Default Indonesia", "mobil", 1e4, 4500, 15e3, 0],
      ["default", "Default Indonesia", "kurir", 7e3, 2500, 9e3, 0],
      ["default", "Default Indonesia", "food", 5e3, 2200, 7e3, 2e3],
      ["jakarta", "Jakarta", "motor", 6e3, 2800, 1e4, 0],
      ["jakarta", "Jakarta", "mobil", 12e3, 5e3, 18e3, 0],
      ["jakarta", "Jakarta", "kurir", 8e3, 2900, 12e3, 0],
      ["jakarta", "Jakarta", "food", 6e3, 2500, 8e3, 2e3]
    ];
    for (const [regionCode, regionName, serviceType, baseFare, perKmRate, minFare, serviceFee] of baseTariffs) {
      const key = `${regionCode}:${serviceType}`;
      this.tariffs.set(key, {
        id: crypto3.randomUUID(),
        region_code: regionCode,
        region_name: regionName,
        service_type: serviceType,
        base_fare: baseFare,
        per_km_rate: perKmRate,
        min_fare: minFare,
        service_fee: serviceFee,
        is_active: true,
        created_at: ts,
        updated_at: ts
      });
    }
    const sampleProduct = {
      id: crypto3.randomUUID(),
      slug: "wpap-potret-merah",
      product_type: "desain",
      category: "WPAP",
      title: "WPAP Potret Kontras Merah (Contoh)",
      description: "Desain contoh bergaya hitam-putih-merah KamOj.",
      price: 85e3,
      price_max: null,
      file_format: "PNG, PDF, AI",
      page_count: null,
      estimated_days: null,
      is_sample: true,
      is_active: true,
      created_at: ts,
      updated_at: ts
    };
    this.products.set(sampleProduct.id, sampleProduct);
    const promo = {
      id: crypto3.randomUUID(),
      code: "KAMOJBARU",
      title: "Diskon Pengguna Baru 20%",
      discount_percent: 20,
      max_discount: 1e4,
      min_order_amount: 1e4,
      service_scope: "semua",
      valid_until: "2099-12-31",
      is_active: true,
      created_at: ts,
      updated_at: ts
    };
    this.promos.set(promo.id, promo);
  }
  async ping() {
    return true;
  }
  async close() {
  }
  async findUserByEmail(email) {
    const target = email.toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === target) return { ...u };
    }
    return null;
  }
  async findUserById(id) {
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }
  async createUser(input) {
    const existing = await this.findUserByEmail(input.email);
    if (existing) {
      throw Object.assign(new Error("Email sudah terdaftar."), { code: "23505" });
    }
    if (input.driverProfile) {
      const plateUpper = input.driverProfile.plateNumber.toUpperCase();
      for (const d of this.drivers.values()) {
        if (d.plate_number.toUpperCase() === plateUpper) {
          throw Object.assign(new Error("Nomor plat sudah terdaftar."), { code: "23505" });
        }
      }
    }
    const ts = nowIso();
    const normalizedEmail = input.email.toLowerCase();
    const resolvedAdminRole = normalizedEmail === PRIMARY_SUPER_ADMIN_EMAIL ? "Super Admin" : input.adminRole || "Admin Operasional";
    const user = {
      id: crypto3.randomUUID(),
      email: normalizedEmail,
      phone: input.phone || null,
      full_name: input.fullName,
      password_hash: input.passwordHash,
      role: input.role,
      admin_role: resolvedAdminRole,
      is_active: true,
      created_at: ts,
      updated_at: ts
    };
    this.users.set(user.id, user);
    let driverProfile;
    if (input.role === "driver" && input.driverProfile) {
      const verificationStatus = input.driverProfile.verificationStatus || "pending";
      driverProfile = {
        user_id: user.id,
        vehicle_type: input.driverProfile.vehicleType,
        vehicle_model: input.driverProfile.vehicleModel,
        plate_number: input.driverProfile.plateNumber.toUpperCase(),
        city: input.driverProfile.city || "Jakarta",
        status: "offline",
        rating: 5,
        rating_override: null,
        total_trips: 0,
        last_lat: null,
        last_lng: null,
        location_updated_at: null,
        verified_by_admin: verificationStatus === "approved",
        verification_status: verificationStatus,
        rejection_reason: null,
        verified_at: null,
        verified_by: null,
        created_at: ts,
        updated_at: ts
      };
      this.drivers.set(user.id, driverProfile);
      if (input.driverDocuments && input.driverDocuments.length > 0) {
        for (const doc of input.driverDocuments) {
          const rec = {
            id: crypto3.randomUUID(),
            user_id: user.id,
            doc_type: doc.docType,
            mime_type: doc.mimeType,
            file_name: doc.fileName,
            size_bytes: doc.imageData.length,
            image_data: doc.imageData,
            created_at: ts
          };
          this.driverDocuments.set(`${user.id}:${doc.docType}`, rec);
        }
      }
    }
    return {
      user: { ...user },
      driverProfile: driverProfile ? { ...driverProfile } : void 0
    };
  }
  async listAdmins() {
    return Array.from(this.users.values()).filter((u) => u.role === "admin").sort((a, b) => {
      const aPrim = a.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL ? 0 : 1;
      const bPrim = b.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL ? 0 : 1;
      if (aPrim !== bPrim) return aPrim - bPrim;
      return a.created_at.localeCompare(b.created_at);
    }).map((u) => ({ ...u }));
  }
  async updateAdminMember(id, patch) {
    const u = this.users.get(id);
    if (!u || u.role !== "admin") return null;
    if (patch.adminRole !== void 0) u.admin_role = patch.adminRole;
    if (patch.isActive !== void 0) u.is_active = patch.isActive;
    u.updated_at = nowIso();
    return { ...u };
  }
  async syncAdminCredential(id, patch) {
    const u = this.users.get(id);
    if (!u) return null;
    if (patch.role !== void 0) u.role = patch.role;
    if (patch.adminRole !== void 0) u.admin_role = patch.adminRole;
    if (patch.isActive !== void 0) u.is_active = patch.isActive;
    if (patch.passwordHash !== void 0) u.password_hash = patch.passwordHash;
    if (patch.fullName !== void 0) u.full_name = patch.fullName;
    u.updated_at = nowIso();
    return { ...u };
  }
  async deleteAdminMember(id) {
    const u = this.users.get(id);
    if (!u || u.role !== "admin") return false;
    if (u.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) return false;
    return this.users.delete(id);
  }
  async getDriverProfile(userId) {
    const d = this.drivers.get(userId);
    return d ? { ...d } : null;
  }
  async updateDriverStatus(userId, patch) {
    const d = this.drivers.get(userId);
    if (!d) return null;
    const ts = nowIso();
    d.status = patch.status;
    if (patch.lat !== void 0 && patch.lng !== void 0) {
      d.last_lat = patch.lat;
      d.last_lng = patch.lng;
      d.location_updated_at = ts;
    }
    if (patch.city) d.city = patch.city;
    d.updated_at = ts;
    return { ...d };
  }
  async listDrivers(filter) {
    const out = [];
    for (const d of this.drivers.values()) {
      if (filter?.verificationStatus && d.verification_status !== filter.verificationStatus) {
        continue;
      }
      if (filter?.status && d.status !== filter.status) continue;
      if (filter?.city && d.city.toLowerCase() !== filter.city.toLowerCase()) continue;
      const u = this.users.get(d.user_id);
      if (!u) continue;
      out.push({
        ...d,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        is_active: u.is_active
      });
    }
    return out;
  }
  async listDriverApplicants(status = "all") {
    const out = [];
    for (const d of this.drivers.values()) {
      if (status === "pending" && d.verification_status !== "pending") continue;
      if (status === "rejected" && d.verification_status !== "rejected") continue;
      if (status === "all" && d.verification_status !== "pending" && d.verification_status !== "rejected") {
        continue;
      }
      const u = this.users.get(d.user_id);
      if (!u) continue;
      const documents = [];
      for (const docType of ["ktp", "sim", "stnk", "skck", "profil"]) {
        if (this.driverDocuments.has(`${d.user_id}:${docType}`)) {
          documents.push(docType);
        }
      }
      out.push({
        ...d,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        is_active: u.is_active,
        documents
      });
    }
    return out.sort((a, b) => {
      if (a.verification_status !== b.verification_status) {
        return a.verification_status === "pending" ? -1 : 1;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }
  async getDriverDocument(userId, docType) {
    const doc = this.driverDocuments.get(`${userId}:${docType}`);
    return doc ? { ...doc } : null;
  }
  async verifyDriver(userId, decision, adminUserId, reason) {
    const d = this.drivers.get(userId);
    const u = this.users.get(userId);
    if (!d || !u) return null;
    const ts = nowIso();
    d.verification_status = decision;
    d.verified_by_admin = decision === "approved";
    d.rejection_reason = decision === "rejected" ? reason?.trim() || null : null;
    d.verified_at = ts;
    d.verified_by = adminUserId;
    d.updated_at = ts;
    return {
      ...d,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone,
      is_active: u.is_active
    };
  }
  async deleteDriver(userId) {
    const u = this.users.get(userId);
    if (!u || u.role !== "driver") return false;
    this.users.delete(userId);
    this.drivers.delete(userId);
    for (const docType of ["ktp", "sim", "stnk", "skck", "profil"]) {
      this.driverDocuments.delete(`${userId}:${docType}`);
    }
    return true;
  }
  async adminUpdateDriver(userId, patch) {
    const d = this.drivers.get(userId);
    if (!d) return null;
    if (patch.status !== void 0) d.status = patch.status;
    if (patch.verifiedByAdmin !== void 0) d.verified_by_admin = patch.verifiedByAdmin;
    if (patch.city !== void 0) d.city = patch.city;
    if (patch.vehicleModel !== void 0) d.vehicle_model = patch.vehicleModel;
    if (patch.ratingOverride !== void 0) d.rating_override = patch.ratingOverride;
    d.updated_at = nowIso();
    return { ...d };
  }
  async listTariffs(regionCode) {
    const out = [];
    for (const t of this.tariffs.values()) {
      if (!regionCode || t.region_code === regionCode.toLowerCase()) {
        out.push({ ...t });
      }
    }
    return out;
  }
  async getTariff(regionCode, serviceType) {
    const direct = this.tariffs.get(`${regionCode.toLowerCase()}:${serviceType}`);
    if (direct && direct.is_active) return { ...direct };
    const fallback = this.tariffs.get(`default:${serviceType}`);
    return fallback && fallback.is_active ? { ...fallback } : null;
  }
  async upsertTariff(input) {
    const key = `${input.regionCode.toLowerCase()}:${input.serviceType}`;
    const existing = this.tariffs.get(key);
    const ts = nowIso();
    const record = {
      id: existing?.id || crypto3.randomUUID(),
      region_code: input.regionCode.toLowerCase(),
      region_name: input.regionName,
      service_type: input.serviceType,
      base_fare: input.baseFare,
      per_km_rate: input.perKmRate,
      min_fare: input.minFare,
      service_fee: input.serviceFee,
      is_active: input.isActive,
      created_at: existing?.created_at || ts,
      updated_at: ts
    };
    this.tariffs.set(key, record);
    return { ...record };
  }
  async listProducts(filter) {
    return Array.from(this.products.values()).filter((p) => {
      if (!filter?.includeInactive && !p.is_active) return false;
      if (filter?.productType && p.product_type !== filter.productType) return false;
      return true;
    }).map((p) => ({ ...p }));
  }
  async getProductById(id) {
    const p = this.products.get(id);
    return p ? { ...p } : null;
  }
  async upsertProduct(input) {
    const ts = nowIso();
    const id = input.id || crypto3.randomUUID();
    const existing = this.products.get(id);
    const record = {
      id,
      slug: input.slug || existing?.slug || null,
      product_type: input.productType,
      category: input.category,
      title: input.title,
      description: input.description,
      price: input.price,
      price_max: input.priceMax ?? null,
      file_format: input.fileFormat || null,
      page_count: input.pageCount ?? null,
      estimated_days: input.estimatedDays || null,
      is_sample: input.isSample,
      is_active: input.isActive,
      created_at: existing?.created_at || ts,
      updated_at: ts
    };
    this.products.set(id, record);
    return { ...record };
  }
  async deleteProduct(id) {
    return this.products.delete(id);
  }
  async listPromos(filter) {
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    return Array.from(this.promos.values()).filter((p) => {
      if (!filter?.includeInactive) {
        return p.is_active && p.valid_until >= today;
      }
      return true;
    }).map((p) => ({ ...p }));
  }
  async findActivePromoByCode(code) {
    const target = code.trim().toUpperCase();
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    for (const p of this.promos.values()) {
      if (p.code.toUpperCase() === target && p.is_active && p.valid_until >= today) {
        return { ...p };
      }
    }
    return null;
  }
  async upsertPromo(input) {
    const ts = nowIso();
    const id = input.id || crypto3.randomUUID();
    const existing = this.promos.get(id);
    const record = {
      id,
      code: input.code.toUpperCase(),
      title: input.title,
      discount_percent: input.discountPercent,
      max_discount: input.maxDiscount ?? null,
      min_order_amount: input.minOrderAmount,
      service_scope: input.serviceScope,
      valid_until: input.validUntil,
      is_active: input.isActive,
      created_at: existing?.created_at || ts,
      updated_at: ts
    };
    this.promos.set(id, record);
    return { ...record };
  }
  async deletePromo(id) {
    return this.promos.delete(id);
  }
  async createOrder(input) {
    const ts = nowIso();
    const order = {
      id: crypto3.randomUUID(),
      order_code: input.orderCode,
      service_type: input.serviceType,
      customer_id: input.customerId,
      driver_id: null,
      product_id: input.productId ?? null,
      region_code: input.regionCode,
      pickup_name: input.pickupName ?? null,
      pickup_address: input.pickupAddress ?? null,
      pickup_lat: input.pickupLat ?? null,
      pickup_lng: input.pickupLng ?? null,
      destination_name: input.destinationName ?? null,
      destination_address: input.destinationAddress ?? null,
      destination_lat: input.destinationLat ?? null,
      destination_lng: input.destinationLng ?? null,
      distance_km: input.distanceKm,
      subtotal_amount: input.subtotalAmount,
      service_fee: input.serviceFee,
      discount_amount: input.discountAmount,
      total_amount: input.totalAmount,
      promo_code: input.promoCode ?? null,
      payment_method: input.paymentMethod,
      status: "baru",
      notes: input.notes ?? null,
      metadata: input.metadata || {},
      accepted_at: null,
      completed_at: null,
      cancelled_at: null,
      created_at: ts,
      updated_at: ts
    };
    this.orders.set(order.id, order);
    this.history.push({
      id: crypto3.randomUUID(),
      order_id: order.id,
      from_status: null,
      to_status: "baru",
      changed_by: input.customerId,
      changed_by_role: "customer",
      note: "Pesanan dibuat.",
      created_at: ts
    });
    const payment = {
      id: crypto3.randomUUID(),
      order_id: order.id,
      method: input.paymentMethod,
      amount: input.totalAmount,
      status: "menunggu",
      provider: null,
      provider_reference: null,
      paid_at: null,
      created_at: ts,
      updated_at: ts
    };
    this.payments.set(order.id, payment);
    return { order: { ...order }, payment: { ...payment } };
  }
  async getOrderById(id) {
    const o = this.orders.get(id);
    return o ? { ...o } : null;
  }
  async listOrdersForCustomer(customerId) {
    return Array.from(this.orders.values()).filter((o) => o.customer_id === customerId).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((o) => ({ ...o }));
  }
  async listOrdersForDriver(driverId) {
    return Array.from(this.orders.values()).filter((o) => o.driver_id === driverId).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((o) => ({ ...o }));
  }
  async listAvailableOrdersForDriver(vehicleType) {
    const allowedServices = vehicleType === "mobil" ? ["mobil"] : ["motor", "kurir", "food"];
    return Array.from(this.orders.values()).filter(
      (o) => o.status === "baru" && o.driver_id === null && allowedServices.includes(o.service_type)
    ).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((o) => ({ ...o }));
  }
  async listAllOrders(filter) {
    return Array.from(this.orders.values()).filter((o) => {
      if (filter?.serviceType && o.service_type !== filter.serviceType) return false;
      if (filter?.status && o.status !== filter.status) return false;
      return true;
    }).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, filter?.limit || 100).map((o) => ({ ...o }));
  }
  // Single-threaded atomic claim mirroring PostgreSQL UPDATE ... WHERE status='baru' AND driver_id IS NULL
  async claimOrderAtomic(orderId, driverId) {
    const driver = this.drivers.get(driverId);
    if (!driver || driver.status !== "online") {
      return { ok: false, reason: "driver_unavailable" };
    }
    const order = this.orders.get(orderId);
    if (!order) return { ok: false, reason: "not_found" };
    if (order.driver_id !== null) return { ok: false, reason: "already_claimed" };
    if (order.status !== "baru") return { ok: false, reason: "wrong_status" };
    const compatible = driver.vehicle_type === "mobil" ? order.service_type === "mobil" : order.service_type === "motor" || order.service_type === "kurir" || order.service_type === "food";
    if (!compatible) return { ok: false, reason: "wrong_vehicle" };
    const ts = nowIso();
    order.driver_id = driverId;
    order.status = "diterima";
    order.accepted_at = ts;
    order.updated_at = ts;
    driver.status = "sibuk";
    driver.updated_at = ts;
    this.history.push({
      id: crypto3.randomUUID(),
      order_id: order.id,
      from_status: "baru",
      to_status: "diterima",
      changed_by: driverId,
      changed_by_role: "driver",
      note: "Order diterima oleh driver.",
      created_at: ts
    });
    return { ok: true, order: { ...order } };
  }
  async updateOrderStatus(orderId, toStatus, changedBy, changedByRole, note) {
    const order = this.orders.get(orderId);
    if (!order) return null;
    const fromStatus = order.status;
    const ts = nowIso();
    order.status = toStatus;
    order.updated_at = ts;
    if (toStatus === "selesai") {
      order.completed_at = ts;
      const payment = this.payments.get(orderId);
      if (payment && payment.method === "tunai") {
        payment.status = "dibayar";
        payment.paid_at = ts;
        payment.updated_at = ts;
      }
      if (order.driver_id) {
        const d = this.drivers.get(order.driver_id);
        if (d) {
          d.status = "online";
          d.total_trips += 1;
          d.updated_at = ts;
        }
      }
    }
    if (toStatus === "dibatalkan") {
      order.cancelled_at = ts;
      if (order.driver_id) {
        const d = this.drivers.get(order.driver_id);
        if (d && d.status === "sibuk") {
          d.status = "online";
          d.updated_at = ts;
        }
      }
    }
    this.history.push({
      id: crypto3.randomUUID(),
      order_id: orderId,
      from_status: fromStatus,
      to_status: toStatus,
      changed_by: changedBy,
      changed_by_role: changedByRole,
      note: note || null,
      created_at: ts
    });
    return { ...order };
  }
  async listOrderHistory(orderId) {
    return this.history.filter((h) => h.order_id === orderId).map((h) => ({ ...h }));
  }
  async getPaymentByOrderId(orderId) {
    const p = this.payments.get(orderId);
    return p ? { ...p } : null;
  }
  async listChatMessages(orderId) {
    return this.chats.filter((c) => c.order_id === orderId).map((c) => ({ ...c }));
  }
  async addChatMessage(input) {
    const msg = {
      id: crypto3.randomUUID(),
      order_id: input.orderId,
      sender_id: input.senderId,
      sender_role: input.senderRole,
      body: input.body,
      created_at: nowIso()
    };
    this.chats.push(msg);
    return { ...msg };
  }
};

// server/repositories/postgresRepository.ts
import pg from "pg";
var { Pool } = pg;
function mapOrder(row) {
  return {
    ...row,
    distance_km: Number(row.distance_km || 0),
    subtotal_amount: Number(row.subtotal_amount || 0),
    service_fee: Number(row.service_fee || 0),
    discount_amount: Number(row.discount_amount || 0),
    total_amount: Number(row.total_amount || 0),
    metadata: row.metadata || {}
  };
}
function mapTariff(row) {
  return {
    ...row,
    base_fare: Number(row.base_fare || 0),
    per_km_rate: Number(row.per_km_rate || 0),
    min_fare: Number(row.min_fare || 0),
    service_fee: Number(row.service_fee || 0)
  };
}
function mapProduct(row) {
  return {
    ...row,
    price: Number(row.price || 0),
    price_max: row.price_max === null ? null : Number(row.price_max)
  };
}
function mapPromo(row) {
  return {
    ...row,
    discount_percent: Number(row.discount_percent || 0),
    max_discount: row.max_discount === null ? null : Number(row.max_discount),
    min_order_amount: Number(row.min_order_amount || 0),
    valid_until: row.valid_until instanceof Date ? row.valid_until.toISOString().slice(0, 10) : String(row.valid_until).slice(0, 10)
  };
}
function mapDriverProfile(row) {
  return {
    ...row,
    rating: Number(row.rating || 5),
    rating_override: row.rating_override === null || row.rating_override === void 0 ? null : Number(row.rating_override),
    total_trips: Number(row.total_trips || 0),
    verification_status: row.verification_status || (row.verified_by_admin ? "approved" : "pending")
  };
}
function mapDriverWithUser(row) {
  return {
    ...mapDriverProfile(row),
    full_name: String(row.full_name || ""),
    email: String(row.email || ""),
    phone: row.phone ?? null,
    is_active: Boolean(row.is_active)
  };
}
var PostgresRepository = class {
  constructor(connectionString) {
    this.adminSchemaEnsured = false;
    this.driverSchemaEnsured = false;
    this.pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 3e4,
      connectionTimeoutMillis: 8e3,
      ssl: connectionString.includes("localhost") || connectionString.includes("127.0.0.1") ? void 0 : { rejectUnauthorized: false }
    });
  }
  async ensureAdminSchema() {
    if (this.adminSchemaEnsured) return;
    await this.pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_role TEXT NOT NULL DEFAULT 'Admin Operasional';
      UPDATE users
      SET admin_role = 'Super Admin', is_active = TRUE
      WHERE LOWER(email) = LOWER('${PRIMARY_SUPER_ADMIN_EMAIL}') AND role = 'admin';
    `);
    this.adminSchemaEnsured = true;
  }
  async ensureDriverSchema() {
    if (this.driverSchemaEnsured) return;
    await this.ensureAdminSchema();
    await this.pool.query(`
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
    `);
    this.driverSchemaEnsured = true;
  }
  async ping() {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }
  async close() {
    await this.pool.end();
  }
  async findUserByEmail(email) {
    await this.ensureAdminSchema();
    const res = await this.pool.query(
      "SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email]
    );
    return res.rows[0] || null;
  }
  async findUserById(id) {
    await this.ensureAdminSchema();
    const res = await this.pool.query("SELECT * FROM users WHERE id = $1 LIMIT 1", [id]);
    return res.rows[0] || null;
  }
  async createUser(input) {
    await this.ensureDriverSchema();
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const normalizedEmail = input.email.toLowerCase();
      const resolvedAdminRole = normalizedEmail === PRIMARY_SUPER_ADMIN_EMAIL ? "Super Admin" : input.adminRole || "Admin Operasional";
      const userRes = await client.query(
        `INSERT INTO users (email, phone, full_name, password_hash, role, admin_role)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          normalizedEmail,
          input.phone || null,
          input.fullName,
          input.passwordHash,
          input.role,
          resolvedAdminRole
        ]
      );
      const user = userRes.rows[0];
      let driverProfile;
      if (input.role === "driver" && input.driverProfile) {
        const verificationStatus = input.driverProfile.verificationStatus || "pending";
        const verifiedByAdmin = verificationStatus === "approved";
        const dpRes = await client.query(
          `INSERT INTO driver_profiles (
             user_id, vehicle_type, vehicle_model, plate_number, city, status,
             verified_by_admin, verification_status
           )
           VALUES ($1, $2, $3, $4, $5, 'offline', $6, $7)
           RETURNING *`,
          [
            user.id,
            input.driverProfile.vehicleType,
            input.driverProfile.vehicleModel,
            input.driverProfile.plateNumber.toUpperCase(),
            input.driverProfile.city || "Jakarta",
            verifiedByAdmin,
            verificationStatus
          ]
        );
        driverProfile = mapDriverProfile(dpRes.rows[0]);
        if (input.driverDocuments && input.driverDocuments.length > 0) {
          for (const doc of input.driverDocuments) {
            await client.query(
              `INSERT INTO driver_documents (user_id, doc_type, mime_type, file_name, size_bytes, image_data)
               VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (user_id, doc_type)
               DO UPDATE SET mime_type = EXCLUDED.mime_type,
                             file_name = EXCLUDED.file_name,
                             size_bytes = EXCLUDED.size_bytes,
                             image_data = EXCLUDED.image_data`,
              [
                user.id,
                doc.docType,
                doc.mimeType,
                doc.fileName,
                doc.imageData.length,
                doc.imageData
              ]
            );
          }
        }
      }
      await client.query("COMMIT");
      return { user, driverProfile };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  async listAdmins() {
    await this.ensureAdminSchema();
    const res = await this.pool.query(
      `SELECT * FROM users
       WHERE role = 'admin'
       ORDER BY
         CASE WHEN LOWER(email) = LOWER($1) THEN 0 ELSE 1 END ASC,
         created_at ASC`,
      [PRIMARY_SUPER_ADMIN_EMAIL]
    );
    return res.rows;
  }
  async updateAdminMember(id, patch) {
    await this.ensureAdminSchema();
    const res = await this.pool.query(
      `UPDATE users
       SET admin_role = COALESCE($2, admin_role),
           is_active = COALESCE($3, is_active)
       WHERE id = $1 AND role = 'admin'
       RETURNING *`,
      [id, patch.adminRole ?? null, patch.isActive ?? null]
    );
    return res.rows[0] || null;
  }
  async syncAdminCredential(id, patch) {
    await this.ensureAdminSchema();
    const res = await this.pool.query(
      `UPDATE users
       SET role = COALESCE($2, role),
           admin_role = COALESCE($3, admin_role),
           is_active = COALESCE($4, is_active),
           password_hash = COALESCE($5, password_hash),
           full_name = COALESCE($6, full_name)
       WHERE id = $1
       RETURNING *`,
      [
        id,
        patch.role ?? null,
        patch.adminRole ?? null,
        patch.isActive ?? null,
        patch.passwordHash ?? null,
        patch.fullName ?? null
      ]
    );
    return res.rows[0] || null;
  }
  async deleteAdminMember(id) {
    await this.ensureAdminSchema();
    const res = await this.pool.query(
      `DELETE FROM users
       WHERE id = $1 AND role = 'admin' AND LOWER(email) <> LOWER($2)`,
      [id, PRIMARY_SUPER_ADMIN_EMAIL]
    );
    return (res.rowCount || 0) > 0;
  }
  async getDriverProfile(userId) {
    await this.ensureDriverSchema();
    const res = await this.pool.query(
      "SELECT * FROM driver_profiles WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    return res.rows[0] ? mapDriverProfile(res.rows[0]) : null;
  }
  async updateDriverStatus(userId, patch) {
    await this.ensureDriverSchema();
    const hasCoords = patch.lat !== void 0 && patch.lng !== void 0;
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
    return res.rows[0] ? mapDriverProfile(res.rows[0]) : null;
  }
  async listDrivers(filter) {
    await this.ensureDriverSchema();
    const clauses = [];
    const params = [];
    if (filter?.verificationStatus) {
      params.push(filter.verificationStatus);
      clauses.push(`dp.verification_status = $${params.length}`);
    }
    if (filter?.status) {
      params.push(filter.status);
      clauses.push(`dp.status = $${params.length}`);
    }
    if (filter?.city) {
      params.push(filter.city);
      clauses.push(`LOWER(dp.city) = LOWER($${params.length})`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const res = await this.pool.query(
      `SELECT dp.*, u.full_name, u.email, u.phone, u.is_active
       FROM driver_profiles dp
       INNER JOIN users u ON u.id = dp.user_id
       ${where}
       ORDER BY dp.updated_at DESC`,
      params
    );
    return res.rows.map(mapDriverWithUser);
  }
  async listDriverApplicants(status = "all") {
    await this.ensureDriverSchema();
    const whereClause = status === "pending" ? `WHERE dp.verification_status = 'pending'` : status === "rejected" ? `WHERE dp.verification_status = 'rejected'` : `WHERE dp.verification_status IN ('pending', 'rejected')`;
    const res = await this.pool.query(
      `SELECT dp.*, u.full_name, u.email, u.phone, u.is_active,
              COALESCE(
                ARRAY(
                  SELECT dd.doc_type
                  FROM driver_documents dd
                  WHERE dd.user_id = dp.user_id
                  ORDER BY dd.doc_type
                ),
                ARRAY[]::text[]
              ) AS documents
       FROM driver_profiles dp
       INNER JOIN users u ON u.id = dp.user_id
       ${whereClause}
       ORDER BY
         CASE WHEN dp.verification_status = 'pending' THEN 0 ELSE 1 END ASC,
         dp.created_at DESC`
    );
    return res.rows.map((row) => ({
      ...mapDriverWithUser(row),
      documents: Array.isArray(row.documents) ? row.documents : []
    }));
  }
  async getDriverDocument(userId, docType) {
    await this.ensureDriverSchema();
    const res = await this.pool.query(
      `SELECT id, user_id, doc_type, mime_type, file_name, size_bytes, image_data, created_at
       FROM driver_documents
       WHERE user_id = $1 AND doc_type = $2
       LIMIT 1`,
      [userId, docType]
    );
    if (!res.rows[0]) return null;
    const row = res.rows[0];
    return {
      id: String(row.id),
      user_id: String(row.user_id),
      doc_type: row.doc_type,
      mime_type: row.mime_type,
      file_name: String(row.file_name || ""),
      size_bytes: Number(row.size_bytes || 0),
      image_data: Buffer.isBuffer(row.image_data) ? row.image_data : Buffer.from(row.image_data),
      created_at: String(row.created_at)
    };
  }
  async verifyDriver(userId, decision, adminUserId, reason) {
    await this.ensureDriverSchema();
    const verifiedByAdmin = decision === "approved";
    const rejectionReason = decision === "rejected" ? reason?.trim() || null : null;
    await this.pool.query(
      `UPDATE driver_profiles
       SET verification_status = $2,
           verified_by_admin = $3,
           rejection_reason = $4,
           verified_at = NOW(),
           verified_by = $5
       WHERE user_id = $1`,
      [userId, decision, verifiedByAdmin, rejectionReason, adminUserId]
    );
    const res = await this.pool.query(
      `SELECT dp.*, u.full_name, u.email, u.phone, u.is_active
       FROM driver_profiles dp
       INNER JOIN users u ON u.id = dp.user_id
       WHERE dp.user_id = $1
       LIMIT 1`,
      [userId]
    );
    return res.rows[0] ? mapDriverWithUser(res.rows[0]) : null;
  }
  async deleteDriver(userId) {
    await this.ensureDriverSchema();
    const res = await this.pool.query(
      `DELETE FROM users WHERE id = $1 AND role = 'driver'`,
      [userId]
    );
    return (res.rowCount || 0) > 0;
  }
  async adminUpdateDriver(userId, patch) {
    await this.ensureDriverSchema();
    const hasRatingOverride = patch.ratingOverride !== void 0;
    const res = await this.pool.query(
      `UPDATE driver_profiles
       SET status = COALESCE($2, status),
           verified_by_admin = COALESCE($3, verified_by_admin),
           city = COALESCE($4, city),
           vehicle_model = COALESCE($5, vehicle_model),
           rating_override = CASE WHEN $6 THEN $7 ELSE rating_override END
       WHERE user_id = $1
       RETURNING *`,
      [
        userId,
        patch.status ?? null,
        patch.verifiedByAdmin ?? null,
        patch.city ?? null,
        patch.vehicleModel ?? null,
        hasRatingOverride,
        patch.ratingOverride ?? null
      ]
    );
    return res.rows[0] ? mapDriverProfile(res.rows[0]) : null;
  }
  async listTariffs(regionCode) {
    const res = regionCode ? await this.pool.query(
      "SELECT * FROM tariffs WHERE region_code = LOWER($1) ORDER BY service_type ASC",
      [regionCode]
    ) : await this.pool.query(
      "SELECT * FROM tariffs ORDER BY region_code ASC, service_type ASC"
    );
    return res.rows.map(mapTariff);
  }
  async getTariff(regionCode, serviceType) {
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
  async upsertTariff(input) {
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
        input.isActive
      ]
    );
    return mapTariff(res.rows[0]);
  }
  async listProducts(filter) {
    const clauses = [];
    const params = [];
    if (!filter?.includeInactive) {
      clauses.push("is_active = TRUE");
    }
    if (filter?.productType) {
      params.push(filter.productType);
      clauses.push(`product_type = $${params.length}`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const res = await this.pool.query(
      `SELECT * FROM products ${where} ORDER BY created_at DESC`,
      params
    );
    return res.rows.map(mapProduct);
  }
  async getProductById(id) {
    const res = await this.pool.query("SELECT * FROM products WHERE id = $1 LIMIT 1", [id]);
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }
  async upsertProduct(input) {
    if (input.id) {
      const res2 = await this.pool.query(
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
          input.isActive
        ]
      );
      if (res2.rows[0]) return mapProduct(res2.rows[0]);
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
        input.isActive
      ]
    );
    return mapProduct(res.rows[0]);
  }
  async deleteProduct(id) {
    const res = await this.pool.query("DELETE FROM products WHERE id = $1", [id]);
    return (res.rowCount || 0) > 0;
  }
  async listPromos(filter) {
    const res = filter?.includeInactive ? await this.pool.query("SELECT * FROM promos ORDER BY created_at DESC") : await this.pool.query(
      "SELECT * FROM promos WHERE is_active = TRUE AND valid_until >= CURRENT_DATE ORDER BY created_at DESC"
    );
    return res.rows.map(mapPromo);
  }
  async findActivePromoByCode(code) {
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
  async upsertPromo(input) {
    if (input.id) {
      const res2 = await this.pool.query(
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
          input.isActive
        ]
      );
      if (res2.rows[0]) return mapPromo(res2.rows[0]);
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
        input.isActive
      ]
    );
    return mapPromo(res.rows[0]);
  }
  async deletePromo(id) {
    const res = await this.pool.query("DELETE FROM promos WHERE id = $1", [id]);
    return (res.rowCount || 0) > 0;
  }
  async createOrder(input) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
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
          JSON.stringify(input.metadata || {})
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
        ...payRes.rows[0],
        amount: Number(payRes.rows[0].amount || 0)
      };
      await client.query("COMMIT");
      return { order, payment };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  async getOrderById(id) {
    const res = await this.pool.query("SELECT * FROM orders WHERE id = $1 LIMIT 1", [id]);
    return res.rows[0] ? mapOrder(res.rows[0]) : null;
  }
  async listOrdersForCustomer(customerId) {
    const res = await this.pool.query(
      "SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 100",
      [customerId]
    );
    return res.rows.map(mapOrder);
  }
  async listOrdersForDriver(driverId) {
    const res = await this.pool.query(
      "SELECT * FROM orders WHERE driver_id = $1 ORDER BY created_at DESC LIMIT 100",
      [driverId]
    );
    return res.rows.map(mapOrder);
  }
  async listAvailableOrdersForDriver(vehicleType) {
    const services = vehicleType === "mobil" ? ["mobil"] : ["motor", "kurir", "food"];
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
  async listAllOrders(filter) {
    const clauses = [];
    const params = [];
    if (filter?.serviceType) {
      params.push(filter.serviceType);
      clauses.push(`service_type = $${params.length}`);
    }
    if (filter?.status) {
      params.push(filter.status);
      clauses.push(`status = $${params.length}`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    params.push(filter?.limit || 100);
    const res = await this.pool.query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    return res.rows.map(mapOrder);
  }
  // Atomic transaction ensuring two drivers can NEVER claim the same order
  async claimOrderAtomic(orderId, driverId) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const dpRes = await client.query(
        "SELECT * FROM driver_profiles WHERE user_id = $1 FOR UPDATE",
        [driverId]
      );
      const driver = dpRes.rows[0];
      if (!driver || driver.status !== "online") {
        await client.query("ROLLBACK");
        return { ok: false, reason: "driver_unavailable" };
      }
      const services = driver.vehicle_type === "mobil" ? ["mobil"] : ["motor", "kurir", "food"];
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
          "SELECT status, driver_id, service_type FROM orders WHERE id = $1",
          [orderId]
        );
        await client.query("ROLLBACK");
        if (checkRes.rows.length === 0) return { ok: false, reason: "not_found" };
        const existing = checkRes.rows[0];
        if (existing.driver_id) return { ok: false, reason: "already_claimed" };
        if (existing.status !== "baru") return { ok: false, reason: "wrong_status" };
        return { ok: false, reason: "wrong_vehicle" };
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
      await client.query("COMMIT");
      return { ok: true, order };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  async updateOrderStatus(orderId, toStatus, changedBy, changedByRole, note) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const curRes = await client.query(
        "SELECT * FROM orders WHERE id = $1 FOR UPDATE",
        [orderId]
      );
      if (curRes.rows.length === 0) {
        await client.query("ROLLBACK");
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
      if (toStatus === "selesai") {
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
      } else if (toStatus === "dibatalkan" && updated.driver_id) {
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
      await client.query("COMMIT");
      return updated;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  async listOrderHistory(orderId) {
    const res = await this.pool.query(
      "SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at ASC",
      [orderId]
    );
    return res.rows;
  }
  async getPaymentByOrderId(orderId) {
    const res = await this.pool.query(
      "SELECT * FROM payments WHERE order_id = $1 LIMIT 1",
      [orderId]
    );
    if (!res.rows[0]) return null;
    return {
      ...res.rows[0],
      amount: Number(res.rows[0].amount || 0)
    };
  }
  async listChatMessages(orderId) {
    const res = await this.pool.query(
      "SELECT * FROM chat_messages WHERE order_id = $1 ORDER BY created_at ASC",
      [orderId]
    );
    return res.rows;
  }
  async addChatMessage(input) {
    const res = await this.pool.query(
      `INSERT INTO chat_messages (order_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.orderId, input.senderId, input.senderRole, input.body]
    );
    return res.rows[0];
  }
};

// server/seedAdmins.ts
var VALID_ADMIN_ROLES = /* @__PURE__ */ new Set([
  "Super Admin",
  "Admin Operasional",
  "Admin Keuangan",
  "Admin Support"
]);
function resolveAdminRole(raw, fallback) {
  const trimmed = (raw || "").trim();
  return VALID_ADMIN_ROLES.has(trimmed) ? trimmed : fallback;
}
function resolveConfiguredEnvAdmins(env) {
  const specs = [];
  const admin1Email = (env.ADMIN1_EMAIL || env.ADMIN_EMAIL || "").trim().toLowerCase();
  const admin1Password = (env.ADMIN1_PASSWORD || env.ADMIN_PASSWORD || "").trim();
  const admin1Name = (env.ADMIN1_NAME || env.ADMIN_NAME || "Super Admin KamOjek").trim();
  if (admin1Email && admin1Password) {
    specs.push({
      slot: "admin1",
      email: admin1Email,
      password: admin1Password,
      fullName: admin1Name || "Super Admin KamOjek",
      adminRole: "Super Admin",
      enforceRoleOnExisting: true
    });
  }
  const admin2Email = (env.ADMIN2_EMAIL || "").trim().toLowerCase();
  const admin2Password = (env.ADMIN2_PASSWORD || "").trim();
  const admin2Name = (env.ADMIN2_NAME || "Admin 2 KamOjek").trim();
  const admin2Role = resolveAdminRole(env.ADMIN2_ROLE, "Admin Operasional");
  if (admin2Email && admin2Password && admin2Email !== admin1Email) {
    const isPrimary = admin2Email === PRIMARY_SUPER_ADMIN_EMAIL;
    specs.push({
      slot: "admin2",
      email: admin2Email,
      password: admin2Password,
      fullName: admin2Name || "Admin 2 KamOjek",
      adminRole: isPrimary ? "Super Admin" : admin2Role,
      enforceRoleOnExisting: isPrimary
    });
  }
  return specs;
}
async function syncConfiguredEnvAdmins(repo, env = process.env) {
  const specs = resolveConfiguredEnvAdmins(env);
  if (specs.length === 0) return;
  for (const spec of specs) {
    try {
      const existing = await repo.findUserByEmail(spec.email);
      if (!existing) {
        const passwordHash = await hashPassword(spec.password);
        await repo.createUser({
          email: spec.email,
          fullName: spec.fullName,
          passwordHash,
          role: "admin",
          adminRole: spec.adminRole
        });
        logInfo("Akun admin dari environment disinkronkan (baru)", {
          slot: spec.slot,
          email: spec.email,
          adminRole: spec.adminRole
        });
        continue;
      }
      const passwordMatches = await verifyPassword(spec.password, existing.password_hash);
      const isPrimary = spec.email === PRIMARY_SUPER_ADMIN_EMAIL;
      const needsRolePromotion = existing.role !== "admin";
      const needsActive = !existing.is_active;
      const targetAdminRole = isPrimary ? existing.admin_role !== "Super Admin" ? "Super Admin" : void 0 : spec.enforceRoleOnExisting && existing.admin_role !== spec.adminRole ? spec.adminRole : needsRolePromotion ? spec.adminRole : void 0;
      if (!passwordMatches || needsRolePromotion || needsActive || targetAdminRole !== void 0) {
        const nextPasswordHash = passwordMatches ? void 0 : await hashPassword(spec.password);
        await repo.syncAdminCredential(existing.id, {
          ...needsRolePromotion ? { role: "admin" } : {},
          ...needsActive ? { isActive: true } : {},
          ...targetAdminRole !== void 0 ? { adminRole: targetAdminRole } : {},
          ...nextPasswordHash ? { passwordHash: nextPasswordHash } : {}
        });
        logInfo("Akun admin dari environment diperbarui", {
          slot: spec.slot,
          email: spec.email,
          passwordUpdated: !passwordMatches,
          roleUpdated: Boolean(needsRolePromotion || targetAdminRole)
        });
      }
    } catch (err) {
      logError("Gagal menyinkronkan akun admin dari environment", {
        slot: spec.slot,
        email: spec.email,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }
}

// server/index.ts
async function start() {
  const config = loadConfig();
  let repo;
  let storageMode;
  let databaseConfigured = false;
  if (config.databaseUrl) {
    const pgRepo = new PostgresRepository(config.databaseUrl);
    const ok = await pgRepo.ping();
    if (ok) {
      repo = pgRepo;
      storageMode = "postgres";
      databaseConfigured = true;
    } else {
      await pgRepo.close().catch(() => {
      });
      logError(
        "Gagal terhubung ke DATABASE_URL \u2014 server tetap dijalankan dalam mode simulasi (database: belum_terhubung)."
      );
      repo = new MemoryRepository();
      storageMode = "memory";
      databaseConfigured = false;
    }
  } else {
    logInfo(
      "DATABASE_URL belum diatur \u2014 server berjalan dalam mode simulasi (database: belum_terhubung)."
    );
    repo = new MemoryRepository();
    storageMode = "memory";
    databaseConfigured = false;
  }
  await syncConfiguredEnvAdmins(repo);
  if (config.usingEphemeralJwtSecret) {
    logInfo("JWT_SECRET kosong \u2014 memakai secret sementara khusus sesi simulasi/dev.");
  }
  const staticDir = path2.resolve(process.cwd(), "dist");
  const webDistAvailable = fs2.existsSync(path2.join(staticDir, "index.html"));
  const app = createApp({
    config,
    repo,
    storageMode,
    databaseConfigured,
    staticDir
  });
  const server = app.listen(config.port, config.host, () => {
    logInfo("KamOjek server aktif", {
      host: config.host,
      port: config.port,
      nodeEnv: config.nodeEnv,
      storageMode,
      database: databaseConfigured ? "terhubung" : "belum_terhubung",
      webDistAvailable,
      corsOrigins: config.corsOrigins
    });
  });
  const shutdown = async () => {
    logInfo("Mematikan KamOjek server...");
    server.close(async () => {
      await repo.close();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
start().catch((err) => {
  logError("Server gagal dijalankan", { message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
