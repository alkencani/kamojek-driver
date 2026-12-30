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
    const drv1Token = drv1Res.json.token as string;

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
    const drv2Token = drv2Res.json.token as string;

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@kamojek.test', password: 'AdminStrongTest!99' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.json.token as string;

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
