import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { env } from './env';
import { logger } from './logger';

declare global {
  var __prisma: PrismaClient | undefined;
}

const LOCAL_DB_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function resolveDatabaseUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const hasSsl = url.searchParams.has('ssl') || url.searchParams.has('sslCa');
    if (
      LOCAL_DB_HOSTS.has(url.hostname) &&
      !url.searchParams.has('allowPublicKeyRetrieval') &&
      !hasSsl
    ) {
      url.searchParams.set('allowPublicKeyRetrieval', 'true');
      return url.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaMariaDb(resolveDatabaseUrl(env.DATABASE_URL), {
    onConnectionError: (error) => {
      logger.error({ error }, 'MySQL connection error');
    },
  });

  return new PrismaClient({
    adapter,
    log:
      process.env['NODE_ENV'] === 'development'
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'event', level: 'error' },
            { emit: 'event', level: 'warn' },
          ]
        : [{ emit: 'event', level: 'error' }],
  });
}

export const prisma = globalThis.__prisma ?? createPrismaClient();

if (process.env['NODE_ENV'] !== 'production') {
  globalThis.__prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    logger.info('MySQL database connected successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    logger.error({ error }, `Database connection failed: ${message}`);
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('MySQL database disconnected');
}

