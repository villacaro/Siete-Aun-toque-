'use client';

import React from 'react';
import { ArrowLeft, QrCode, Wallet, Fuel, Smartphone } from 'lucide-react';
import { KioskModuleKey, LinkedMobileUser } from '@asteriscosiete/shared-types';

interface WalletModuleProps {
  linkedUser: LinkedMobileUser | null;
  onOpenQrSync: () => void;
  onNavigateModule: (mod: KioskModuleKey) => void;
  onBackHome: () => void;
}

export function WalletModule({
  linkedUser,
  onOpenQrSync,
  onNavigateModule,
  onBackHome,
}: WalletModuleProps) {
  return (
    <div className="flex flex-1 flex-col px-6 py-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="kiosk-btn flex items-center gap-2 border-2 border-slate-700 bg-kiosk-surface px-5 py-3 text-lg text-white"
        >
          <ArrowLeft className="h-6 w-6" />
          Inicio
        </button>
        <div className="flex items-center gap-3 text-2xl font-black text-emerald-400">
          <Wallet className="h-8 w-8" />
          <span>BILLETERA APP MÓVIL *7</span>
        </div>
      </div>

      {!linkedUser ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-[2rem] border-4 border-emerald-400 bg-kiosk-surface p-10 text-center">
          <QrCode className="h-28 w-28 text-kiosk-accent" />
          <h3 className="mt-6 text-4xl font-black text-white">VINCULA TU BILLETERA EN 2 SEGUNDOS</h3>
          <p className="mt-3 max-w-xl text-xl text-slate-300">
            Escanea el QR dinámico con tu App Móvil o acerca tu QR de billetera al lector 2D del kiosco para pagar sin papel y sin claves.
          </p>
          <button
            type="button"
            onClick={onOpenQrSync}
            className="kiosk-btn mt-8 bg-kiosk-accent px-10 py-6 text-2xl text-slate-950"
          >
            ABRIR SINCRONIZACIÓN QR
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-[2rem] border-4 border-emerald-400 bg-gradient-to-br from-emerald-950/60 to-kiosk-surface p-8">
            <div className="text-lg font-bold text-emerald-300">Sesión Vinculada en Tiempo Real</div>
            <h3 className="mt-1 text-4xl font-black text-white">{linkedUser.fullName}</h3>
            <p className="text-xl text-slate-300">{linkedUser.phoneMasked}</p>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-slate-950/70 p-5">
                <div className="text-sm font-bold uppercase text-slate-400">Saldo Disponible USD</div>
                <div className="text-4xl font-black text-kiosk-accent">
                  ${linkedUser.walletBalanceUsd.toFixed(2)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-950/70 p-5">
                <div className="text-sm font-bold uppercase text-slate-400">Equivalente Bs.</div>
                <div className="text-4xl font-black text-white">
                  Bs. {linkedUser.walletBalanceVes.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <button
              type="button"
              onClick={() => onNavigateModule('FUEL')}
              className="kiosk-btn flex items-center justify-center gap-4 border-4 border-amber-400 bg-amber-950/40 py-8 text-2xl text-white"
            >
              <Fuel className="h-10 w-10 text-amber-400" />
              Pagar Combustible
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('SERVICES')}
              className="kiosk-btn flex items-center justify-center gap-4 border-4 border-cyan-400 bg-cyan-950/40 py-8 text-2xl text-white"
            >
              <Smartphone className="h-10 w-10 text-cyan-400" />
              Recargar Teléfono
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
