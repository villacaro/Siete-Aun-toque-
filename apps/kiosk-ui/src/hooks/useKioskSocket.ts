'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  KioskConfigBroadcast,
  KioskQrSessionPayload,
  KioskSessionAuthenticatedEvent,
  LinkedMobileUser,
  PaymentConfirmedEvent,
  SOCKET_EVENTS,
} from '@asteriscosiete/shared-types';
import { KIOSK_IDENTITY } from '@/lib/apiClient';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';

const DEFAULT_CONFIG: KioskConfigBroadcast = {
  stationId: KIOSK_IDENTITY.stationId,
  bcvRate: 52.45,
  bcvUpdatedAt: new Date().toISOString(),
  enabledModules: {
    FUEL: true,
    SERVICES: true,
    ENTERTAINMENT: true,
    WALLET: true,
  },
  providerHealth: {
    MOVISTAR: 'HEALTHY',
    DIGITEL: 'HEALTHY',
    MOVILNET: 'HEALTHY',
    SIMPLETV: 'HEALTHY',
    INTER: 'HEALTHY',
    FIBRA_OPTICA: 'HEALTHY',
    CORPOELEC: 'HEALTHY',
    HIDROCAPITAL: 'HEALTHY',
  },
};

/**
 * Sincronización en tiempo real del Kiosco vía Socket.io:
 * - Handshake de QR dinámico (App Móvil -> Kiosco)
 * - Actualización en vivo de tasa BCV, módulos activos y salud de operadoras
 * - Confirmaciones instantáneas de Pago Móvil C2P vía Webhook bancario
 */
export function useKioskSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [config, setConfig] = useState<KioskConfigBroadcast>(DEFAULT_CONFIG);
  const [qrSession, setQrSession] = useState<KioskQrSessionPayload | null>(null);
  const [linkedUser, setLinkedUser] = useState<LinkedMobileUser | null>(null);
  const [sessionJwt, setSessionJwt] = useState<string | null>(null);
  const [lastPaymentConfirmed, setLastPaymentConfirmed] = useState<PaymentConfirmedEvent | null>(
    null
  );

  useEffect(() => {
    const socket = io(WS_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit(SOCKET_EVENTS.KIOSK_REGISTER, {
        kioskId: KIOSK_IDENTITY.kioskId,
        stationId: KIOSK_IDENTITY.stationId,
        appVersion: '1.0.0',
      });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on(SOCKET_EVENTS.KIOSK_CONFIG_UPDATED, (nextConfig: KioskConfigBroadcast) => {
      setConfig(nextConfig);
    });

    socket.on(SOCKET_EVENTS.KIOSK_QR_CREATED, (payload: KioskQrSessionPayload) => {
      setQrSession(payload);
    });

    socket.on(
      SOCKET_EVENTS.KIOSK_SESSION_AUTHENTICATED,
      (auth: KioskSessionAuthenticatedEvent) => {
        setLinkedUser(auth.user);
        setSessionJwt(auth.kioskSessionJwt);
        setQrSession(null);
      }
    );

    socket.on(SOCKET_EVENTS.KIOSK_PAYMENT_CONFIRMED, (ev: PaymentConfirmedEvent) => {
      setLastPaymentConfirmed(ev);
    });

    // Heartbeat de telemetría cada 20 segundos
    const hbInterval = window.setInterval(() => {
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.KIOSK_HEARTBEAT, {
          kioskId: KIOSK_IDENTITY.kioskId,
          stationId: KIOSK_IDENTITY.stationId,
          online: true,
          printerPaperLevel: 'OK',
          pinPadStatus: 'ONLINE',
          scannerStatus: 'ONLINE',
          signalStrengthDbm: -68,
          appVersion: '1.0.0',
          timestamp: new Date().toISOString(),
        });
      }
    }, 20_000);

    return () => {
      window.clearInterval(hbInterval);
      socket.disconnect();
    };
  }, []);

  const requestDynamicQr = useCallback(() => {
    socketRef.current?.emit(SOCKET_EVENTS.KIOSK_QR_REQUEST, {
      kioskId: KIOSK_IDENTITY.kioskId,
      stationId: KIOSK_IDENTITY.stationId,
    });
  }, []);

  const clearLinkedSession = useCallback(() => {
    setLinkedUser(null);
    setSessionJwt(null);
    setQrSession(null);
  }, []);

  const applyAuthenticatedSession = useCallback((auth: KioskSessionAuthenticatedEvent) => {
    setLinkedUser(auth.user);
    setSessionJwt(auth.kioskSessionJwt);
    setQrSession(null);
  }, []);

  return {
    connected,
    config,
    qrSession,
    linkedUser,
    sessionJwt,
    lastPaymentConfirmed,
    setLastPaymentConfirmed,
    requestDynamicQr,
    clearLinkedSession,
    applyAuthenticatedSession,
  };
}
