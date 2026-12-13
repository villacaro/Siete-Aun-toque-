import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface KioskSessionClaims {
  sub: string; // userId
  kioskId: string;
  stationId: string;
  sessionId: string;
  scope: 'kiosk_session';
}

export interface MobileUserClaims {
  sub: string;
  phone: string;
  fullName: string;
  scope: 'mobile_app';
}

export function signKioskSessionJwt(claims: Omit<KioskSessionClaims, 'scope'>): {
  token: string;
  expiresAt: string;
} {
  const token = jwt.sign(
    { ...claims, scope: 'kiosk_session' },
    env.jwtKioskSessionSecret,
    { expiresIn: env.jwtKioskSessionTtlSeconds }
  );
  const expiresAt = new Date(Date.now() + env.jwtKioskSessionTtlSeconds * 1000).toISOString();
  return { token, expiresAt };
}

export function verifyKioskSessionJwt(token: string): KioskSessionClaims {
  const decoded = jwt.verify(token, env.jwtKioskSessionSecret) as KioskSessionClaims;
  if (decoded.scope !== 'kiosk_session') {
    throw new Error('Token scope inválido para sesión de kiosco');
  }
  return decoded;
}

export function verifyMobileUserJwt(token: string): MobileUserClaims {
  return jwt.verify(token, env.jwtMobileUserSecret) as MobileUserClaims;
}
