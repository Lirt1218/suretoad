import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type Role = 'p1' | 'p2';
type SubMode = 'duel' | 'smash';

interface ClientMeta {
  ws: WebSocket;
  roomCode: string | null;
  role: Role | null;
}

interface OnlineRoom {
  code: string;
  subMode: SubMode;
  arenaId: string;
  roundsToWin: number;
  host: WebSocket | null;
  guest: WebSocket | null;
  createdAt: number;
}

const rooms = new Map<string, OnlineRoom>();
const clients = new Map<WebSocket, ClientMeta>();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 8999));
}

function safeSend(ws: WebSocket | null, payload: unknown): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore transient write errors
  }
}

function leaveCurrentRoom(meta: ClientMeta): void {
  if (!meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  const prevRole = meta.role;
  meta.roomCode = null;
  meta.role = null;
  if (!room) return;

  if (prevRole === 'p1') room.host = null;
  if (prevRole === 'p2') room.guest = null;

  const peer = prevRole === 'p1' ? room.guest : room.host;
  if (peer) {
    safeSend(peer, { type: 'room:peer_left' });
  }
  if (!room.host && !room.guest) {
    rooms.delete(room.code);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const waiting = Array.from(rooms.values())
      .filter((r) => r.host && !r.guest)
      .map((r) => ({
        code: r.code,
        subMode: r.subMode,
        arenaId: r.arenaId,
        roundsToWin: r.roundsToWin,
        createdAt: r.createdAt,
      }))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);
    res.json({ rooms: waiting });
  });

  const server = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-vite-hmr-ws',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled */'
              );
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Isolate game multiplayer WebSocket upgrades to /ws only so no other HTTP upgrade collides.
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      pathname = '/';
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = { ws, roomCode: null, role: null };
    clients.set(ws, meta);

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type ?? '');

      if (type === 'room:create') {
        leaveCurrentRoom(meta);
        const subMode: SubMode = msg.subMode === 'smash' ? 'smash' : 'duel';
        const arenaId = typeof msg.arenaId === 'string' && msg.arenaId.length < 40 ? msg.arenaId : 'arena_sanctum';
        const roundsToWin = Math.max(1, Math.min(5, Number(msg.roundsToWin) || 3));
        const code = generateRoomCode();
        const room: OnlineRoom = {
          code,
          subMode,
          arenaId,
          roundsToWin,
          host: ws,
          guest: null,
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        meta.roomCode = code;
        meta.role = 'p1';
        safeSend(ws, {
          type: 'room:created',
          code,
          role: 'p1',
          subMode,
          arenaId,
          roundsToWin,
        });
        return;
      }

      if (type === 'room:join') {
        const rawCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(rawCode);
        if (!room || !room.host) {
          safeSend(ws, { type: 'room:error', message: 'ROOM_NOT_FOUND' });
          return;
        }
        if (room.guest && room.guest !== ws) {
          safeSend(ws, { type: 'room:error', message: 'ROOM_FULL' });
          return;
        }
        leaveCurrentRoom(meta);
        room.guest = ws;
        meta.roomCode = room.code;
        meta.role = 'p2';
        safeSend(ws, {
          type: 'room:joined',
          code: room.code,
          role: 'p2',
          subMode: room.subMode,
          arenaId: room.arenaId,
          roundsToWin: room.roundsToWin,
        });
        const readyPayload = {
          type: 'room:ready',
          code: room.code,
          subMode: room.subMode,
          arenaId: room.arenaId,
          roundsToWin: room.roundsToWin,
        };
        safeSend(room.host, readyPayload);
        safeSend(room.guest, readyPayload);
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(meta);
        return;
      }

      if (!meta.roomCode || !meta.role) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const peer = meta.role === 'p1' ? room.guest : room.host;

      if (type === 'p:sync') {
        safeSend(peer, {
          type: 'p:sync',
          role: meta.role,
          state: msg.state,
        });
      } else if (type === 'p:hit') {
        const dmg = Math.max(1, Math.min(120, Math.round(Number(msg.dmg) || 20)));
        const knockDir = Number(msg.knockDir) < 0 ? -1 : 1;
        const heavy = Boolean(msg.heavy);
        safeSend(peer, {
          type: 'p:hit',
          fromRole: meta.role,
          dmg,
          knockDir,
          heavy,
        });
      } else if (type === 'p:ko') {
        const winner = msg.winner === 'p2' ? 'p2' : 'p1';
        safeSend(room.host, { type: 'p:ko', winner });
        safeSend(room.guest, { type: 'p:ko', winner });
      } else if (type === 'room:rematch') {
        safeSend(room.host, { type: 'room:rematch' });
        safeSend(room.guest, { type: 'room:rematch' });
      } else if (type === 'p:proj') {
        safeSend(peer, {
          type: 'p:proj',
          role: meta.role,
          proj: msg.proj,
        });
      } else if (type === 'p:parry') {
        const netId = typeof msg.netId === 'string' && msg.netId.length < 64 ? msg.netId : '';
        if (netId) {
          safeSend(peer, {
            type: 'p:parry',
            role: meta.role,
            netId,
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            vx: Number(msg.vx) || 0,
            vy: Number(msg.vy) || 0,
            damage: Math.max(1, Math.min(120, Math.round(Number(msg.damage) || 28))),
            color: typeof msg.color === 'string' && msg.color.length < 24 ? msg.color : '#fef08a',
          });
        }
      } else if (type === 'p:proj_kill') {
        const netId = typeof msg.netId === 'string' && msg.netId.length < 64 ? msg.netId : '';
        if (netId) {
          safeSend(peer, {
            type: 'p:proj_kill',
            role: meta.role,
            netId,
          });
        }
      } else if (type === 'p:fx' && msg.fx && typeof msg.fx === 'object') {
        safeSend(peer, {
          type: 'p:fx',
          role: meta.role,
          fx: msg.fx,
        });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(meta);
      clients.delete(ws);
    });

    ws.on('error', () => {
      leaveCurrentRoom(meta);
      clients.delete(ws);
    });
  });

  // Periodic room cleanup (stale > 30 min)
  setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.createdAt < cutoff && (!room.host || !room.guest)) {
        safeSend(room.host, { type: 'room:peer_left' });
        rooms.delete(code);
      }
    }
  }, 60_000);

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Emberblade server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
