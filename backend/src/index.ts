import express from 'express';
import http from 'http';
import cors from 'cors';
import { config } from './config/index.js';
import { apiRouter } from './api/routes.js';
import { WSManager } from './websocket/index.js';
import { db } from './database/index.js';

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Request Logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api') && req.path !== '/api/readings/latest') {
      console.log(`[HTTP] ${req.method} ${req.path} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// Health check endpoint
app.get('/healthcheck', (req, res) => {
  res.json({
    status: 'ONLINE',
    service: 'SensorSphere Backend Telemetry Service',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    ws_clients: WSManager.getConnectedClientsCount(),
  });
});

// Mount API routes
app.use('/api', apiRouter);

// Initialize WebSocket
WSManager.init(server);

// Start Server
server.listen(config.port, config.host, () => {
  console.log(`
=====================================================
  SensorSphere Industrial IoT Backend Running
  REST API:      http://${config.host}:${config.port}/api
  WebSocket:     ws://${config.host}:${config.port}/ws
  Healthcheck:   http://${config.host}:${config.port}/healthcheck
  Database:      SQLite (${config.dbPath})
  Default Device:${config.defaultDeviceId}
=====================================================
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[SYS] Shutting down gracefully...');
  server.close(() => {
    process.exit(0);
  });
});

export default app;
