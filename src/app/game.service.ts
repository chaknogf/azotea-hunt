import { Injectable, computed, signal } from '@angular/core';
import { WS_URL } from './config';

export interface Done { photo?: boolean; bonus?: boolean; timer?: boolean; }
export type St = 'pending' | 'ok' | 'no' | undefined;
export interface Sub { photoSt?: St; bonusSt?: St; timerSt?: St; timerMs?: number; answer?: string; hasPhoto?: boolean; hint?: boolean; }
export interface Team { name: string; score: number; done: Record<number, Done>; sub: Record<number, Sub>; }
export interface Celebration { clue: number; pts: number; full: boolean; pieces: { x: number; y: number; r: number; d: number; c: string }[]; }

const COLORS = ['#3fa96b', '#9bdc8a', '#f2c94c', '#ff9f5a', '#6fcf97'];

@Injectable({ providedIn: 'root' })
export class GameService {
  room = signal(localStorage.getItem('room') ?? '');
  team = signal(localStorage.getItem('team') ?? '');
  role = signal<'player' | 'judge'>('player');
  error = signal('');
  joined = signal(false);
  connected = signal(false);
  teams = signal<Team[]>([]);
  feed = signal<string[]>([]);
  celebration = signal<Celebration | null>(null);
  photos = signal<Record<string, string>>({}); // solo el juez las recibe

  ranking = computed(() => [...this.teams()].sort((a, b) => b.score - a.score));
  me = computed(() => this.teams().find(t => t.name === this.team()));
  done = computed(() => this.me()?.done ?? {});
  score = computed(() => this.me()?.score ?? 0);

  private ws?: WebSocket;
  private prev: Record<number, Done> | null = null;

  join(room: string, team: string, judge = false) {
    this.role.set(judge ? 'judge' : 'player');
    this.error.set('');
    localStorage.setItem('role', this.role());
    this.room.set(room.trim().toUpperCase());
    this.team.set(team.trim());
    localStorage.setItem('room', this.room());
    localStorage.setItem('team', this.team());
    this.joined.set(true);
    this.photos.set({});
    this.connect();
  }

  leave() { this.joined.set(false); this.ws?.close(); this.prev = null; this.teams.set([]); this.photos.set({}); }
  sendPhoto(clue: number, data: string) { this.send({ t: 'photo', clue, data }); }
  grade(team: string, clue: number, kind: 'photo' | 'bonus' | 'timer', ok: boolean) { this.send({ t: 'grade', team, clue, kind, ok }); }
  getPhoto(team: string, clue: number) { this.send({ t: 'getPhoto', team, clue }); }
  sendAnswer(clue: number, text: string) { this.send({ t: 'answer', clue, text }); }
  sendTimer(clue: number, ms: number) { this.send({ t: 'timer', clue, ms }); }
  getMyPhotos() { this.send({ t: 'getPhotos' }); }

  private send(m: object) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }

  private connect() {
    this.ws?.close();
    const ws = (this.ws = new WebSocket(WS_URL));
    ws.onopen = () => { this.connected.set(true); this.send({ t: 'join', room: this.room(), team: this.team(), judge: this.role() === 'judge', key: localStorage.getItem('jkey:' + this.room()) }); };
    ws.onclose = () => { this.connected.set(false); if (this.joined() && this.ws === ws) setTimeout(() => this.connect(), 1500); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'state') { this.teams.set(m.teams); this.feed.set(m.feed); this.diff(); }
      if (m.t === 'joined' && m.key) localStorage.setItem('jkey:' + this.room(), m.key);
      if (m.t === 'error') { this.error.set(m.msg); this.leave(); }
      if (m.t === 'photo') this.photos.update(p => ({ ...p, [m.team + '|' + m.clue]: m.data }));
    };
  }

  private diff() {
    const now = this.done();
    if (this.prev) {
      for (const id of Object.keys(now).map(Number)) {
        const a = this.prev[id] ?? {}, b = now[id];
        const pts = (b.photo && !a.photo ? 10 : 0) + (b.bonus && !a.bonus ? 5 : 0) + (b.timer && !a.timer ? 5 : 0);
        if (pts) this.celebrate(id, pts, !!(b.photo && b.bonus));
      }
    }
    this.prev = JSON.parse(JSON.stringify(now));
  }

  private celebrate(clue: number, pts: number, full: boolean) {
    const pieces = Array.from({ length: full ? 36 : 16 }, (_, i) => ({
      x: (Math.random() - 0.5) * 340, y: -(100 + Math.random() * 260), r: Math.random() * 720, d: Math.random() * 0.25, c: COLORS[i % COLORS.length],
    }));
    this.celebration.set({ clue, pts, full, pieces });
    setTimeout(() => this.celebration.set(null), 2300);
  }
}
