'use client';

import React from 'react';
import { QrCode, Wifi, WifiOff, Wallet, LogOut } from 'lucide-react';
import { LinkedMobileUser } from '@asteriscosiete/shared-types';
import { KIOSK_IDENTITY } from '@/lib/apiClient';

interface TopStatusBarProps {
  connected: boolean;
  bcvRate: number;
  linkedUser: LinkedMobileUser | null;
  onOpenQrSync: () => void;
  onLogoutUser: () => void;
}

export function TopStatusBar({
  connected,
  bcvRate,
  linkedUser,
  onOpenQrSync,
  onLogoutUser,
}: TopStatusBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b-2 border-slate-800 bg-kiosk-surface/95 px-6 py-5 backdrop-blur">
      <div className="flex items-center justify-between gap-4">
        {/* Marca y Estación */}
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-kiosk-accent text-3xl font-black text-slate-950 shadow-lg">
            *7
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              ASTERISCOSIETE <span className="text-kiosk-accent">KIOSCO</span>
            </h1>
            <p className="text-sm font-semibold text-slate-300">{KIOSK_IDENTITY.stationName}</p>
          </div>
        </div>

        {/* Estado Red + Tasa BCV */}
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/60 px-4 py-2 text-right">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Tasa Oficial BCV
            </div>
            <div className="text-xl font-black text-white">
              Bs. {bcvRate.toFixed(2)} <span className="text-sm font-bold text-emerald-400">/ $</span>
            </div>
          </div>

          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 ${
              connected
                ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-400'
                : 'border-red-500/70 bg-red-950/60 text-red-400'
            }`}
            title={connected ? 'Conectado en tiempo real' : 'Reconectando red 4G LTE...'}
          >
            {connected ? <Wifi className="h-7 w-7" /> : <WifiOff className="h-7 w-7" />}
          </div>
        </div>
      </div>

      {/* Botón Persistente: Conectar con mi App (Escanear QR) o Sesión Activa */}
      <div className="mt-4">
        {linkedUser ? (
          <div className="flex items-center justify-between rounded-2xl border-2 border-kiosk-cyan bg-cyan-950/50 px-5 py-3.5">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-kiosk-cyan text-slate-950">
                <Wallet className="h-7 w-7" />
              </div>
              <div>
                <div className="text-lg font-black text-white">{linkedUser.fullName}</div>
                <div className="text-sm font-bold text-cyan-200">
                  Saldo Billetera: <span className="text-kiosk-accent">${linkedUser.walletBalanceUsd.toFixed(2)} USD</span> (Bs. {linkedUser.walletBalanceVes.toFixed(2)})
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogoutUser}
              className="kiosk-btn flex items-center gap-2 border-2 border-red-400 bg-red-600/20 px-5 py-3 text-base text-red-200"
            >
              <LogOut className="h-5 w-5" />
              Salir
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenQrSync}
            className="kiosk-btn flex w-full items-center justify-center gap-4 border-2 border-kiosk-accent bg-kiosk-accent px-6 py-4 text-xl text-slate-950 shadow-lg shadow-yellow-500/20"
          >
            <QrCode className="h-8 w-8 stroke-[2.5]" />
            <span>CONECTAR CON MI APP (ESCANEAR QR)</span>
          </button>
        )}
      </div>
    </header>
  );
}
