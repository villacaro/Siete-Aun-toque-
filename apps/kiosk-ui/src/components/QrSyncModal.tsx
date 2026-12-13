'use client';

import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, RefreshCw, ScanLine, Smartphone, CheckCircle2 } from 'lucide-react';
import {
  KioskQrSessionPayload,
  KioskSessionAuthenticatedEvent,
} from '@asteriscosiete/shared-types';
import { kioskApiFetch, KIOSK_IDENTITY } from '@/lib/apiClient';

interface QrSyncModalProps {
  open: boolean;
  qrSession: KioskQrSessionPayload | null;
  onRequestQr: () => void;
  onAuthenticated: (auth: KioskSessionAuthenticatedEvent) => void;
  onClose: () => void;
}

/**
 * Componente de Sincronización QR Bidireccional en Tiempo Real:
 * - Modo 1 (Kiosco -> App): Muestra QR dinámico con TTL de 120s; al escanear desde la App Móvil,
 *   el Backend emite `kiosk:session:authenticated` vía WebSocket y el kiosco inicia sesión al instante.
 * - Modo 2 (App -> Kiosco): El usuario presenta el QR de su billetera frente al escáner 2D
 *   para autenticación/pago express en 2 segundos.
 */
export function QrSyncModal({
  open,
  qrSession,
  onRequestQr,
  onAuthenticated,
  onClose,
}: QrSyncModalProps) {
  const [mode, setMode] = useState<'SHOW_QR' | 'SCAN_APP_QR'>('SHOW_QR');
  const [secondsRemaining, setSecondsRemaining] = useState(120);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && mode === 'SHOW_QR' && !qrSession) {
      onRequestQr();
    }
  }, [open, mode, qrSession, onRequestQr]);

  useEffect(() => {
    if (!qrSession) return;
    const calcRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(qrSession.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsRemaining(diff);
      if (diff === 0 && open && mode === 'SHOW_QR') {
        onRequestQr();
      }
    };
    calcRemaining();
    const t = window.setInterval(calcRemaining, 1000);
    return () => window.clearInterval(t);
  }, [qrSession, open, mode, onRequestQr]);

  if (!open) return null;

  // Simulador útil para pruebas en laboratorio sin teléfono escaneando físicamente
  const handleSimulateMobileClaim = async () => {
    if (!qrSession) return;
    setBusy(true);
    setError(null);
    try {
      await kioskApiFetch('/qr-sessions/claim', {
        method: 'POST',
        body: { sessionId: qrSession.sessionId, userId: 'usr-demo-001' },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error vinculando sesión');
    } finally {
      setBusy(false);
    }
  };

  // Flujo inverso: lectura del escáner 2D omnidireccional del kiosco (Pago Express 2s)
  const handleExpressQrScan = async (rawQrContent: string) => {
    setBusy(true);
    setError(null);
    try {
      const auth = await kioskApiFetch<KioskSessionAuthenticatedEvent>('/qr-sessions/express-pay', {
        method: 'POST',
        body: {
          rawQrContent,
          kioskId: KIOSK_IDENTITY.kioskId,
          stationId: KIOSK_IDENTITY.stationId,
        },
      });
      onAuthenticated(auth);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el QR de la billetera');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm">
      <div className="w-full max-w-[820px] rounded-[2rem] border-4 border-kiosk-accent bg-kiosk-surface p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-black text-white">CONECTAR CON APP MÓVIL *7</h2>
          <button
            type="button"
            onClick={onClose}
            className="kiosk-btn flex h-14 w-14 items-center justify-center bg-slate-800 text-white"
          >
            <X className="h-8 w-8" />
          </button>
        </div>

        {/* Selector de modo bidireccional */}
        <div className="mt-6 grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setMode('SHOW_QR')}
            className={`kiosk-btn flex items-center justify-center gap-3 border-2 py-4 text-lg ${
              mode === 'SHOW_QR'
                ? 'border-kiosk-accent bg-kiosk-accent text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Smartphone className="h-6 w-6" />
            Escanear QR desde mi App
          </button>
          <button
            type="button"
            onClick={() => setMode('SCAN_APP_QR')}
            className={`kiosk-btn flex items-center justify-center gap-3 border-2 py-4 text-lg ${
              mode === 'SCAN_APP_QR'
                ? 'border-kiosk-cyan bg-kiosk-cyan text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <ScanLine className="h-6 w-6" />
            Mostrar QR al Lector 2D (2s)
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-2xl border-2 border-red-500 bg-red-950/60 p-4 text-center text-lg font-bold text-red-200">
            {error}
          </div>
        )}

        {mode === 'SHOW_QR' ? (
          <div className="mt-8 flex flex-col items-center text-center">
            <div className="rounded-3xl bg-white p-6 shadow-2xl">
              {qrSession ? (
                <QRCodeSVG value={qrSession.qrPayload} size={300} level="M" />
              ) : (
                <div className="flex h-[300px] w-[300px] items-center justify-center text-slate-800">
                  <RefreshCw className="h-12 w-12 animate-spin" />
                </div>
              )}
            </div>

            <p className="mt-6 text-xl font-bold text-white">
              Abre tu App AsteriscoSiete y escanea este código para vincular tu billetera
            </p>
            <p className="mt-2 text-lg font-semibold text-kiosk-accent">
              Código dinámico seguro • Renueva automáticamente en {secondsRemaining}s
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-4">
              <button
                type="button"
                onClick={onRequestQr}
                className="kiosk-btn flex items-center gap-2 border-2 border-slate-600 bg-slate-800 px-6 py-3.5 text-lg text-white"
              >
                <RefreshCw className="h-5 w-5" />
                Regenerar QR
              </button>
              <button
                type="button"
                disabled={busy || !qrSession}
                onClick={handleSimulateMobileClaim}
                className="kiosk-btn flex items-center gap-2 border-2 border-emerald-400 bg-emerald-500 px-6 py-3.5 text-lg text-slate-950"
              >
                <CheckCircle2 className="h-6 w-6" />
                {busy ? 'Vinculando...' : 'Simular Escaneo App (Demo WS)'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center rounded-3xl border-2 border-dashed border-kiosk-cyan bg-cyan-950/30 p-8 text-center">
            <ScanLine className="h-24 w-24 animate-pulse text-kiosk-cyan" />
            <h3 className="mt-4 text-2xl font-black text-white">
              ACERCA EL QR DE TU BILLETERA AL LECTOR INFERIOR
            </h3>
            <p className="mt-2 max-w-lg text-lg text-cyan-100">
              El lector 2D omnidireccional detectará tu billetera automáticamente para pago express en 2 segundos.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExpressQrScan('AS7WLT:usr-demo-002:EXPRESS')}
              className="kiosk-btn mt-6 border-2 border-kiosk-cyan bg-kiosk-cyan px-8 py-4 text-xl text-slate-950"
            >
              {busy ? 'Validando QR...' : 'Simular Lectura Escáner 2D (Demo)'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
