import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:3001').split(','),

  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  jwtKioskSessionSecret: process.env.JWT_KIOSK_SESSION_SECRET || 'dev-kiosk-session-secret-change-me',
  jwtKioskSessionTtlSeconds: Number(process.env.JWT_KIOSK_SESSION_TTL_SECONDS || 300),
  jwtMobileUserSecret: process.env.JWT_MOBILE_USER_SECRET || 'dev-mobile-user-secret-change-me',
  jwtAdminSecret: process.env.JWT_ADMIN_SECRET || 'dev-admin-secret-change-me',

  webhookHmacSecret: process.env.WEBHOOK_HMAC_SECRET || 'dev-webhook-hmac-secret-change-me',
  webhookMaxSkewSeconds: Number(process.env.WEBHOOK_MAX_SKEW_SECONDS || 300),

  defaultBcvRate: Number(process.env.DEFAULT_BCV_RATE || 52.45),

  pagoMovilApiUrl: process.env.PAGO_MOVIL_API_URL || 'https://sandbox.pagomovil-gateway.ve/v1',
  pagoMovilApiKey: process.env.PAGO_MOVIL_API_KEY || 'pm_sandbox_key',
  servicesAggregatorUrl: process.env.SERVICES_AGGREGATOR_URL || 'https://sandbox.agregador-servicios.ve/v1',
  servicesAggregatorKey: process.env.SERVICES_AGGREGATOR_KEY || 'srv_sandbox_key',
  entertainmentApiUrl: process.env.ENTERTAINMENT_API_URL || 'https://sandbox.entretenimiento.ve/v1',
  entertainmentApiKey: process.env.ENTERTAINMENT_API_KEY || 'ent_sandbox_key',
  fuelStationWebhookSecret: process.env.FUEL_STATION_WEBHOOK_SECRET || 'fuel_station_hmac_secret',
};
