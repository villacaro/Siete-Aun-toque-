import Redis from 'ioredis';
import { env } from '../config/env';

/**
 * Cliente Redis con soporte para sesiones QR (TTL 120s) y locks de idempotencia.
 * En desarrollo sin instancia Redis local, degrada de forma segura a caché en memoria.
 */
class CacheClient {
  private redis: Redis | null = null;
  private memoryFallback = new Map<string, { value: string; expiresAt: number }>();
  private useMemoryFallback = false;

  constructor() {
    try {
      this.redis = new Redis(env.redisUrl, {
        maxRetriesPerRequest: 2,
        enableOfflineQueue: false,
        lazyConnect: true,
      });
      this.redis.on('error', () => {
        if (!this.useMemoryFallback) {
          console.warn('[Redis] Sin conexión a Redis; activando fallback en memoria para entorno local.');
          this.useMemoryFallback = true;
        }
      });
      this.redis.connect().catch(() => {
        this.useMemoryFallback = true;
      });
    } catch {
      this.useMemoryFallback = true;
    }
  }

  private cleanExpired(key: string): void {
    const entry = this.memoryFallback.get(key);
    if (entry && Date.now() > entry.expiresAt) {
      this.memoryFallback.delete(key);
    }
  }

  async get(key: string): Promise<string | null> {
    if (!this.useMemoryFallback && this.redis) {
      try {
        return await this.redis.get(key);
      } catch {
        this.useMemoryFallback = true;
      }
    }
    this.cleanExpired(key);
    return this.memoryFallback.get(key)?.value ?? null;
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    if (!this.useMemoryFallback && this.redis) {
      try {
        await this.redis.set(key, value, 'EX', ttlSeconds);
        return;
      } catch {
        this.useMemoryFallback = true;
      }
    }
    this.memoryFallback.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async setNxEx(key: string, ttlSeconds: number, value: string): Promise<boolean> {
    if (!this.useMemoryFallback && this.redis) {
      try {
        const res = await this.redis.set(key, value, 'EX', ttlSeconds, 'NX');
        return res === 'OK';
      } catch {
        this.useMemoryFallback = true;
      }
    }
    this.cleanExpired(key);
    if (this.memoryFallback.has(key)) return false;
    this.memoryFallback.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return true;
  }

  async del(key: string): Promise<void> {
    if (!this.useMemoryFallback && this.redis) {
      try {
        await this.redis.del(key);
        return;
      } catch {
        this.useMemoryFallback = true;
      }
    }
    this.memoryFallback.delete(key);
  }
}

export const cache = new CacheClient();
