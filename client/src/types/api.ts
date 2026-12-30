export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  uptime: number;
}

export type Plan = 'FREE' | 'PRO';

/** Mirrors PublicUser in server/src/services/auth.service.ts */
export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  plan: Plan;
  createdAt: string;
}
