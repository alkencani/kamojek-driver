import { createApp } from './app.ts';
import { loadConfig, logError, logInfo } from './config.ts';
import { MemoryRepository } from './repositories/memoryRepository.ts';
import { PostgresRepository } from './repositories/postgresRepository.ts';
import { DataRepository } from './repositories/types.ts';

async function start() {
  const config = loadConfig();

  let repo: DataRepository;
  let storageMode: 'postgres' | 'memory';

  if (config.databaseUrl) {
    repo = new PostgresRepository(config.databaseUrl);
    storageMode = 'postgres';
    const ok = await repo.ping();
    if (!ok) {
      logError('Gagal terhubung ke DATABASE_URL. Periksa kredensial PostgreSQL Anda.');
      process.exit(1);
    }
  } else {
    if (config.nodeEnv === 'production') {
      logError('DATABASE_URL wajib diisi pada mode production.');
      process.exit(1);
    }
    logInfo('DATABASE_URL kosong — menjalankan server dev dalam mode in-memory.');
    repo = new MemoryRepository();
    storageMode = 'memory';
  }

  if (config.usingEphemeralJwtSecret) {
    logInfo('JWT_SECRET kosong — memakai secret sementara khusus sesi dev lokal.');
  }

  const app = createApp({ config, repo, storageMode });

  const server = app.listen(config.port, () => {
    logInfo('KamOjek API server aktif', {
      port: config.port,
      storageMode,
      corsOrigins: config.corsOrigins,
    });
  });

  const shutdown = async () => {
    logInfo('Mematikan KamOjek API server...');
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
