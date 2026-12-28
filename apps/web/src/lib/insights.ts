import { headers } from 'next/headers';
import { loadWebEnv } from '@/config/env';

export interface Fraction {
  numerator: number;
  denominator: number;
  rate: number | null;
}
export interface PublicInsights {
  periodStart: string;
  periodEnd: string;
  updatedAt: string;
  timeZone: string;
  source: string;
  topics: { name: string; people: number }[];
}
export interface PrivateInsights {
  periodStart: string;
  periodEnd: string;
  updatedAt: string;
  timeZone: string;
  weekly: { start: string; end: string; people: number }[];
  rates: { completion: Fraction; secondCase: Fraction; return: Fraction };
}
export async function getInsights<T>(privateReport = false): Promise<T | null> {
  const incoming = await headers();
  const cookie = incoming.get('cookie');
  try {
    const response = await fetch(
      `${loadWebEnv().API_INTERNAL_URL}/api/v1/${privateReport ? 'admin/' : ''}insights`,
      {
        cache: 'no-store',
        headers: privateReport && cookie ? { cookie } : {},
        signal: AbortSignal.timeout(5000),
      },
    );
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}
export function formatDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value));
}
