import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../app.ts';
import { hashPassword } from '../auth.ts';
import { ServerConfig } from '../config.ts';
import {
  calculateRideFareFromTariff,
  canRoleTransitionStatus,
  canTransitionStatus,
  sanitizePlainText,
} from '../domain.ts';
import { MemoryRepository } from '../repositories/memoryRepository.ts';
import { syncConfiguredEnvAdmins } from '../seedAdmins.ts';
import { createOrderSchema, registerSchema } from '../validation.ts';

function makeTestConfig(): ServerConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    nodeEnv: 'test',
    appVersion: '1.0.0',
    databaseUrl: '',
    jwtSecret: 'test-only-signing-key-not-used-in-production-32bytes',
    jwtExpiresIn: '1h',
    corsOrigins: ['http://localhost:3000'],
    usingEphemeralJwtSecret: false,
  };
}

async function startTestServer() {
  const repo = new MemoryRepository();
  const config = makeTestConfig();
  const app = createApp({ config, repo, storageMode: 'memory' });
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  // Seed one admin directly into memory repo (never via public register route)
  await repo.createUser({
    email: 'admin@kamojek.test',
    fullName: 'Admin Test',
    passwordHash: await hashPassword('AdminStrongTest!99'),
    role: 'admin',
  });

  const api = async (
    path: string,
    opts: { method?: string; token?: string; body?: unknown } = {}
  ) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method || 'GET',
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json: json as Record<string, any> };
  };

  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });

  return { repo, api, close };
}

test('Validation rejects coordinates outside Indonesia and sanitizes control chars', () => {
  const badCoord = createOrderSchema.safeParse({
    serviceType: 'motor',
    pickup: { name: 'A', address: 'B', lat: 48.8566, lng: 2.3522 }, // Paris
    destination: { name: 'C', address: 'D', lat: -6.2, lng: 106.84 },
  });
  assert.equal(badCoord.success, false);

  const sanitized = sanitizePlainText('Halo\u0000  KamOjek\n\tIndonesia');
  assert.equal(sanitized, 'Halo KamOjek Indonesia');

  const regBadDriver = registerSchema.safeParse({
    email: 'drv@test.id',
    password: 'Password123!',
    fullName: 'Driver Baru',
    role: 'driver',
  });
  assert.equal(regBadDriver.success, false);
});

test('Order status transition rules enforce strict sequence and role access', () => {
  assert.equal(canTransitionStatus('baru', 'diterima'), true);
  assert.equal(canTransitionStatus('baru', 'selesai'), false);
  assert.equal(canTransitionStatus('selesai', 'dibatalkan'), false);

  assert.equal(canRoleTransitionStatus('customer', 'baru', 'dibatalkan', 'motor').allowed, true);
  assert.equal(canRoleTransitionStatus('customer', 'berjalan', 'dibatalkan', 'motor').allowed, false);
  assert.equal(canRoleTransitionStatus('customer', 'diterima', 'selesai', 'motor').allowed, false);
  assert.equal(canRoleTransitionStatus('driver', 'diterima', 'menuju_jemput', 'motor').allowed, true);
  assert.equal(canRoleTransitionStatus('driver', 'diterima', 'berjalan', 'desain').allowed, false);
  assert.equal(canRoleTransitionStatus('admin', 'diterima', 'berjalan', 'desain').allowed, true);
});

test('Server fare calculator enforces minFare and ignores negative extra', () => {
  const calc = calculateRideFareFromTariff(
    {
      id: 't1',
      region_code: 'jakarta',
      region_name: 'Jakarta',
      service_type: 'motor',
      base_fare: 6000,
      per_km_rate: 2800,
      min_fare: 10000,
      service_fee: 0,
      is_active: true,
      created_at: '',
      updated_at: '',
    },
    0.5,
    -5000
  );
  assert.equal(calc.subtotal, 10000);
});

test('Full HTTP flow: health, auth, RBAC, atomic driver claim, sync status, chat privacy', async () => {
  const { api, close } = await startTestServer();
  try {
    // 1. Health check
    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.status, 'ok');
    assert.equal(health.json.databaseConnected, true);

    // 2. Public catalogs readable without auth
    assert.equal((await api('/api/tariffs')).status, 200);
    assert.equal((await api('/api/products')).status, 200);
    assert.equal((await api('/api/promos')).status, 200);

    // 3. Register customer + 2 motor drivers + 1 unrelated customer
    const custRes = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'budi@kamojek.test',
        password: 'CustomerPass!1',
        fullName: 'Budi Santoso',
        role: 'customer',
      },
    });
    assert.equal(custRes.status, 201);
    const custToken = custRes.json.token as string;

    const otherCustRes = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'lain@kamojek.test',
        password: 'CustomerPass!2',
        fullName: 'Pengguna Lain',
        role: 'customer',
      },
    });
    const otherCustToken = otherCustRes.json.token as string;

    // Self-register as admin must fail validation
    const badAdminReg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'hacker@kamojek.test',
        password: 'Password123!',
        fullName: 'Nope',
        role: 'admin',
      },
    });
    assert.equal(badAdminReg.status, 400);

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@kamojek.test', password: 'AdminStrongTest!99' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.json.token as string;

    const drv1Res = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'drv1@kamojek.test',
        password: 'DriverPass!1',
        fullName: 'Driver Satu',
        role: 'driver',
        vehicleType: 'motor',
        vehicleModel: 'Honda Vario',
        plateNumber: 'B 1111 KM',
        city: 'Jakarta',
      },
    });
    assert.equal(drv1Res.status, 201);
    assert.equal(drv1Res.json.token, null);
    assert.equal(drv1Res.json.pendingVerification, true);

    const drv2Res = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'drv2@kamojek.test',
        password: 'DriverPass!2',
        fullName: 'Driver Dua',
        role: 'driver',
        vehicleType: 'motor',
        vehicleModel: 'Yamaha NMAX',
        plateNumber: 'B 2222 KM',
        city: 'Jakarta',
      },
    });
    assert.equal(drv2Res.status, 201);
    assert.equal(drv2Res.json.token, null);

    // Admin approves both drivers before they can log in
    assert.equal(
      (
        await api(`/api/admin/drivers/${drv1Res.json.user.id}/verify`, {
          method: 'PATCH',
          token: adminToken,
          body: { decision: 'approved' },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await api(`/api/admin/drivers/${drv2Res.json.user.id}/verify`, {
          method: 'PATCH',
          token: adminToken,
          body: { decision: 'approved' },
        })
      ).status,
      200
    );

    const drv1Login = await api('/api/driver/login', {
      method: 'POST',
      body: { email: 'drv1@kamojek.test', password: 'DriverPass!1' },
    });
    assert.equal(drv1Login.status, 200);
    const drv1Token = drv1Login.json.token as string;

    const drv2Login = await api('/api/driver/login', {
      method: 'POST',
      body: { email: 'drv2@kamojek.test', password: 'DriverPass!2' },
    });
    assert.equal(drv2Login.status, 200);
    const drv2Token = drv2Login.json.token as string;

    // 4. RBAC blocks unauthorized roles
    assert.equal((await api('/api/admin/orders', { token: custToken })).status, 403);
    assert.equal((await api('/api/admin/orders', { token: drv1Token })).status, 403);
    assert.equal((await api('/api/driver/orders/available', { token: custToken })).status, 403);
    assert.equal((await api('/api/admin/orders', { token: adminToken })).status, 200);

    // 5. Customer creates motor order with promo (server computes real fare, ignores client price)
    const createOrderRes = await api('/api/orders', {
      method: 'POST',
      token: custToken,
      body: {
        serviceType: 'motor',
        regionCode: 'jakarta',
        paymentMethod: 'tunai',
        pickup: {
          name: 'Stasiun Gambir',
          address: 'Jakarta Pusat',
          lat: -6.1767,
          lng: 106.8306,
        },
        destination: {
          name: 'Grand Indonesia',
          address: 'Jl. M.H. Thamrin',
          lat: -6.1951,
          lng: 106.8204,
        },
        promoCode: 'KAMOJBARU',
        totalAmount: 1, // tampered client price — must be ignored!
      },
    });
    assert.equal(createOrderRes.status, 201);
    const orderId = createOrderRes.json.order.id as string;
    assert.ok(createOrderRes.json.order.total_amount >= 8000);
    assert.ok(createOrderRes.json.order.discount_amount > 0);

    // 6. Both drivers go online and see the incoming order
    assert.equal(
      (await api('/api/driver/status', { method: 'PATCH', token: drv1Token, body: { status: 'online' } })).status,
      200
    );
    assert.equal(
      (await api('/api/driver/status', { method: 'PATCH', token: drv2Token, body: { status: 'online' } })).status,
      200
    );
    const avail1 = await api('/api/driver/orders/available', { token: drv1Token });
    assert.equal(avail1.json.orders.length, 1);

    // 7. Concurrent atomic claim: exactly ONE driver wins (200), the other gets 409
    const [claim1, claim2] = await Promise.all([
      api(`/api/driver/orders/${orderId}/accept`, { method: 'POST', token: drv1Token }),
      api(`/api/driver/orders/${orderId}/accept`, { method: 'POST', token: drv2Token }),
    ]);
    const statuses = [claim1.status, claim2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const winnerToken = claim1.status === 200 ? drv1Token : drv2Token;
    const loserToken = claim1.status === 200 ? drv2Token : drv1Token;

    // 8. Sequential status transitions + sync check
    const badJump = await api(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      token: winnerToken,
      body: { status: 'selesai' },
    });
    assert.equal(badJump.status, 400);

    assert.equal(
      (await api(`/api/orders/${orderId}/status`, { method: 'PATCH', token: winnerToken, body: { status: 'menuju_jemput' } })).status,
      200
    );
    assert.equal(
      (await api(`/api/orders/${orderId}/status`, { method: 'PATCH', token: winnerToken, body: { status: 'berjalan' } })).status,
      200
    );
    assert.equal(
      (await api(`/api/orders/${orderId}/status`, { method: 'PATCH', token: winnerToken, body: { status: 'selesai' } })).status,
      200
    );

    const statusRes = await api(`/api/orders/${orderId}/status`, { token: custToken });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.status, 'selesai');
    assert.equal(statusRes.json.history.length, 5);

    // 9. Chat privacy: participants + admin allowed; unrelated customer/loser driver blocked
    assert.equal(
      (await api(`/api/orders/${orderId}/messages`, { method: 'POST', token: custToken, body: { body: 'Halo driver!' } })).status,
      201
    );
    assert.equal(
      (await api(`/api/orders/${orderId}/messages`, { method: 'POST', token: winnerToken, body: { body: 'Siap, meluncur.' } })).status,
      201
    );
    assert.equal(
      (await api(`/api/orders/${orderId}/messages`, { token: otherCustToken })).status,
      403
    );
    assert.equal(
      (await api(`/api/orders/${orderId}/messages`, { token: loserToken })).status,
      403
    );
    const adminChat = await api(`/api/orders/${orderId}/messages`, { token: adminToken });
    assert.equal(adminChat.status, 200);
    assert.equal(adminChat.json.messages.length, 2);
  } finally {
    await close();
  }
});

test('Real Tim Admin: DB-backed /api/admin/login, bcrypt hashing, unique email, and primary Super Admin protection', async () => {
  const { repo, api, close } = await startTestServer();
  try {
    // Seed primary Super Admin (alkencanistore@gmail.com) in memory repo for test verification
    const primaryRes = await repo.createUser({
      email: 'alkencanistore@gmail.com',
      fullName: 'Super Admin Utama',
      passwordHash: await hashPassword('PrimaryTestPass!99'),
      role: 'admin',
      adminRole: 'Super Admin',
    });
    const primaryId = primaryRes.user.id;

    // 1. Primary admin can login via /api/admin/login
    const loginRes = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'alkencanistore@gmail.com', password: 'PrimaryTestPass!99' },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json.user.admin_role, 'Super Admin');
    assert.equal(loginRes.json.user.is_primary_super_admin, true);
    assert.equal(loginRes.json.user.password_hash, undefined);
    const primaryToken = loginRes.json.token as string;

    // 2. Customer role cannot login to /api/admin/login
    await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'pelanggan@kamojek.test',
        password: 'CustomerPass!1',
        fullName: 'Pelanggan Biasa',
        role: 'customer',
      },
    });
    const nonAdminLogin = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'pelanggan@kamojek.test', password: 'CustomerPass!1' },
    });
    assert.equal(nonAdminLogin.status, 401);

    // 3. Reject password < 8 chars when adding admin
    const shortPassRes = await api('/api/admin/team', {
      method: 'POST',
      token: primaryToken,
      body: {
        fullName: 'Admin Baru',
        email: 'ops@kamojek.test',
        password: 'short',
        adminRole: 'Admin Operasional',
      },
    });
    assert.equal(shortPassRes.status, 400);

    // 4. Create real secondary admin; verify bcrypt hash stored and never returned
    const createRes = await api('/api/admin/team', {
      method: 'POST',
      token: primaryToken,
      body: {
        fullName: 'Admin Operasional Satu',
        email: 'ops@kamojek.test',
        password: 'OpsAdminStrong!88',
        adminRole: 'Admin Operasional',
      },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.json.admin.email, 'ops@kamojek.test');
    assert.equal(createRes.json.admin.admin_role, 'Admin Operasional');
    assert.equal(createRes.json.admin.password_hash, undefined);
    assert.equal(createRes.json.admin.password, undefined);

    const createdId = createRes.json.admin.id as string;
    const storedUser = await repo.findUserById(createdId);
    assert.ok(storedUser);
    assert.ok(storedUser.password_hash.startsWith('$2'));
    assert.notEqual(storedUser.password_hash, 'OpsAdminStrong!88');

    // 5. Duplicate email must fail with 409
    const dupRes = await api('/api/admin/team', {
      method: 'POST',
      token: primaryToken,
      body: {
        fullName: 'Duplikat Admin',
        email: 'OPS@kamojek.test',
        password: 'AnotherStrong!99',
        adminRole: 'Admin Support',
      },
    });
    assert.equal(dupRes.status, 409);

    // 6. Newly added admin can login at /api/admin/login and fetch /api/admin/team
    const newAdminLogin = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'ops@kamojek.test', password: 'OpsAdminStrong!88' },
    });
    assert.equal(newAdminLogin.status, 200);
    const newAdminToken = newAdminLogin.json.token as string;
    const listRes = await api('/api/admin/team', { token: newAdminToken });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json.admins.length, 3);
    for (const a of listRes.json.admins) {
      assert.equal(a.password_hash, undefined);
    }

    // 7. Primary Super Admin (alkencanistore@gmail.com) CANNOT be role-changed or deleted
    const patchPrimary = await api(`/api/admin/team/${primaryId}`, {
      method: 'PATCH',
      token: newAdminToken,
      body: { adminRole: 'Admin Support' },
    });
    assert.equal(patchPrimary.status, 403);

    const deletePrimary = await api(`/api/admin/team/${primaryId}`, {
      method: 'DELETE',
      token: newAdminToken,
    });
    assert.equal(deletePrimary.status, 403);

    // 8. Self-delete blocked (400), primary deleting secondary succeeds (200)
    const selfDelete = await api(`/api/admin/team/${createdId}`, {
      method: 'DELETE',
      token: newAdminToken,
    });
    assert.equal(selfDelete.status, 400);

    const patchSecondary = await api(`/api/admin/team/${createdId}`, {
      method: 'PATCH',
      token: primaryToken,
      body: { adminRole: 'Admin Keuangan' },
    });
    assert.equal(patchSecondary.status, 200);
    assert.equal(patchSecondary.json.admin.admin_role, 'Admin Keuangan');

    const deleteSecondary = await api(`/api/admin/team/${createdId}`, {
      method: 'DELETE',
      token: primaryToken,
    });
    assert.equal(deleteSecondary.status, 200);

    const deletedLogin = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'ops@kamojek.test', password: 'OpsAdminStrong!88' },
    });
    assert.equal(deletedLogin.status, 401);
  } finally {
    await close();
  }
});

test('Real Driver Registration with 5 photos, admin approval gate, document security, and Daftar Driver sync', async () => {
  const { repo, api, close } = await startTestServer();
  // Create baseUrl manually from another request using fetch isn't exposed directly; reuse api + verify raw fetch on admin endpoints via repo/app
  void repo;

  const TINY_PNG_DATA_URL =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const jpgBytes = Buffer.alloc(72, 0);
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]).copy(
    jpgBytes,
    0
  );
  jpgBytes[70] = 0xff;
  jpgBytes[71] = 0xd9;
  const TINY_JPG_DATA_URL = `data:image/jpeg;base64,${jpgBytes.toString('base64')}`;

  try {
    const adminLogin = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'admin@kamojek.test', password: 'AdminStrongTest!99' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.json.token as string;

    // 1. Fresh DB starts with zero sample drivers and zero sample applicants
    const initialDrivers = await api('/api/admin/drivers', { token: adminToken });
    assert.equal(initialDrivers.status, 200);
    assert.equal(initialDrivers.json.drivers.length, 0);

    const initialApplicants = await api('/api/admin/driver-applicants', { token: adminToken });
    assert.equal(initialApplicants.status, 200);
    assert.equal(initialApplicants.json.applicants.length, 0);

    // 2. Reject non-image / spoofed magic bytes (SVG or fake header)
    const spoofedRes = await api('/api/driver/register', {
      method: 'POST',
      body: {
        fullName: 'Penipu SVG',
        email: 'svg@kamojek.test',
        phone: '081234567890',
        password: 'DriverStrong!99',
        vehicleType: 'motor',
        vehicleModel: 'Honda Beat',
        plateNumber: 'B 9999 SVG',
        city: 'Jakarta',
        documents: {
          profil: { dataUrl: 'data:image/png;base64,PHN2Zz48L3N2Zz4=', fileName: 'profil.png' },
          ktp: { dataUrl: TINY_PNG_DATA_URL, fileName: 'ktp.png' },
          sim: { dataUrl: TINY_PNG_DATA_URL, fileName: 'sim.png' },
          stnk: { dataUrl: TINY_PNG_DATA_URL, fileName: 'stnk.png' },
          skck: { dataUrl: TINY_PNG_DATA_URL, fileName: 'skck.png' },
        },
      },
    });
    assert.equal(spoofedRes.status, 400);

    // 3. Register real kurir applicant with 5 valid photos (JPEG + PNG)
    const regRes = await api('/api/driver/register', {
      method: 'POST',
      body: {
        fullName: 'Rizky Kurir Nyata',
        email: 'rizky.kurir@kamojek.test',
        phone: '081298765432',
        password: 'KurirStrong!88',
        vehicleType: 'kurir',
        vehicleModel: 'Suzuki Nex II',
        plateNumber: 'b 7711 kmo',
        city: 'Bandung',
        documents: {
          profil: { dataUrl: TINY_JPG_DATA_URL, fileName: 'profil.jpg' },
          ktp: { dataUrl: TINY_PNG_DATA_URL, fileName: 'ktp.png' },
          sim: { dataUrl: TINY_PNG_DATA_URL, fileName: 'sim.png' },
          stnk: { dataUrl: TINY_PNG_DATA_URL, fileName: 'stnk.png' },
          skck: { dataUrl: TINY_JPG_DATA_URL, fileName: 'skck.jpg' },
        },
      },
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.json.pendingVerification, true);
    assert.equal(regRes.json.token, undefined);
    const driverUserId = regRes.json.applicant.user_id as string;
    assert.equal(regRes.json.applicant.plate_number, 'B 7711 KMO');

    // Stored password must be bcrypt hash, never plaintext
    const storedUser = await repo.findUserById(driverUserId);
    assert.ok(storedUser);
    assert.ok(storedUser.password_hash.startsWith('$2'));
    assert.notEqual(storedUser.password_hash, 'KurirStrong!88');

    // 4. Pending driver CANNOT log in yet
    const pendingLogin = await api('/api/driver/login', {
      method: 'POST',
      body: { email: 'rizky.kurir@kamojek.test', password: 'KurirStrong!88' },
    });
    assert.equal(pendingLogin.status, 403);
    assert.match(String(pendingLogin.json.error), /menunggu verifikasi Admin/i);

    // 5. Admin sees applicant with all 5 photos; approved Daftar Driver still 0
    const appsRes = await api('/api/admin/driver-applicants?status=pending', {
      token: adminToken,
    });
    assert.equal(appsRes.status, 200);
    assert.equal(appsRes.json.applicants.length, 1);
    assert.deepEqual(appsRes.json.applicants[0].documents.sort(), [
      'ktp',
      'profil',
      'sim',
      'skck',
      'stnk',
    ]);
    assert.equal(appsRes.json.applicants[0].password_hash, undefined);

    const driversBeforeApprove = await api('/api/admin/drivers', { token: adminToken });
    assert.equal(driversBeforeApprove.json.drivers.length, 0);

    // Verify uploaded binary document exists in repo and rejects unauthenticated requests
    const unauthDocRes = await api(`/api/admin/drivers/${driverUserId}/documents/ktp`);
    assert.equal(unauthDocRes.status, 401);
    const storedKtp = await repo.getDriverDocument(driverUserId, 'ktp');
    assert.ok(storedKtp);
    assert.equal(storedKtp.mime_type, 'image/png');
    assert.ok(storedKtp.image_data.length > 0);

    // 6. Admin rejects applicant -> driver blocked from login with clear reason
    const rejectRes = await api(`/api/admin/drivers/${driverUserId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { decision: 'rejected', reason: 'Foto KTP buram' },
    });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.json.driver.verification_status, 'rejected');

    const rejectedLogin = await api('/api/driver/login', {
      method: 'POST',
      body: { email: 'rizky.kurir@kamojek.test', password: 'KurirStrong!88' },
    });
    assert.equal(rejectedLogin.status, 403);
    assert.match(String(rejectedLogin.json.error), /Foto KTP buram/);

    // 7. Admin approves applicant -> appears in Daftar Driver, disappears from pending, can login!
    const approveRes = await api(`/api/admin/drivers/${driverUserId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { decision: 'approved' },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.json.driver.verification_status, 'approved');

    const pendingAfter = await api('/api/admin/driver-applicants?status=pending', {
      token: adminToken,
    });
    assert.equal(pendingAfter.json.applicants.length, 0);

    const driversAfter = await api('/api/admin/drivers', { token: adminToken });
    assert.equal(driversAfter.json.drivers.length, 1);
    assert.equal(driversAfter.json.drivers[0].full_name, 'Rizky Kurir Nyata');

    const approvedLogin = await api('/api/driver/login', {
      method: 'POST',
      body: { email: 'rizky.kurir@kamojek.test', password: 'KurirStrong!88' },
    });
    assert.equal(approvedLogin.status, 200);
    assert.ok(typeof approvedLogin.json.token === 'string' && approvedLogin.json.token.length > 10);

    // 8. Admin updates driver rating_override & deletes driver -> Daftar Driver back to 0
    const patchDriver = await api(`/api/admin/drivers/${driverUserId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { ratingOverride: 4.95, status: 'online' },
    });
    assert.equal(patchDriver.status, 200);
    assert.equal(patchDriver.json.driverProfile.rating_override, 4.95);
    assert.equal(patchDriver.json.driverProfile.status, 'online');

    const deleteDriver = await api(`/api/admin/drivers/${driverUserId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteDriver.status, 200);

    const driversAfterDelete = await api('/api/admin/drivers', { token: adminToken });
    assert.equal(driversAfterDelete.json.drivers.length, 0);
  } finally {
    await close();
  }
});

test('Environment admin seeding: ADMIN1 & ADMIN2 upsert, password update sync, and legacy ADMIN fallback', async () => {
  const { repo, api, close } = await startTestServer();
  try {
    // 1. Seed ADMIN1 & ADMIN2 from env object
    const envInitial: NodeJS.ProcessEnv = {
      ADMIN1_EMAIL: 'alkencanistore@gmail.com',
      ADMIN1_PASSWORD: 'EnvAdmin1Initial!99',
      ADMIN2_EMAIL: 'jasadesainerkamoj@gmail.com',
      ADMIN2_PASSWORD: 'EnvAdmin2Initial!88',
    };
    await syncConfiguredEnvAdmins(repo, envInitial);

    // Both ADMIN1 and ADMIN2 can login via /api/admin/login
    const login1 = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'alkencanistore@gmail.com', password: 'EnvAdmin1Initial!99' },
    });
    assert.equal(login1.status, 200);
    assert.equal(login1.json.user.admin_role, 'Super Admin');
    assert.equal(login1.json.user.is_primary_super_admin, true);
    assert.equal(login1.json.user.password_hash, undefined);

    const login2 = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'jasadesainerkamoj@gmail.com', password: 'EnvAdmin2Initial!88' },
    });
    assert.equal(login2.status, 200);
    assert.equal(login2.json.user.email, 'jasadesainerkamoj@gmail.com');
    assert.equal(login2.json.user.role, 'admin');
    assert.equal(login2.json.user.password_hash, undefined);

    // Verify hashes are stored with bcrypt (never plaintext)
    const dbAdmin1 = await repo.findUserByEmail('alkencanistore@gmail.com');
    const dbAdmin2 = await repo.findUserByEmail('jasadesainerkamoj@gmail.com');
    assert.ok(dbAdmin1?.password_hash.startsWith('$2'));
    assert.ok(dbAdmin2?.password_hash.startsWith('$2'));

    // 2. When env passwords change, restart sync updates hashes in DB
    const envRotated: NodeJS.ProcessEnv = {
      ADMIN1_EMAIL: 'alkencanistore@gmail.com',
      ADMIN1_PASSWORD: 'EnvAdmin1Rotated!77',
      ADMIN2_EMAIL: 'jasadesainerkamoj@gmail.com',
      ADMIN2_PASSWORD: 'EnvAdmin2Rotated!66',
    };
    await syncConfiguredEnvAdmins(repo, envRotated);

    // Old passwords fail (401), new passwords succeed (200)
    const oldLogin2 = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'jasadesainerkamoj@gmail.com', password: 'EnvAdmin2Initial!88' },
    });
    assert.equal(oldLogin2.status, 401);

    const rotatedLogin1 = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'alkencanistore@gmail.com', password: 'EnvAdmin1Rotated!77' },
    });
    assert.equal(rotatedLogin1.status, 200);

    const rotatedLogin2 = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'jasadesainerkamoj@gmail.com', password: 'EnvAdmin2Rotated!66' },
    });
    assert.equal(rotatedLogin2.status, 200);

    // 3. Legacy ADMIN_EMAIL / ADMIN_PASSWORD fallback works when ADMIN1_* is absent
    await syncConfiguredEnvAdmins(repo, {
      ADMIN_EMAIL: 'legacy.admin@kamojek.test',
      ADMIN_PASSWORD: 'LegacyFallbackPass!55',
    });
    const legacyLogin = await api('/api/admin/login', {
      method: 'POST',
      body: { email: 'legacy.admin@kamojek.test', password: 'LegacyFallbackPass!55' },
    });
    assert.equal(legacyLogin.status, 200);
    assert.equal(legacyLogin.json.user.admin_role, 'Super Admin');
  } finally {
    await close();
  }
});
