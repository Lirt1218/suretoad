export type OnlineRole = 'p1' | 'p2';
export type OnlineSubMode = 'duel' | 'smash';

export interface OnlineFighterSync {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  action: string;
  actionTimer: number;
  actionDuration: number;
  hp: number;
  maxHp: number;
  energy: number;
  knockbackPct: number;
  hurtFlash: number;
  invulnTimer: number;
  onGround?: boolean;
  running?: boolean;
  stamina?: number;
  marioPower?: 'normal' | 'super' | 'fire';
  starTimer?: number;
  boomerang?: {
    active: boolean;
    x: number;
    y: number;
    angle: number;
  };
}

export interface OnlineProjSync {
  netId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  life: number;
  kind: 'wave' | 'fireball';
  color: string;
  glow: string;
}

export type OnlineFxPayload =
  | {
      kind: 'slash';
      x: number;
      y: number;
      facing: 1 | -1;
      radius: number;
      slashKind: 'slash1' | 'slash2' | 'slash3' | 'whirl' | 'downSlash' | 'spin';
      color: string;
      life: number;
      step?: number;
    }
  | { kind: 'dash'; x: number; y: number }
  | { kind: 'bombSpawn'; remoteId: number; x: number; y: number; vx: number; vy: number; fuse: number }
  | { kind: 'bombExplode'; remoteId: number; x: number; y: number }
  | { kind: 'diveSlam'; x: number; y: number }
  | { kind: 'parry'; x: number; y: number }
  | { kind: 'burst'; x: number; y: number; color: string; count: number; spd: number; pKind: 'spark' | 'dust' | 'ember' | 'shard' | 'ring' };

export interface OnlineRoomInfo {
  code: string;
  subMode: OnlineSubMode;
  arenaId: string;
  roundsToWin: number;
  createdAt: number;
}

export type OnlineServerMessage =
  | { type: 'room:created'; code: string; role: OnlineRole; subMode: OnlineSubMode; arenaId: string; roundsToWin: number }
  | { type: 'room:joined'; code: string; role: OnlineRole; subMode: OnlineSubMode; arenaId: string; roundsToWin: number }
  | { type: 'room:ready'; code: string; subMode: OnlineSubMode; arenaId: string; roundsToWin: number }
  | { type: 'room:error'; message: string }
  | { type: 'room:peer_left' }
  | { type: 'room:rematch' }
  | { type: 'p:sync'; role: OnlineRole; state: OnlineFighterSync }
  | { type: 'p:hit'; fromRole: OnlineRole; dmg: number; knockDir: 1 | -1; heavy: boolean }
  | { type: 'p:ko'; winner: OnlineRole }
  | { type: 'p:proj'; role: OnlineRole; proj: OnlineProjSync }
  | { type: 'p:parry'; role: OnlineRole; netId: string; x: number; y: number; vx: number; vy: number; damage: number; color: string }
  | { type: 'p:proj_kill'; role: OnlineRole; netId: string }
  | { type: 'p:fx'; role: OnlineRole; fx: OnlineFxPayload };

export class OnlineClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: OnlineServerMessage) => void>();
  public role: OnlineRole | null = null;
  public roomCode: string | null = null;
  public connected = false;

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;
      ws.onopen = () => {
        this.connected = true;
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as OnlineServerMessage;
          if (msg.type === 'room:created' || msg.type === 'room:joined') {
            this.role = msg.role;
            this.roomCode = msg.code;
          } else if (msg.type === 'room:peer_left') {
            // Keep role/code until caller leaves
          }
          for (const cb of this.listeners) cb(msg);
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        this.connected = false;
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket closed'));
        }
      };
      ws.onerror = () => {
        this.connected = false;
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket error'));
        }
      };
    });
  }

  public onMessage(cb: (msg: OnlineServerMessage) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public send(payload: unknown): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {
      // ignore send errors
    }
  }

  public createRoom(subMode: OnlineSubMode, arenaId: string, roundsToWin: number): void {
    this.send({ type: 'room:create', subMode, arenaId, roundsToWin });
  }

  public joinRoom(code: string): void {
    this.send({ type: 'room:join', code: code.trim().toUpperCase() });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
    this.roomCode = null;
    this.role = null;
  }

  public syncState(state: OnlineFighterSync): void {
    this.send({ type: 'p:sync', state });
  }

  public sendHit(dmg: number, knockDir: 1 | -1, heavy: boolean): void {
    this.send({ type: 'p:hit', dmg, knockDir, heavy });
  }

  public sendProj(proj: OnlineProjSync): void {
    this.send({ type: 'p:proj', proj });
  }

  public sendParry(netId: string, x: number, y: number, vx: number, vy: number, damage: number, color = '#fef08a'): void {
    this.send({ type: 'p:parry', netId, x, y, vx, vy, damage, color });
  }

  public sendProjKill(netId: string): void {
    this.send({ type: 'p:proj_kill', netId });
  }

  public sendFx(fx: OnlineFxPayload): void {
    this.send({ type: 'p:fx', fx });
  }

  public sendKO(winner: OnlineRole): void {
    this.send({ type: 'p:ko', winner });
  }

  public sendRematch(): void {
    this.send({ type: 'room:rematch' });
  }

  public disconnect(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connected = false;
    this.roomCode = null;
    this.role = null;
  }
}
