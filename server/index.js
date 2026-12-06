import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { randomUUID } from 'crypto';

// Pista para el juez: cada alternativa es una lista de palabras que deben aparecer.
const ANSWERS = {
  1: [['espacio', 'indigo']], 2: [['perro'], ['perrito']], 3: [['brasil', 'paraguay']], 4: [['sacatepequez']],
  5: [['marimba']], 6: [['roja'], ['rojo']], 7: [['maiz'], ['mazorca']], 8: [['nube'], ['humo']],
  9: [['santana'], ['land', 'rover']], 10: [['silla']], 11: [['beneficio']],
};
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const matches = (id, text) => { const t = norm(text); return (ANSWERS[id] ?? []).some(alt => alt.every(w => t.includes(w))); };

// team.sub[id] = { photo, photoSt, answer, bonusSt, timerMs, timerSt, hint }   (St: 'pending' | 'ok' | 'no')
const doneOf = team => Object.fromEntries(Object.entries(team.sub).map(([id, s]) => [id, { photo: s.photoSt === 'ok', bonus: s.bonusSt === 'ok', timer: s.timerSt === 'ok' }]));
const scoreOf = done => Object.values(done).reduce((n, d) => n + (d.photo ? 10 : 0) + (d.bonus ? 5 : 0) + (d.timer ? 5 : 0), 0);
function view(team, judge) {
  const done = doneOf(team), sub = {};
  for (const [id, s] of Object.entries(team.sub))
    sub[id] = { photoSt: s.photoSt, bonusSt: s.bonusSt, timerSt: s.timerSt, timerMs: s.timerMs, answer: s.answer, hasPhoto: !!s.photo, ...(judge ? { hint: s.hint } : {}) };
  return { name: team.name, done, score: scoreOf(done), sub };
}

const rooms = new Map(); // código -> { teams, feed, last, judgeKey }
const server = createServer((_, res) => { res.writeHead(200); res.end('azotea-hunt ok'); });
const wss = new WebSocketServer({ server, maxPayload: 3 * 1024 * 1024 });
const json = o => JSON.stringify(o);
const log = (room, text) => { room.feed.unshift(text); room.feed.length = Math.min(room.feed.length, 15); };

function broadcast(code) {
  const room = rooms.get(code), teams = [...room.teams.values()];
  for (const c of wss.clients) {
    if (c.readyState !== 1 || c.room !== code) continue;
    // El juez ve todo; cada participante solo ve su propio avance
    c.send(json(c.judge
      ? { t: 'state', teams: teams.map(t => view(t, true)), feed: room.feed }
      : { t: 'state', teams: teams.filter(t => t.name === c.team).map(t => view(t, false)), feed: [] }));
  }
}

wss.on('connection', ws => {
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }

    if (m.t === 'join') {
      const code = String(m.room ?? '').toUpperCase().slice(0, 8), name = String(m.team ?? '').trim().slice(0, 20);
      if (!code) return;
      if (!rooms.has(code)) rooms.set(code, { teams: new Map(), feed: [], last: Date.now(), judgeKey: null });
      const room = rooms.get(code);
      if (m.judge) {
        if (room.judgeKey && room.judgeKey !== m.key) return ws.send(json({ t: 'error', msg: 'Esta sala ya tiene juez.' }));
        room.judgeKey ??= randomUUID();
        ws.room = code; ws.judge = true;
        ws.send(json({ t: 'joined', role: 'judge', key: room.judgeKey }));
        return broadcast(code);
      }
      if (!name) return;
      if (!room.teams.has(name)) { room.teams.set(name, { name, sub: {} }); log(room, `${name} se unió al juego`); }
      ws.room = code; ws.team = name;
      ws.send(json({ t: 'joined', role: 'player' }));
      return broadcast(code);
    }

    const room = rooms.get(ws.room);
    if (!room) return;
    room.last = Date.now();

    // ---- Juez ----
    if (ws.judge) {
      const team = room.teams.get(m.team), id = Number(m.clue), s = team?.sub[id];
      if (!s) return;
      if (m.t === 'getPhoto' && s.photo) return ws.send(json({ t: 'photo', team: team.name, clue: id, data: s.photo }));
      if (m.t === 'grade') {
        const st = m.ok ? 'ok' : 'no';
        if (m.kind === 'photo' && s.photo) s.photoSt = st;
        else if (m.kind === 'bonus' && s.answer) s.bonusSt = st;
        else if (m.kind === 'timer' && typeof s.timerMs === 'number') s.timerSt = st;
        else return;
        const what = m.kind === 'photo' ? 'Foto' : m.kind === 'timer' ? 'Bonus de tiempo' : 'Bonus';
        log(room, `${what} de ${team.name} (pista ${id}): ${m.ok ? 'aprobado' : 'rechazado'}`);
        broadcast(ws.room);
      }
      return;
    }

    // ---- Participante ----
    const team = room.teams.get(ws.team);
    if (!team) return;
    if (m.t === 'getPhotos') {
      for (const [cid, s] of Object.entries(team.sub)) if (s.photo) ws.send(json({ t: 'photo', team: team.name, clue: Number(cid), data: s.photo }));
      return;
    }
    const id = Number(m.clue);
    if (!(id >= 1 && id <= 11)) return;
    const s = (team.sub[id] ??= {});
    if (m.t === 'photo' && s.photoSt !== 'ok' && typeof m.data === 'string' && m.data.startsWith('data:image/jpeg') && m.data.length < 2.5e6) {
      s.photo = m.data; s.photoSt = 'pending';
      log(room, `${team.name} envió foto de la pista ${id}`);
      for (const c of wss.clients) if (c.judge && c.room === ws.room && c.readyState === 1) c.send(json({ t: 'photo', team: team.name, clue: id, data: m.data }));
    }
    if (m.t === 'answer' && s.bonusSt !== 'ok') {
      const text = String(m.text ?? '').trim().slice(0, 120);
      if (!text) return;
      s.answer = text; s.bonusSt = 'pending'; s.hint = matches(id, text);
      log(room, `${team.name} respondió el bonus de la pista ${id}`);
    }
    if (m.t === 'timer' && s.timerSt !== 'ok') {
      const ms = Number(m.ms);
      if (!Number.isFinite(ms) || ms < 0 || ms > 24 * 3600e3) return;
      s.timerMs = Math.round(ms); s.timerSt = 'pending';
      const mm = Math.floor(ms / 60000), ss = Math.floor((ms % 60000) / 1000);
      log(room, `${team.name} registró ${mm}:${String(ss).padStart(2, '0')} en bici (pista ${id})`);
    }
    broadcast(ws.room);
  });
});

setInterval(() => {
  for (const c of wss.clients) { if (!c.alive) c.terminate(); else { c.alive = false; c.ping(); } }
  for (const [k, r] of rooms) if (Date.now() - r.last > 12 * 3600e3) rooms.delete(k);
}, 30000);

server.listen(process.env.PORT || 8080, '0.0.0.0');
