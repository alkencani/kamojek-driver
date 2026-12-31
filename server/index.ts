import fs from 'fs';
import path from 'path';
import { createApp } from './app.ts';
import { loadConfig, logError, logInfo } from './config.ts';
import { MemoryRepository } from './repositories/memoryRepository.ts';
import { PostgresRepository } from './repositories/postgresRepository.ts';
import { DataRepository } from './repositories/types.ts';
import { syncConfiguredEnvAdmins } from './seedAdmins.ts';

async function start() {
  const config = loadConfig();

  let repo: DataRepository;
  let storageMode: 'postgres' | 'memory';
  let databaseConfigured = false;

  if (config.databaseUrl) {
    const pgRepo = new PostgresRepository(config.databaseUrl);
    const ok = await pgRepo.ping();
    if (ok) {
      repo = pgRepo;
      storageMode = 'postgres';
      databaseConfigured = true;
    } else {
      await pgRepo.close().catch(() => {});
      logError(
        'Gagal terhubung ke DATABASE_URL — server tetap dijalankan dalam mode simulasi (database: belum_terhubung).'
      );
      repo = new MemoryRepository();
      storageMode = 'memory';
      databaseConfigured = false;
    }
  } else {
    logInfo(
      'DATABASE_URL belum diatur — server berjalan dalam mode simulasi (database: belum_terhubung).'
    );
    repo = new MemoryRepository();
    storageMode = 'memory';
    databaseConfigured = false;
  }

  await syncConfiguredEnvAdmins(repo);

  if (config.usingEphemeralJwtSecret) {
    logInfo('JWT_SECRET kosong — memakai secret sementara khusus sesi simulasi/dev.');
  }

  const staticDir = path.resolve(process.cwd(), 'dist');
  const webDistAvailable = fs.existsSync(path.join(staticDir, 'index.html'));

  const app = createApp({
    config,
    repo,
    storageMode,
    databaseConfigured,
    staticDir,
  });

  const server = app.listen(config.port, config.host, () => {
    logInfo('KamOjek server aktif', {
      host: config.host,
      port: config.port,
      nodeEnv: config.nodeEnv,
      storageMode,
      database: databaseConfigured ? 'terhubung' : 'belum_terhubung',
      webDistAvailable,
      corsOrigins: config.corsOrigins,
    });
  });

  const shutdown = async () => {
    logInfo('Mematikan KamOjek server...');
    server.close(async () => {
      await repo.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  logError('Server gagal dijalankan', { message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
