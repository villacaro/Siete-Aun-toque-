'use client';

import React from 'react';
import { Fuel, Smartphone, Gamepad2, QrCode, AlertTriangle } from 'lucide-react';
import { KioskModuleKey } from '@asteriscosiete/shared-types';

interface ServiceHubProps {
  enabledModules: Record<KioskModuleKey, boolean>;
  onSelectModule: (moduleKey: KioskModuleKey) => void;
}

const MODULES: Array<{
  key: KioskModuleKey;
  title: string;
  subtitle: string;
  badge: string;
  gradient: string;
  border: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'FUEL',
    title: 'PAGO DE COMBUSTIBLE',
    subtitle: 'Gasolina 91/95 • Gasoil • Ticket QR para pista en 3 pasos',
    badge: 'MÁS RÁPIDO',
    gradient: 'from-amber-500/25 via-kiosk-surface to-kiosk-surface',
    border: 'border-amber-400',
    icon: Fuel,
  },
  {
    key: 'SERVICES',
    title: 'RECARGAS Y SERVICIOS',
    subtitle: 'Movistar • Digitel • Movilnet • SimpleTV • Inter • Servicios',
    badge: 'VALIDACIÓN PREVIA',
    gradient: 'from-cyan-500/25 via-kiosk-surface to-kiosk-surface',
    border: 'border-cyan-400',
    icon: Smartphone,
  },
  {
    key: 'ENTERTAINMENT',
    title: 'ENTRETENIMIENTO Y JUEGOS',
    subtitle: 'Sorteos rápidos • Raspa & Tanquea • Tickets directos a tu App',
    badge: 'PREMIOS AL INSTANTE',
    gradient: 'from-fuchsia-500/25 via-kiosk-surface to-kiosk-surface',
    border: 'border-fuchsia-400',
    icon: Gamepad2,
  },
  {
    key: 'WALLET',
    title: 'BILLETERA APP Y QR EXPRESS',
    subtitle: 'Paga en 2 segundos escaneando tu QR • Historial y recibos digitales',
    badge: 'SIN PAPEL',
    gradient: 'from-emerald-500/25 via-kiosk-surface to-kiosk-surface',
    border: 'border-emerald-400',
    icon: QrCode,
  },
];

export function ServiceHub({ enabledModules, onSelectModule }: ServiceHubProps) {
  return (
    <section className="flex flex-1 flex-col justify-between px-6 py-8">
      <div className="mb-6 text-center">
        <h2 className="text-4xl font-black tracking-tight text-white">
          ¿QUÉ DESEAS HACER HOY?
        </h2>
        <p className="mt-2 text-lg font-medium text-slate-300">
          Toca una opción para comenzar • Operación segura en máximo 3 pasos
        </p>
      </div>

      {/* Grilla 2x2 táctil gigante para pantalla vertical 1080x1920 */}
      <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-2">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          const isEnabled = enabledModules[mod.key] !== false;

          return (
            <button
              key={mod.key}
              type="button"
              disabled={!isEnabled}
              onClick={() => onSelectModule(mod.key)}
              className={`kiosk-btn relative flex min-h-[280px] flex-col justify-between border-4 bg-gradient-to-br p-7 text-left shadow-xl ${
                isEnabled
                  ? `${mod.gradient} ${mod.border}`
                  : 'border-slate-700 bg-slate-900/70 opacity-50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/10 text-white">
                  <Icon className="h-11 w-11 stroke-[2.2]" />
                </div>
                <span
                  className={`rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-wider ${
                    isEnabled
                      ? 'bg-kiosk-accent text-slate-950'
                      : 'bg-red-600 text-white'
                  }`}
                >
                  {isEnabled ? mod.badge : 'DESHABILITADO'}
                </span>
              </div>

              <div className="mt-6">
                <h3 className="text-3xl font-black leading-tight text-white">{mod.title}</h3>
                <p className="mt-2 text-lg font-medium leading-snug text-slate-200">
                  {isEnabled
                    ? mod.subtitle
                    : 'Este módulo se encuentra temporalmente desactivado por la estación.'}
                </p>
              </div>

              {!isEnabled && (
                <div className="mt-4 flex items-center gap-2 text-sm font-bold text-red-300">
                  <AlertTriangle className="h-5 w-5" />
                  Otros servicios siguen disponibles normalmente
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Pie informativo de métodos de pago aceptados */}
      <div className="mt-8 rounded-3xl border-2 border-slate-800 bg-kiosk-surface px-6 py-4 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-slate-400">
          Métodos de Pago Aceptados
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-base font-extrabold text-white">
          <span className="rounded-xl bg-slate-800 px-4 py-1.5">Pago Móvil C2P</span>
          <span className="rounded-xl bg-slate-800 px-4 py-1.5">Tarjeta Débito / Crédito / NFC</span>
          <span className="rounded-xl bg-slate-800 px-4 py-1.5">Billetera *7</span>
          <span className="rounded-xl bg-slate-800 px-4 py-1.5">USDT / Zelle</span>
        </div>
      </div>
    </section>
  );
}
