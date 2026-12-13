'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Trophy, Sparkles, CheckCircle2, Clock, Printer } from 'lucide-react';
import { LinkedMobileUser, PaymentMethod, ThermalReceiptPayload } from '@asteriscosiete/shared-types';
import { createIdempotencyKey, kioskApiFetch, KIOSK_IDENTITY } from '@/lib/apiClient';
import { useHardwareBridge } from '@/hooks/useHardwareBridge';
import { MultiPaymentCheckout } from '@/components/MultiPaymentCheckout';

interface EntertainmentModuleProps {
  bcvRate: number;
  linkedUser: LinkedMobileUser | null;
  sessionJwt: string | null;
  onRequireQrLogin: () => void;
  onBackHome: () => void;
}

const ANIMALITOS = [
  { code: '00', name: 'Ballena', emoji: '🐋' },
  { code: '0', name: 'Delfín', emoji: '🐬' },
  { code: '01', name: 'Carnero', emoji: '🐏' },
  { code: '02', name: 'Toro', emoji: '🐂' },
  { code: '03', name: 'Ciempiés', emoji: '🐛' },
  { code: '04', name: 'Alacrán', emoji: '🦂' },
  { code: '05', name: 'León', emoji: '🦁' },
  { code: '06', name: 'Rana', emoji: '🐸' },
  { code: '07', name: 'Perico', emoji: '🦜' },
  { code: '08', name: 'Ratón', emoji: '🐭' },
  { code: '09', name: 'Águila', emoji: '🦅' },
  { code: '10', name: 'Tigre', emoji: '🐯' },
  { code: '11', name: 'Gato', emoji: '🐱' },
  { code: '12', name: 'Caballo', emoji: '🐴' },
  { code: '13', name: 'Mono', emoji: '🐒' },
  { code: '14', name: 'Paloma', emoji: '🕊️' },
  { code: '15', name: 'Zorro', emoji: '🦊' },
  { code: '16', name: 'Oso', emoji: '🐻' },
  { code: '17', name: 'Pavo', emoji: '🦃' },
  { code: '18', name: 'Burro', emoji: '🫏' },
  { code: '19', name: 'Chivo', emoji: '🐐' },
  { code: '20', name: 'Cochino', emoji: '🐷' },
  { code: '21', name: 'Gallo', emoji: '🐓' },
  { code: '22', name: 'Camello', emoji: '🐪' },
  { code: '23', name: 'Cebra', emoji: '🦓' },
  { code: '24', name: 'Iguana', emoji: '🦎' },
  { code: '25', name: 'Gallina', emoji: '🐔' },
  { code: '26', name: 'Vaca', emoji: '🐄' },
  { code: '27', name: 'Perro', emoji: '🐕' },
  { code: '28', name: 'Zamuro', emoji: '🦅' },
  { code: '29', name: 'Elefante', emoji: '🐘' },
  { code: '30', name: 'Caimán', emoji: '🐊' },
  { code: '31', name: 'Lapa', emoji: '🦫' },
  { code: '32', name: 'Ardilla', emoji: '🐿️' },
  { code: '33', name: 'Pescado', emoji: '🐟' },
  { code: '34', name: 'Venado', emoji: '🦌' },
  { code: '35', name: 'Jirafa', emoji: '🦒' },
  { code: '36', name: 'Culebra', emoji: '🐍' },
];

const DRAW_SCHEDULES = ['10:00 AM', '12:00 PM', '01:00 PM', '04:00 PM', '06:00 PM', '07:00 PM'];
const BET_AMOUNTS_USD = [1, 2, 5, 10];

export function EntertainmentModule({
  bcvRate,
  linkedUser,
  sessionJwt,
  onRequireQrLogin,
  onBackHome,
}: EntertainmentModuleProps) {
  const { printThermalReceipt } = useHardwareBridge();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCodes, setSelectedCodes] = useState<string[]>(['05', '10']);
  const [drawSchedule, setDrawSchedule] = useState<string>('01:00 PM');
  const [betUsd, setBetUsd] = useState<number>(2);
  const [ticketData, setTicketData] = useState<{
    ticketCode: string;
    transferQrPayload: string;
    potentialPrizeUsd: number;
    modality: string;
  } | null>(null);
  const [idempotencyKey] = useState(() => createIdempotencyKey());

  const multiplier = selectedCodes.length >= 3 ? 450 : selectedCodes.length === 2 ? 120 : 30;
  const potentialPrizeUsd = betUsd * multiplier;

  const toggleAnimal = (code: string) => {
    setSelectedCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 3) return [...prev.slice(1), code];
      return [...prev, code];
    });
  };

  const randomizeArrejuntao = () => {
    const picks = new Set<string>();
    while (picks.size < 3) {
      const idx = Math.floor(Math.random() * ANIMALITOS.length);
      picks.add(ANIMALITOS[idx].code);
    }
    setSelectedCodes(Array.from(picks));
  };

  const handlePay = async (
    paymentMethod: PaymentMethod,
    paymentMetadata?: Record<string, unknown>
  ) => {
    const selections = selectedCodes.map((c) => {
      const found = ANIMALITOS.find((a) => a.code === c);
      return found ? `${found.code} ${found.name}` : c;
    });

    const res = await kioskApiFetch<{
      ticket: {
        ticketCode: string;
        transferQrPayload: string;
        potentialPrizeUsd: number;
        modality: string;
      };
      receipt?: ThermalReceiptPayload;
    }>('/entertainment/tickets', {
      method: 'POST',
      idempotencyKey,
      sessionJwt,
      body: {
        stationId: KIOSK_IDENTITY.stationId,
        kioskId: KIOSK_IDENTITY.kioskId,
        gameCode: 'EL_ARREJUNTAO_ANIMALITOS',
        selections,
        amountUsd: betUsd,
        paymentMethod,
        userId: linkedUser?.userId,
        paymentMetadata: { ...paymentMetadata, drawSchedule },
      },
    });

    setTicketData(res.ticket);
    if (res.receipt) {
      await printThermalReceipt(res.receipt);
    }
    setStep(3);
  };

  return (
    <div className="flex flex-1 flex-col px-6 py-6">
      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={step === 1 || step === 3 ? onBackHome : () => setStep(1)}
          className="kiosk-btn flex items-center gap-2 border-2 border-slate-700 bg-kiosk-surface px-5 py-3 text-lg text-white"
        >
          <ArrowLeft className="h-6 w-6" />
          {step === 1 || step === 3 ? 'Inicio' : 'Cambiar Jugada'}
        </button>
        <div className="flex items-center gap-3 text-2xl font-black text-kiosk-accent">
          <Trophy className="h-8 w-8" />
          <span>LOTERÍA • EL ARREJUNTAO</span>
        </div>
      </div>

      {/* PASO 1: Armar Jugada EL ARREJUNTAO (1 a 3 Animalitos + Sorteo + Monto) */}
      {step === 1 && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          {/* Banner de Producto Estrella */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 border-fuchsia-400 bg-gradient-to-r from-fuchsia-950/70 via-purple-950/60 to-kiosk-surface p-5">
            <div>
              <span className="rounded-full bg-kiosk-accent px-3 py-1 text-xs font-black text-slate-950">
                PRODUCTO ESTRELLA DE LOTERÍA
              </span>
              <h2 className="mt-2 text-3xl font-black text-white">EL ARREJUNTAO</h2>
              <p className="text-base font-semibold text-fuchsia-200">
                Combina de 1 a 3 animalitos • 1=x30 | 2=x120 | 3=x450
              </p>
            </div>
            <div className="rounded-2xl border-2 border-kiosk-accent bg-slate-950/80 px-5 py-3 text-right">
              <div className="text-xs font-bold uppercase text-amber-300">Premio Potencial (x{multiplier})</div>
              <div className="text-3xl font-black text-kiosk-accent">
                ${potentialPrizeUsd.toFixed(2)} USD
              </div>
              <div className="text-sm font-bold text-slate-300">
                Bs. {(potentialPrizeUsd * bcvRate).toFixed(2)}
              </div>
            </div>
          </div>

          {/* Parrilla táctil de Animalitos */}
          <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
            {ANIMALITOS.slice(0, 24).map((animal) => {
              const active = selectedCodes.includes(animal.code);
              return (
                <button
                  key={animal.code}
                  type="button"
                  onClick={() => toggleAnimal(animal.code)}
                  className={`kiosk-btn flex flex-col items-center justify-center border-2 py-3 ${
                    active
                      ? 'border-kiosk-accent bg-kiosk-accent text-slate-950 shadow-lg'
                      : 'border-slate-700 bg-kiosk-surface text-white'
                  }`}
                >
                  <span className="text-2xl">{animal.emoji}</span>
                  <span className="text-lg font-black leading-none">{animal.code}</span>
                  <span className="mt-0.5 text-xs font-bold opacity-85">{animal.name}</span>
                </button>
              );
            })}
          </div>

          {/* Horario de Sorteo + Monto + Azar */}
          <div className="grid grid-cols-1 gap-4 rounded-3xl border-2 border-slate-800 bg-kiosk-surface p-5 md:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase text-slate-300">
                <Clock className="h-4 w-4 text-kiosk-accent" />
                Sorteo del Día
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DRAW_SCHEDULES.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setDrawSchedule(h)}
                    className={`kiosk-btn border-2 py-2.5 text-sm ${
                      drawSchedule === h
                        ? 'border-fuchsia-400 bg-fuchsia-500 text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-white'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-sm font-bold uppercase text-slate-300">
                <span>Monto en Bolívares (Bs.)</span>
                <button
                  type="button"
                  onClick={randomizeArrejuntao}
                  className="flex items-center gap-1 rounded-lg bg-fuchsia-600 px-3 py-1 text-xs font-black text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Arrejuntao al Azar
                </button>
              </div>
              <div className="relative mb-2.5 flex items-center">
                <span className="absolute left-3.5 text-lg font-black text-kiosk-accent">Bs.</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step={10}
                  value={Number((betUsd * bcvRate).toFixed(2))}
                  onChange={(e) => {
                    const bs = parseFloat(e.target.value);
                    if (!Number.isNaN(bs) && bs > 0) {
                      setBetUsd(Number((bs / bcvRate).toFixed(2)));
                    }
                  }}
                  className="w-full rounded-2xl border-2 border-slate-600 bg-slate-950 py-3 pl-12 pr-4 font-mono text-2xl font-black text-white focus:border-kiosk-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {BET_AMOUNTS_USD.map((usd) => (
                  <button
                    key={usd}
                    type="button"
                    onClick={() => setBetUsd(usd)}
                    className={`kiosk-btn border-2 py-2.5 text-sm ${
                      Math.abs(betUsd - usd) < 0.05
                        ? 'border-kiosk-accent bg-kiosk-accent text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-white'
                    }`}
                  >
                    Bs. {(usd * bcvRate).toFixed(0)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedCodes.length === 0}
            onClick={() => setStep(2)}
            className="kiosk-btn w-full bg-kiosk-accent py-5 text-2xl text-slate-950"
          >
            JUGAR EL ARREJUNTAO (${betUsd.toFixed(2)} USD • GANA HASTA ${potentialPrizeUsd.toFixed(0)})
          </button>
        </div>
      )}

      {/* PASO 2: Pago Multipago */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="rounded-3xl border-2 border-fuchsia-400 bg-fuchsia-950/40 p-5">
            <div className="text-sm font-bold uppercase text-fuchsia-300">
              Resumen de Boleto — EL ARREJUNTAO ({drawSchedule})
            </div>
            <div className="mt-2 flex flex-wrap gap-3">
              {selectedCodes.map((c) => {
                const a = ANIMALITOS.find((x) => x.code === c);
                return (
                  <span
                    key={c}
                    className="rounded-2xl bg-kiosk-accent px-4 py-2 text-xl font-black text-slate-950"
                  >
                    {a?.emoji} {c} {a?.name}
                  </span>
                );
              })}
            </div>
            <div className="mt-3 text-lg font-bold text-emerald-300">
              Premio Potencial: ${potentialPrizeUsd.toFixed(2)} USD (x{multiplier})
            </div>
          </div>

          <MultiPaymentCheckout
            amountUsd={betUsd}
            bcvRate={bcvRate}
            linkedUser={linkedUser}
            onRequireQrLogin={onRequireQrLogin}
            onConfirmPayment={handlePay}
          />
        </div>
      )}

      {/* PASO 3: Ticket Emitido + QR Transferencia a App */}
      {step === 3 && ticketData && (
        <div className="flex flex-1 flex-col items-center justify-center rounded-[2rem] border-4 border-fuchsia-400 bg-kiosk-surface p-8 text-center">
          <CheckCircle2 className="h-20 w-20 text-emerald-400" />
          <h3 className="mt-3 text-4xl font-black text-white">¡TICKET EL ARREJUNTAO ACTIVO!</h3>
          <p className="mt-1 text-2xl font-black text-kiosk-accent">
            Boleto: {ticketData.ticketCode} • Premio hasta ${ticketData.potentialPrizeUsd.toFixed(2)}
          </p>
          <p className="mt-2 text-lg text-slate-300">
            {linkedUser
              ? 'Tu boleto ya fue guardado en tu App Móvil AsteriscoSiete'
              : 'Escanea el QR con tu App para llevar tu jugada en el teléfono'}
          </p>
          <div className="my-6 rounded-3xl bg-white p-6">
            <QRCodeSVG value={ticketData.transferQrPayload} size={240} level="M" />
          </div>
          <div className="flex items-center gap-2 text-base font-bold text-amber-300">
            <Printer className="h-5 w-5" />
            <span>Ticket térmico 80 mm emitido</span>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="kiosk-btn mt-6 w-full max-w-md bg-kiosk-accent py-5 text-2xl text-slate-950"
          >
            VOLVER AL INICIO
          </button>
        </div>
      )}
    </div>
  );
}
