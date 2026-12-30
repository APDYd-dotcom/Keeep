import { prisma } from '../lib/prisma.js';

export async function getHealth() {
  let database: 'up' | 'down' = 'up';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = 'down';
  }
  return { status: database === 'up' ? 'ok' : 'degraded', database, uptime: Math.round(process.uptime()) };
}
