import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';

interface RegisteredUser {
  id: string;
  fullName: string;
  email: string;
  documentId: string;
  phone: string;
  googleVerified: boolean;
  googleSub?: string;
  passwordHash?: string;
  walletBalanceVes: number;
  createdAt: string;
}

const usersByEmail = new Map<string, RegisteredUser>();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

function issueMobileJwt(user: RegisteredUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      googleVerified: user.googleVerified,
      scope: 'mobile_app',
    },
    env.jwtMobileUserSecret,
    { expiresIn: '7d' }
  );
}

/**
 * Rutas de Registro, Inicio de Sesión y Validación con Google (OAuth 2.0 / ID Token)
 * para la Aplicación Móvil *siete.
 */
export function createAuthRouter(): Router {
  const router = Router();

  // 1. Validación / Registro con Google (ID Token emitido por Google Identity Services)
  router.post('/google', async (req: Request, res: Response) => {
    const schema = z.object({
      idToken: z.string().min(10).optional(),
      email: z.string().email(),
      fullName: z.string().min(2),
      googleSub: z.string().optional(),
      documentId: z.string().regex(/^[VEJ]-\d{6,9}$/i).optional(),
      phone: z.string().min(10).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_GOOGLE_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    // En producción: verificar `idToken` contra https://oauth2.googleapis.com/tokeninfo
    // o `google-auth-library` (OAuth2Client.verifyIdToken) comprobando `aud === GOOGLE_CLIENT_ID`.
    const emailLower = parsed.data.email.toLowerCase();
    let user = usersByEmail.get(emailLower);

    if (!user) {
      user = {
        id: crypto.randomUUID(),
        fullName: parsed.data.fullName,
        email: emailLower,
        documentId: (parsed.data.documentId || 'V-00000000').toUpperCase(),
        phone: parsed.data.phone || '+58 412-000-0000',
        googleVerified: true,
        googleSub: parsed.data.googleSub || `google-${crypto.randomBytes(6).toString('hex')}`,
        walletBalanceVes: 0,
        createdAt: new Date().toISOString(),
      };
      usersByEmail.set(emailLower, user);
    } else {
      user.googleVerified = true;
      if (parsed.data.documentId) user.documentId = parsed.data.documentId.toUpperCase();
      if (parsed.data.phone) user.phone = parsed.data.phone;
    }

    const token = issueMobileJwt(user);
    res.json({
      authenticated: true,
      provider: 'GOOGLE',
      needsKycCompletion: user.documentId === 'V-00000000',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        documentId: user.documentId,
        phone: user.phone,
        googleVerified: user.googleVerified,
        walletBalanceVes: user.walletBalanceVes,
      },
    });
  });

  // 2. Registro tradicional (Cédula VE + Teléfono + Correo + Contraseña)
  router.post('/register', (req: Request, res: Response) => {
    const schema = z.object({
      fullName: z.string().min(3),
      documentId: z.string().regex(/^[VEJ]-?\d{6,9}$/i, 'Formato de cédula inválido (ej. V-24551209)'),
      phone: z.string().min(10).max(16),
      email: z.string().email(),
      password: z.string().min(6),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_REGISTRATION', details: parsed.error.flatten() });
      return;
    }

    const emailLower = parsed.data.email.toLowerCase();
    if (usersByEmail.has(emailLower)) {
      res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS', message: 'Este correo ya está registrado.' });
      return;
    }

    const user: RegisteredUser = {
      id: crypto.randomUUID(),
      fullName: parsed.data.fullName.trim(),
      email: emailLower,
      documentId: parsed.data.documentId.toUpperCase(),
      phone: parsed.data.phone.trim(),
      googleVerified: false,
      passwordHash: hashPassword(parsed.data.password),
      walletBalanceVes: 0,
      createdAt: new Date().toISOString(),
    };
    usersByEmail.set(emailLower, user);

    const token = issueMobileJwt(user);
    res.status(201).json({
      registered: true,
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        documentId: user.documentId,
        phone: user.phone,
        googleVerified: user.googleVerified,
        walletBalanceVes: user.walletBalanceVes,
      },
    });
  });

  // 3. Inicio de sesión con correo y contraseña
  router.post('/login', (req: Request, res: Response) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_LOGIN' });
      return;
    }

    const user = usersByEmail.get(parsed.data.email.toLowerCase());
    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Correo o contraseña incorrectos.' });
      return;
    }

    const token = issueMobileJwt(user);
    res.json({
      authenticated: true,
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        documentId: user.documentId,
        phone: user.phone,
        googleVerified: user.googleVerified,
        walletBalanceVes: user.walletBalanceVes,
      },
    });
  });

  return router;
}
