import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { DeviceService } from '../services/deviceService.js';
import { config } from '../config/index.js';

export class WSManager {
  private static wss: WebSocketServer;

  public static init(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket) => {
      // Send initial snapshot on connection
      try {
        const summary = DeviceService.getDeviceSummary(config.defaultDeviceId);
        ws.send(JSON.stringify({ type: 'SNAPSHOT', payload: summary }));
      } catch (err) {
        console.error('[WS] Failed to send initial snapshot:', err);
      }

      ws.on('message', (message: string) => {
        try {
          const data = JSON.parse(message.toString());
          if (data.type === 'PING') {
            ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
          } else if (data.type === 'GET_SUMMARY') {
            const summary = DeviceService.getDeviceSummary(data.deviceId || config.defaultDeviceId);
            ws.send(JSON.stringify({ type: 'SNAPSHOT', payload: summary }));
          }
        } catch (e) {
          // ignore invalid messages
        }
      });

      ws.on('error', (err) => {
        console.error('[WS] Client error:', err);
      });
    });

    console.log('[WS] WebSocket server initialized on path /ws');
  }

  public static broadcast(type: string, payload: any) {
    if (!this.wss) return;
    const message = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(message);
        } catch (err) {
          console.error('[WS] Broadcast send error:', err);
        }
      }
    }
  }

  public static getConnectedClientsCount(): number {
    return this.wss ? this.wss.clients.size : 0;
  }
}
