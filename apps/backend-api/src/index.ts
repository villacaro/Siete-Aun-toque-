import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env';
import { RawBodyRequest } from './middlewares/hmacWebhook';
import { KioskSocketGateway } from './sockets/kioskGateway';
import { createApiRouter } from './routes/apiRoutes';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: env.corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT'],
  },
  pingInterval: 15_000,
  pingTimeout: 10_000,
});

// Seguridad de cabeceras HTTP
app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
  })
);

// Captura de rawBody para validación criptográfica HMAC-SHA256 en Webhooks
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf.toString('utf8');
    },
  })
);

const gateway = new KioskSocketGateway(io);

app.get('/health', (_req, res) => {
  res.json({
    service: 'asteriscosiete-backend-api',
    status: 'OK',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1', createApiRouter(gateway));

// Manejo global de errores
app.use(
  (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[Backend Error]', err);
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: env.nodeEnv === 'production' ? 'Error interno del servidor' : err.message,
    });
  }
);

server.listen(env.port, () => {
  console.log(`[AsteriscoSiete Core API] Escuchando en http://localhost:${env.port}`);
  console.log(`[AsteriscoSiete Core API] WebSockets activos (Socket.io)`);
});
