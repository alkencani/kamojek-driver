import { hashPassword, verifyPassword } from './auth.ts';
import { logError, logInfo } from './config.ts';
import { DataRepository } from './repositories/types.ts';
import { AdminSubRole, PRIMARY_SUPER_ADMIN_EMAIL } from './types.ts';

interface EnvAdminSpec {
  slot: 'admin1' | 'admin2';
  email: string;
  password: string;
  fullName: string;
  adminRole: AdminSubRole;
  enforceRoleOnExisting: boolean;
}

const VALID_ADMIN_ROLES: ReadonlySet<AdminSubRole> = new Set([
  'Super Admin',
  'Admin Operasional',
  'Admin Keuangan',
  'Admin Support',
]);

function resolveAdminRole(raw: string | undefined, fallback: AdminSubRole): AdminSubRole {
  const trimmed = (raw || '').trim() as AdminSubRole;
  return VALID_ADMIN_ROLES.has(trimmed) ? trimmed : fallback;
}

export function resolveConfiguredEnvAdmins(env: NodeJS.ProcessEnv): EnvAdminSpec[] {
  const specs: EnvAdminSpec[] = [];

  // Admin 1: prefer ADMIN1_EMAIL / ADMIN1_PASSWORD; fallback to legacy ADMIN_EMAIL / ADMIN_PASSWORD
  const admin1Email = (env.ADMIN1_EMAIL || env.ADMIN_EMAIL || '').trim().toLowerCase();
  const admin1Password = (env.ADMIN1_PASSWORD || env.ADMIN_PASSWORD || '').trim();
  const admin1Name = (
    env.ADMIN1_NAME ||
    env.ADMIN_NAME ||
    'Super Admin KamOjek'
  ).trim();

  if (admin1Email && admin1Password) {
    specs.push({
      slot: 'admin1',
      email: admin1Email,
      password: admin1Password,
      fullName: admin1Name || 'Super Admin KamOjek',
      adminRole: 'Super Admin',
      enforceRoleOnExisting: true,
    });
  }

  // Admin 2: ADMIN2_EMAIL / ADMIN2_PASSWORD
  const admin2Email = (env.ADMIN2_EMAIL || '').trim().toLowerCase();
  const admin2Password = (env.ADMIN2_PASSWORD || '').trim();
  const admin2Name = (env.ADMIN2_NAME || 'Admin 2 KamOjek').trim();
  const admin2Role = resolveAdminRole(env.ADMIN2_ROLE, 'Admin Operasional');

  if (admin2Email && admin2Password && admin2Email !== admin1Email) {
    const isPrimary = admin2Email === PRIMARY_SUPER_ADMIN_EMAIL;
    specs.push({
      slot: 'admin2',
      email: admin2Email,
      password: admin2Password,
      fullName: admin2Name || 'Admin 2 KamOjek',
      adminRole: isPrimary ? 'Super Admin' : admin2Role,
      enforceRoleOnExisting: isPrimary,
    });
  }

  return specs;
}

/**
 * Idempotently upsert/synchronize configured environment admins into the database on server startup.
 * Updates bcrypt password hashes whenever the environment password changes.
 * Never logs any password, hash, or raw environment secret.
 */
export async function syncConfiguredEnvAdmins(
  repo: DataRepository,
  env: NodeJS.ProcessEnv = process.env
): Promise<void> {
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
          role: 'admin',
          adminRole: spec.adminRole,
        });
        logInfo('Akun admin dari environment disinkronkan (baru)', {
          slot: spec.slot,
          email: spec.email,
          adminRole: spec.adminRole,
        });
        continue;
      }

      const passwordMatches = await verifyPassword(spec.password, existing.password_hash);
      const isPrimary = spec.email === PRIMARY_SUPER_ADMIN_EMAIL;
      const needsRolePromotion = existing.role !== 'admin';
      const needsActive = !existing.is_active;
      const targetAdminRole: AdminSubRole | undefined = isPrimary
        ? existing.admin_role !== 'Super Admin'
          ? 'Super Admin'
          : undefined
        : spec.enforceRoleOnExisting && existing.admin_role !== spec.adminRole
          ? spec.adminRole
          : needsRolePromotion
            ? spec.adminRole
            : undefined;

      if (!passwordMatches || needsRolePromotion || needsActive || targetAdminRole !== undefined) {
        const nextPasswordHash = passwordMatches ? undefined : await hashPassword(spec.password);
        await repo.syncAdminCredential(existing.id, {
          ...(needsRolePromotion ? { role: 'admin' } : {}),
          ...(needsActive ? { isActive: true } : {}),
          ...(targetAdminRole !== undefined ? { adminRole: targetAdminRole } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        });
        logInfo('Akun admin dari environment diperbarui', {
          slot: spec.slot,
          email: spec.email,
          passwordUpdated: !passwordMatches,
          roleUpdated: Boolean(needsRolePromotion || targetAdminRole),
        });
      }
    } catch (err) {
      logError('Gagal menyinkronkan akun admin dari environment', {
        slot: spec.slot,
        email: spec.email,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
