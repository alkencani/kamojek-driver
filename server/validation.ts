import { z } from 'zod';
import { sanitizePlainText } from './domain.ts';

// Indonesia geographic bounding box
export const latSchema = z
  .number({ message: 'Latitude harus berupa angka.' })
  .finite('Latitude tidak valid.')
  .min(-11.5, 'Latitude berada di luar wilayah Indonesia.')
  .max(6.5, 'Latitude berada di luar wilayah Indonesia.');

export const lngSchema = z
  .number({ message: 'Longitude harus berupa angka.' })
  .finite('Longitude tidak valid.')
  .min(94.5, 'Longitude berada di luar wilayah Indonesia.')
  .max(141.5, 'Longitude berada di luar wilayah Indonesia.');

export const uuidSchema = z.string().uuid('Format ID tidak valid.');

const safeString = (min: number, max: number, label: string) =>
  z
    .string({ message: `${label} wajib diisi.` })
    .transform((v) => sanitizePlainText(v))
    .refine((v) => v.length >= min, `${label} minimal ${min} karakter.`)
    .refine((v) => v.length <= max, `${label} maksimal ${max} karakter.`);

const optionalSafeString = (max: number) =>
  z
    .string()
    .transform((v) => sanitizePlainText(v))
    .refine((v) => v.length <= max, `Teks maksimal ${max} karakter.`)
    .optional();

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(120),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter.')
      .max(100, 'Password maksimal 100 karakter.'),
    fullName: safeString(2, 80, 'Nama lengkap'),
    phone: optionalSafeString(24),
    role: z.enum(['customer', 'driver']).default('customer'),
    // Required when role === 'driver'
    vehicleType: z.enum(['motor', 'mobil']).optional(),
    vehicleModel: optionalSafeString(60),
    plateNumber: optionalSafeString(20),
    city: optionalSafeString(60),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'driver') {
      if (!data.vehicleType) {
        ctx.addIssue({
          code: 'custom',
          path: ['vehicleType'],
          message: 'Jenis kendaraan (motor atau mobil) wajib diisi untuk driver.',
        });
      }
      if (!data.vehicleModel) {
        ctx.addIssue({
          code: 'custom',
          path: ['vehicleModel'],
          message: 'Model kendaraan wajib diisi untuk driver.',
        });
      }
      if (!data.plateNumber) {
        ctx.addIssue({
          code: 'custom',
          path: ['plateNumber'],
          message: 'Nomor plat kendaraan wajib diisi untuk driver.',
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(120),
  password: z.string().min(1, 'Password wajib diisi.').max(100),
});

export const createOrderSchema = z
  .object({
    serviceType: z.enum(['motor', 'mobil', 'kurir', 'food', 'desain', 'jasa', 'ebook']),
    regionCode: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_-]{2,40}$/, 'Kode wilayah tidak valid.')
      .default('default'),
    paymentMethod: z.enum(['tunai', 'qris', 'saldo', 'transfer']).default('tunai'),
    pickup: z
      .object({
        name: safeString(1, 120, 'Nama titik jemput'),
        address: safeString(1, 220, 'Alamat jemput'),
        lat: latSchema,
        lng: lngSchema,
      })
      .optional(),
    destination: z
      .object({
        name: safeString(1, 120, 'Nama tujuan'),
        address: safeString(1, 220, 'Alamat tujuan'),
        lat: latSchema,
        lng: lngSchema,
      })
      .optional(),
    productId: z.string().uuid('Format productId tidak valid.').optional(),
    promoCode: z
      .string()
      .trim()
      .toUpperCase()
      .max(32)
      .optional(),
    // Note: server recomputes all ride/product fares and NEVER trusts client-supplied total.
    // Food item quantities reference server-computed subtotal validation.
    foodItems: z
      .array(
        z.object({
          name: safeString(1, 80, 'Nama menu'),
          unitPrice: z.number().finite().min(1000).max(5_000_000),
          quantity: z.number().int().min(1).max(50),
        })
      )
      .max(30)
      .optional(),
    parcelSize: z.enum(['S', 'M', 'L']).optional(),
    notes: optionalSafeString(400),
  })
  .superRefine((data, ctx) => {
    const needsRoute =
      data.serviceType === 'motor' ||
      data.serviceType === 'mobil' ||
      data.serviceType === 'kurir' ||
      data.serviceType === 'food';

    if (needsRoute) {
      if (!data.pickup) {
        ctx.addIssue({
          code: 'custom',
          path: ['pickup'],
          message: 'Titik jemput wajib diisi untuk layanan ini.',
        });
      }
      if (!data.destination) {
        ctx.addIssue({
          code: 'custom',
          path: ['destination'],
          message: 'Titik tujuan wajib diisi untuk layanan ini.',
        });
      }
    }

    if (
      data.serviceType === 'desain' ||
      data.serviceType === 'jasa' ||
      data.serviceType === 'ebook'
    ) {
      if (!data.productId) {
        ctx.addIssue({
          code: 'custom',
          path: ['productId'],
          message: 'ID produk wajib diisi untuk pesanan desain/jasa/ebook.',
        });
      }
    }

    if (data.serviceType === 'food' && (!data.foodItems || data.foodItems.length === 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['foodItems'],
        message: 'Keranjang makanan minimal berisi 1 item.',
      });
    }
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'baru',
    'diterima',
    'menuju_jemput',
    'berjalan',
    'selesai',
    'dibatalkan',
  ]),
  note: optionalSafeString(250),
});

export const driverStatusSchema = z.object({
  status: z.enum(['online', 'offline', 'sibuk']),
  lat: latSchema.optional(),
  lng: lngSchema.optional(),
  city: optionalSafeString(60),
});

export const chatMessageSchema = z.object({
  body: safeString(1, 1000, 'Pesan chat'),
});

export const upsertProductSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,80}$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.')
    .optional(),
  productType: z.enum(['desain', 'jasa', 'ebook']),
  category: safeString(2, 40, 'Kategori'),
  title: safeString(3, 120, 'Judul'),
  description: optionalSafeString(600).default(''),
  price: z.number().finite().min(0, 'Harga minimal Rp0.').max(100_000_000),
  priceMax: z.number().finite().min(0).max(100_000_000).nullable().optional(),
  fileFormat: optionalSafeString(60),
  pageCount: z.number().int().min(1).max(5000).nullable().optional(),
  estimatedDays: optionalSafeString(40),
  isSample: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const upsertPromoSchema = z.object({
  id: z.string().uuid().optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,32}$/, 'Kode promo harus 3-32 karakter huruf besar/angka.'),
  title: safeString(3, 120, 'Judul promo'),
  discountPercent: z.number().finite().min(0).max(100),
  maxDiscount: z.number().finite().min(0).max(10_000_000).nullable().optional(),
  minOrderAmount: z.number().finite().min(0).max(100_000_000).default(0),
  serviceScope: z
    .enum(['semua', 'motor', 'mobil', 'kurir', 'food', 'desain', 'jasa', 'ebook'])
    .default('semua'),
  validUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal berlaku harus YYYY-MM-DD.'),
  isActive: z.boolean().optional().default(true),
});

export const upsertTariffSchema = z.object({
  regionCode: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,40}$/, 'Kode wilayah tidak valid.'),
  regionName: safeString(2, 80, 'Nama wilayah'),
  serviceType: z.enum(['motor', 'mobil', 'kurir', 'food']),
  baseFare: z.number().finite().min(0).max(5_000_000),
  perKmRate: z.number().finite().min(0).max(500_000),
  minFare: z.number().finite().min(0).max(5_000_000),
  serviceFee: z.number().finite().min(0).max(500_000).default(0),
  isActive: z.boolean().optional().default(true),
});

export const adminDriverUpdateSchema = z.object({
  status: z.enum(['online', 'offline', 'sibuk']).optional(),
  verifiedByAdmin: z.boolean().optional(),
  city: optionalSafeString(60),
  vehicleModel: optionalSafeString(60),
});
