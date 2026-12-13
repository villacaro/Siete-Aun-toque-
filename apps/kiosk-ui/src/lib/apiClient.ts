const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export const KIOSK_IDENTITY = {
  kioskId: process.env.NEXT_PUBLIC_KIOSK_ID || 'KIOSK-CCS-001',
  stationId: process.env.NEXT_PUBLIC_STATION_ID || 'EDS-CCS-LAS-MERCEDES',
  stationName: process.env.NEXT_PUBLIC_STATION_NAME || 'E/S Las Mercedes - AsteriscoSiete',
};

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Cliente HTTP del Kiosco con soporte nativo para Idempotency-Key y JWT de sesión corta.
 */
export async function kioskApiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT';
    body?: unknown;
    idempotencyKey?: string;
    sessionJwt?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Kiosk-Id': KIOSK_IDENTITY.kioskId,
  };

  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  if (options.sessionJwt) {
    headers['Authorization'] = `Bearer ${options.sessionJwt}`;
  }

  const response = await fetch(`${API_BASE}/api/v1${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || data.error || `Error HTTP ${response.status}`);
  }

  return data as T;
}
