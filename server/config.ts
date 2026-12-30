import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral fallback strictly for local dev/test when JWT_SECRET is unset (never a hardcoded secret)
const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

export interface ServerConfig {
  port: number;
  host: string;
  nodeEnv: string;
  appVersion: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigins: string[];
  usingEphemeralJwtSecret: boolean;
}

export function loadConfig(): ServerConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000';
  const corsOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*');

  // Include Railway's auto-provided public domain when available (never wildcard '*')
  const railwayDomain = (process.env.RAILWAY_PUBLIC_DOMAIN || '').trim();
  if (railwayDomain) {
    const railwayOrigin = railwayDomain.startsWith('http')
      ? railwayDomain
      : `https://${railwayDomain}`;
    if (!corsOrigins.includes(railwayOrigin)) {
      corsOrigins.push(railwayOrigin);
    }
  }

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  const envJwtSecret = (process.env.JWT_SECRET || '').trim();
  const isProd = nodeEnv === 'production';

  if (isProd && envJwtSecret && envJwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET wajib diisi minimal 32 karakter pada mode production.'
    );
  }

  if (isProd && databaseUrl && envJwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET wajib diisi minimal 32 karakter saat DATABASE_URL aktif pada mode production.'
    );
  }

  return {
    port: Math.max(1, Number(process.env.PORT) || 4000),
    host: (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0',
    nodeEnv,
    appVersion: (process.env.npm_package_version || '1.0.0').trim() || '1.0.0',
    databaseUrl,
    jwtSecret: envJwtSecret || EPHEMERAL_DEV_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
    corsOrigins,
    usingEphemeralJwtSecret: !envJwtSecret,
  };
}

const REDACTED_KEYS = new Set([
  'password',
  'password_hash',
  'passwordHash',
  'authorization',
  'token',
  'jwt',
  'secret',
  'jwt_secret',
  'database_url',
  'api_key',
  'apikey',
]);

export function sanitizeForLog(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sanitizeForLog);

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      out[k] = sanitizeForLog(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function logInfo(message: string, meta?: Record<string, unknown>): void {
  const payload = {
    level: 'info',
    time: new Date().toISOString(),
    message,
    ...(meta ? { meta: sanitizeForLog(meta) } : {}),
  };
  console.log(JSON.stringify(payload));
}

export function logError(message: string, meta?: Record<string, unknown>): void {
  const payload = {
    level: 'error',
    time: new Date().toISOString(),
    message,
    ...(meta ? { meta: sanitizeForLog(meta) } : {}),
  };
  console.error(JSON.stringify(payload));
}
