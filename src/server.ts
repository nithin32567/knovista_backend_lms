import { createServer } from 'http';
import { app } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase } from './config/database';

process.env['TZ'] = env.TZ;

const server = createServer(app);

async function startServer(): Promise<void> {
  await connectDatabase();
  server.listen(env.PORT, () => {
    logger.info(`Server listening on port ${env.PORT} in ${env.NODE_ENV} mode`);
  });
}

function handleGracefulShutdown(signal: string): void {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    void disconnectDatabase()
      .catch((error: unknown) => {
        logger.error({ error }, 'Error disconnecting database during shutdown');
      })
      .finally(() => {
        logger.info('HTTP server closed.');
        process.exit(0);
      });
  });
}

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

void startServer().catch((error: unknown) => {
  logger.error({ error }, 'Failed to start server');
  process.exit(1);
});

