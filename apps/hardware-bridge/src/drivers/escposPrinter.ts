import fs from 'fs';
import { PaperLevel, ThermalReceiptPayload } from '@asteriscosiete/shared-types';

const ESC = 0x1b;
const GS = 0x1d;

/**
 * Driver de Impresora Térmica de 80 mm (48 columnas) compatible con protocolo ESC/POS.
 * Genera comandos binarios nativos incluyendo código QR de validación para operador de pista
 * y corte automático de papel.
 */
export class EscPosPrinter80mm {
  private paperLevel: PaperLevel = 'OK';
  private readonly devicePath: string;
  private readonly simulate: boolean;

  constructor(devicePath = '/dev/usb/lp0', simulate = true) {
    this.devicePath = devicePath;
    this.simulate = simulate;
  }

  getPaperLevel(): PaperLevel {
    return this.paperLevel;
  }

  /**
   * Construye el comando ESC/POS estándar GS ( k para imprimir un código QR nativo en 80mm.
   */
  private buildQrCommands(data: string): Buffer {
    const storeLen = data.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;

    const modelCmd = Buffer.from([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]); // Model 2
    const sizeCmd = Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x06]); // Module size 6
    const eccCmd = Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]); // Error correction M
    const storeHeader = Buffer.from([GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]);
    const dataBuf = Buffer.from(data, 'utf8');
    const printCmd = Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]);

    return Buffer.concat([modelCmd, sizeCmd, eccCmd, storeHeader, dataBuf, printCmd]);
  }

  buildReceiptBuffer(receipt: ThermalReceiptPayload): Buffer {
    const chunks: Buffer[] = [];
    const text = (str: string) => chunks.push(Buffer.from(`${str}\n`, 'utf8'));

    // Inicializar impresora + Centrar + Negrita
    chunks.push(Buffer.from([ESC, 0x40]));
    chunks.push(Buffer.from([ESC, 0x61, 0x01]));
    chunks.push(Buffer.from([ESC, 0x45, 0x01]));
    text('*** ASTERISCOSIETE *7 ***');
    text(receipt.stationName);
    text(`RIF: ${receipt.stationRif} | Kiosco: ${receipt.kioskId}`);
    text('------------------------------------------------');
    text(receipt.title);
    chunks.push(Buffer.from([ESC, 0x45, 0x00]));
    chunks.push(Buffer.from([ESC, 0x61, 0x00]));

    text(`Fecha: ${new Date(receipt.timestamp).toLocaleString('es-VE')}`);
    for (const line of receipt.lines) {
      text(`${line.label}: ${line.value}`);
    }
    text('------------------------------------------------');
    text(`TOTAL USD (Ref BCV): $${receipt.totalUsd.toFixed(2)}`);
    text(`TOTAL BOLIVARES:     Bs. ${receipt.totalVes.toFixed(2)}`);
    text(`Tasa BCV aplicada:   Bs. ${receipt.bcvRate.toFixed(4)}`);
    text(`Metodo de pago:      ${receipt.paymentMethod}`);
    if (receipt.approvalCode) {
      text(`Codigo Aprobacion:   ${receipt.approvalCode}`);
    }
    text('------------------------------------------------');

    // Centrar e imprimir QR de validación de pista
    chunks.push(Buffer.from([ESC, 0x61, 0x01]));
    chunks.push(this.buildQrCommands(receipt.qrValidationPayload));
    if (receipt.operatorNote) {
      text(`\n${receipt.operatorNote}`);
    }
    text('\nGracias por usar AsteriscoSiete *7\n\n\n');

    // Corte parcial de papel (GS V 66 0)
    chunks.push(Buffer.from([GS, 0x56, 0x42, 0x00]));
    return Buffer.concat(chunks);
  }

  async print(receipt: ThermalReceiptPayload): Promise<{ printed: boolean; paperLevel: PaperLevel }> {
    const rawEscPos = this.buildReceiptBuffer(receipt);

    if (this.simulate) {
      console.log(`[ESC/POS 80mm SIMULADO] Imprimiendo ticket ${receipt.transactionId} (${rawEscPos.length} bytes)`);
      return { printed: true, paperLevel: this.paperLevel };
    }

    await fs.promises.writeFile(this.devicePath, rawEscPos);
    return { printed: true, paperLevel: this.paperLevel };
  }
}
