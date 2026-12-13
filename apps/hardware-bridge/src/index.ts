import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import { ThermalReceiptPayload } from '@asteriscosiete/shared-types';
import { EscPosPrinter80mm } from './drivers/escposPrinter';
import { PinPadDriver } from './drivers/pinPadDriver';
import { QrScanner2DDriver } from './drivers/qrScanner2d';

dotenv.config();

const PORT = Number(process.env.HARDWARE_BRIDGE_PORT || 9100);
const SIMULATE = process.env.KIOSK_SIMULATE_HARDWARE !== 'false';

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json({ limit: '512kb' }));

const printer = new EscPosPrinter80mm(process.env.PRINTER_DEVICE_PATH, SIMULATE);
const pinPad = new PinPadDriver(process.env.PINPAD_ENDPOINT, SIMULATE);
const scanner = new QrScanner2DDriver();

// Reenviar lecturas del escáner 2D en tiempo real al Kiosco UI local
scanner.on('scan', (scanPayload) => {
  io.emit('scanner:qr', scanPayload);
});

app.get('/hardware/health', (_req, res) => {
  res.json({
    online: true,
    simulated: SIMULATE,
    printerPaperLevel: printer.getPaperLevel(),
    pinPadStatus: pinPad.getStatus(),
    scannerStatus: scanner.getStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.post('/hardware/print', async (req, res) => {
  try {
    const receipt = req.body as ThermalReceiptPayload;
    const result = await printer.print(receipt);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      printed: false,
      error: err instanceof Error ? err.message : 'Error de impresora térmica 80mm',
    });
  }
});

app.post('/hardware/pinpad/charge', async (req, res) => {
  try {
    const { amountVes, transactionRef } = req.body as {
      amountVes: number;
      transactionRef: string;
    };
    const result = await pinPad.charge({ amountVes, transactionRef });
    res.json(result);
  } catch (err) {
    res.status(502).json({
      approved: false,
      error: err instanceof Error ? err.message : 'Error de PIN Pad bancario',
    });
  }
});

// Endpoint de prueba para simular una lectura física del escáner 2D
app.post('/hardware/scanner/simulate', (req, res) => {
  const { rawQrContent } = req.body as { rawQrContent?: string };
  scanner.emitSimulatedScan(rawQrContent || 'AS7WLT:usr-demo-001:EXPRESS');
  res.json({ emitted: true });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[Hardware Bridge Local] Escuchando en http://127.0.0.1:${PORT} (Simulación: ${SIMULATE})`);
});
