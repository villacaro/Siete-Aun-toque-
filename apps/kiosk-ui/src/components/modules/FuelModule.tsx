'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, CheckCircle2, Fuel, Printer } from 'lucide-react';
import {
  FuelType,
  LinkedMobileUser,
  PaymentMethod,
  ThermalReceiptPayload,
} from '@asteriscosiete/shared-types';
import { createIdempotencyKey, kioskApiFetch, KIOSK_IDENTITY } from '@/lib/apiClient';
import { useHardwareBridge } from '@/hooks/useHardwareBridge';
import { MultiPaymentCheckout } from '@/components/MultiPaymentCheckout';

interface FuelModuleProps {
  bcvRate: number;
  linkedUser: LinkedMobileUser | null;
  sessionJwt: string | null;
  onRequireQrLogin: () => void;
  onBackHome: () => void;
}

const FUEL_TYPES: Array<{ key: FuelType; label: string; color: string }> = [
  { key: 'GASOLINA_95', label: 'GASOLINA 95', color: 'border-emerald-400 bg-emerald-950/50' },
  { key: 'GASOLINA_91', label: 'GASOLINA 91', color: 'border-amber-400 bg-amber-950/50' },
  { key: 'GASOIL_DIESEL', label: 'GASOIL / DIÉSEL', color: 'border-cyan-400 bg-cyan-950/50' },
];

const QUICK_USD_AMOUNTS = [5, 10, 15, 20, 30, 40];

export function FuelModule({
  bcvRate,
  linkedUser,
  sessionJwt,
  onRequireQrLogin,
  onBackHome,
}: FuelModuleProps) {
  const { printThermalReceipt } = useHardwareBridge();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [pumpNumber, setPumpNumber] = useState<number>(1);
  const [fuelType, setFuelType] = useState<FuelType>('GASOLINA_95');
  const [amountUsd, setAmountUsd] = useState<number>(10);
  const [idempotencyKey] = useState(() => createIdempotencyKey());
  const [receipt, setReceipt] = useState<ThermalReceiptPayload | null>(null);
  const [pendingQr, setPendingQr] = useState<string | null>(null);
  const [printStatus, setPrintStatus] = useState<string>('');

  const handlePayment = async (
    paymentMethod: PaymentMethod,
    paymentMetadata?: Record<string, unknown>
  ) => {
    const res = await kioskApiFetch<{
      transaction: { status: string; externalReference: string };
      payment: { instructions?: { qrData?: string } };
      receipt?: ThermalReceiptPayload;
    }>('/fuel/pay', {
      method: 'POST',
      idempotencyKey,
      sessionJwt,
      body: {
        stationId: KIOSK_IDENTITY.stationId,
        kioskId: KIOSK_IDENTITY.kioskId,
        pumpNumber,
        fuelType,
        amountUsd,
        paymentMethod,
        userId: linkedUser?.userId,
        paymentMetadata,
      },
    });

    if (res.receipt) {
      setReceipt(res.receipt);
      setStep(4);
      const printRes = await printThermalReceipt(res.receipt);
      setPrintStatus(
        printRes.printed ? 'Ticket térmico 80 mm emitido para operador de pista' : 'Comprobante digital listo'
      );
    } else if (res.payment.instructions?.qrData) {
      setPendingQr(res.payment.instructions.qrData);
      setStep(4);
    }
  };

  return (
    <div className="flex flex-1 flex-col px-6 py-6">
      {/* Cabecera de pasos (máximo 3 pasos operativos) */}
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={step === 1 || step === 4 ? onBackHome : () => setStep((s) => (s - 1) as 1 | 2)}
          className="kiosk-btn flex items-center gap-2 border-2 border-slate-700 bg-kiosk-surface px-5 py-3 text-lg text-white"
        >
          <ArrowLeft className="h-6 w-6" />
          {step === 1 || step === 4 ? 'Inicio' : 'Atrás'}
        </button>
        <div className="flex items-center gap-3 text-2xl font-black text-kiosk-accent">
          <Fuel className="h-8 w-8" />
          <span>COMBUSTIBLE • PASO {Math.min(step, 3)} DE 3</span>
        </div>
      </div>

      {/* PASO 1: Surtidor / Isla y Tipo de Combustible */}
      {step === 1 && (
        <div className="flex flex-1 flex-col justify-between gap-6">
          <div>
            <h3 className="mb-4 text-2xl font-black text-white">1. SELECCIONA TU SURTIDOR / ISLA</h3>
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPumpNumber(num)}
                  className={`kiosk-btn flex h-28 flex-col items-center justify-center border-4 ${
                    pumpNumber === num
                      ? 'border-kiosk-accent bg-kiosk-accent text-slate-950'
                      : 'border-slate-700 bg-kiosk-surface text-white'
                  }`}
                >
                  <span className="text-sm font-bold uppercase opacity-80">
                    Isla {Math.ceil(num / 2)}
                  </span>
                  <span className="text-4xl font-black">#{num}</span>
                </button>
              ))}
            </div>

            <h3 className="mb-4 mt-8 text-2xl font-black text-white">2. TIPO DE COMBUSTIBLE</h3>
            <div className="grid grid-cols-3 gap-4">
              {FUEL_TYPES.map((ft) => (
                <button
                  key={ft.key}
                  type="button"
                  onClick={() => setFuelType(ft.key)}
                  className={`kiosk-btn border-4 py-6 text-xl ${
                    fuelType === ft.key
                      ? 'border-kiosk-accent bg-kiosk-accent text-slate-950'
                      : `${ft.color} text-white`
                  }`}
                >
                  {ft.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="kiosk-btn w-full bg-kiosk-accent py-6 text-3xl text-slate-950"
          >
            CONTINUAR AL MONTO
          </button>
        </div>
      )}

      {/* PASO 2: Monto en Bolívares (Bs.) o USD (Ref. BCV) */}
      {step === 2 && (
        <div className="flex flex-1 flex-col justify-between gap-6">
          <div className="space-y-6">
            <h3 className="text-2xl font-black text-white">
              MONTO PARA SURTIDOR #{pumpNumber} ({fuelType.replace('_', ' ')})
            </h3>

            {/* Campo editable directo en Bolívares (Bs.) */}
            <div className="rounded-3xl border-4 border-kiosk-accent bg-kiosk-surface p-6">
              <div className="flex items-center justify-between">
                <label className="text-lg font-extrabold uppercase text-amber-300">
                  Colocar Monto en Bolívares (Bs.)
                </label>
                <span className="text-lg font-bold text-emerald-300">
                  Equivalente: ${amountUsd.toFixed(2)} USD • ~{(amountUsd * 2).toFixed(1)} L
                </span>
              </div>
              <div className="relative mt-3 flex items-center">
                <span className="absolute left-5 text-3xl font-black text-kiosk-accent">Bs.</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step={10}
                  value={Number((amountUsd * bcvRate).toFixed(2))}
                  onChange={(e) => {
                    const bs = parseFloat(e.target.value);
                    if (!Number.isNaN(bs) && bs > 0) {
                      setAmountUsd(Number((bs / bcvRate).toFixed(2)));
                    }
                  }}
                  className="w-full rounded-2xl border-2 border-slate-600 bg-slate-950 py-5 pl-20 pr-6 font-mono text-4xl font-black text-white focus:border-kiosk-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {QUICK_USD_AMOUNTS.map((usd) => (
                <button
                  key={usd}
                  type="button"
                  onClick={() => setAmountUsd(usd)}
                  className={`kiosk-btn flex flex-col items-center justify-center border-4 py-6 ${
                    Math.abs(amountUsd - usd) < 0.05
                      ? 'border-kiosk-accent bg-kiosk-accent text-slate-950'
                      : 'border-slate-700 bg-kiosk-surface text-white'
                  }`}
                >
                  <span className="text-3xl font-black">Bs. {(usd * bcvRate).toFixed(0)}</span>
                  <span className="mt-1 text-lg font-bold opacity-80">${usd} USD</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={amountUsd <= 0}
            onClick={() => setStep(3)}
            className="kiosk-btn w-full bg-kiosk-accent py-6 text-3xl text-slate-950"
          >
            PAGAR Bs. {(amountUsd * bcvRate).toFixed(2)} (${amountUsd.toFixed(2)} USD)
          </button>
        </div>
      )}

      {/* PASO 3: Pago Multipago */}
      {step === 3 && (
        <MultiPaymentCheckout
          amountUsd={amountUsd}
          bcvRate={bcvRate}
          linkedUser={linkedUser}
          onRequireQrLogin={onRequireQrLogin}
          onConfirmPayment={handlePayment}
        />
      )}

      {/* COMPROBANTE / QR OPERADOR DE PISTA */}
      {step === 4 && (
        <div className="flex flex-1 flex-col items-center justify-center rounded-[2rem] border-4 border-emerald-400 bg-kiosk-surface p-8 text-center">
          <CheckCircle2 className="h-20 w-20 text-emerald-400" />
          <h3 className="mt-4 text-4xl font-black text-white">
            {receipt ? '¡PAGO APROBADO!' : 'ESCANEA PARA COMPLETAR PAGO MÓVIL'}
          </h3>
          <p className="mt-2 text-xl font-semibold text-emerald-200">
            {receipt
              ? `Surtidor #${pumpNumber} autorizado • Muestra este QR al operador de pista`
              : 'Esperando confirmación bancaria en tiempo real vía Webhook...'}
          </p>

          <div className="my-6 rounded-3xl bg-white p-6">
            <QRCodeSVG
              value={receipt?.qrValidationPayload || pendingQr || 'PENDING'}
              size={260}
              level="M"
            />
          </div>

          {receipt && (
            <div className="w-full max-w-md space-y-2 rounded-2xl bg-slate-900 p-5 text-left text-lg">
              {receipt.lines.map((line) => (
                <div key={line.label} className="flex justify-between">
                  <span className="text-slate-400">{line.label}:</span>
                  <span className="font-bold text-white">{line.value}</span>
                </div>
              ))}
            </div>
          )}

          {printStatus && (
            <div className="mt-4 flex items-center gap-2 text-lg font-bold text-kiosk-accent">
              <Printer className="h-6 w-6" />
              <span>{printStatus}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onBackHome}
            className="kiosk-btn mt-8 w-full max-w-md bg-kiosk-accent py-5 text-2xl text-slate-950"
          >
            FINALIZAR Y VOLVER AL INICIO
          </button>
        </div>
      )}
    </div>
  );
}
