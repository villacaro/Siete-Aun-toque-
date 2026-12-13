'use client';

import React from 'react';
import { Delete } from 'lucide-react';

interface NumericKeypadProps {
  value: string;
  maxLength?: number;
  allowDecimal?: boolean;
  onChange: (next: string) => void;
}

export function NumericKeypad({
  value,
  maxLength = 15,
  allowDecimal = false,
  onChange,
}: NumericKeypadProps) {
  const pushDigit = (digit: string) => {
    if (value.length >= maxLength) return;
    if (digit === '.' && (!allowDecimal || value.includes('.'))) return;
    onChange(`${value}${digit}`);
  };

  const backspace = () => onChange(value.slice(0, -1));
  const clear = () => onChange('');

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', allowDecimal ? '.' : 'C', '0', 'DEL'];

  return (
    <div className="grid grid-cols-3 gap-3">
      {keys.map((k) => {
        if (k === 'DEL') {
          return (
            <button
              key={k}
              type="button"
              onClick={backspace}
              className="kiosk-btn flex h-20 items-center justify-center border-2 border-red-500/70 bg-red-950/60 text-2xl text-red-200"
            >
              <Delete className="h-8 w-8" />
            </button>
          );
        }
        if (k === 'C') {
          return (
            <button
              key={k}
              type="button"
              onClick={clear}
              className="kiosk-btn h-20 border-2 border-slate-600 bg-slate-800 text-2xl text-slate-200"
            >
              LIMPIAR
            </button>
          );
        }
        return (
          <button
            key={k}
            type="button"
            onClick={() => pushDigit(k)}
            className="kiosk-btn h-20 border-2 border-slate-700 bg-kiosk-surfaceAlt text-4xl font-black text-white active:border-kiosk-accent active:bg-kiosk-accent active:text-slate-950"
          >
            {k}
          </button>
        );
      })}
    </div>
  );
}
