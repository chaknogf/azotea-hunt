import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { CLUES, Clue, MAX_SCORE } from './clues';
import { GameService, Sub, Team } from './game.service';
import { TreasureMapComponent } from './treasure-map.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TreasureMapComponent],
  template: `
  @if (!g.joined()) {
    <section class="join">
      <div class="leaf">🌿</div>
      <h1>Búsqueda de pistas</h1>
      <p>Finca La Azotea · Jocotenango</p>
      <div class="seg-toggle">
        <button [class.on]="!judge()" (click)="judge.set(false)">Participante</button>
        <button [class.on]="judge()" (click)="judge.set(true)">Juez</button>
      </div>
      <input placeholder="Código de sala" [value]="roomIn()" maxlength="8" autocapitalize="characters" (input)="roomIn.set($any($event.target).value)">
      @if (!judge()) { <input placeholder="Nombre del equipo" [value]="teamIn()" maxlength="20" (input)="teamIn.set($any($event.target).value)"> }
      @if (g.error()) { <p class="bad">{{ g.error() }}</p> }
      <button class="btn" [disabled]="!roomIn().trim() || (!judge() && !teamIn().trim())" (click)="g.join(roomIn(), teamIn(), judge())">
        {{ judge() ? 'Entrar como juez' : 'Entrar al juego' }}
      </button>
      <small>{{ judge() ? 'Solo hay un juez por sala: verás el avance de todos los equipos.' : 'Un celular por equipo. Si te desconectas, vuelve a entrar con el mismo nombre.' }}</small>
    </section>
  } @else if (g.role() === 'judge') {
    <header class="top">
      <div><small>Sala {{ g.room() }}</small><h2>Panel del juez</h2></div>
      <span class="dot" [class.on]="g.connected()"></span>
    </header>
    <main>
      <section class="card">
        <h3>Equipos ({{ g.ranking().length }})</h3>
        @for (t of g.ranking(); track t.name) {
          <button class="team" (click)="openReview(t)">
            <div class="row"><b>{{ t.name }}</b>@if (pending(t)) { <span class="badge">{{ pending(t) }} por revisar</span> }<em>{{ t.score }}<small>/{{ max }}</small></em></div>
            <div class="bar"><i [style.width.%]="(t.score / max) * 100"></i></div>
            <div class="chips">
              @for (c of clues; track c.id) { <span class="chip" [class.full]="st(t, c.id) === 2" [class.half]="st(t, c.id) === 1" [class.pend]="isPend(t, c.id)">{{ c.id }}</span> }
            </div>
          </button>
        } @empty { <p class="feed">Esperando a que los equipos entren...</p> }
      </section>
      <section class="card">
        <h3>Lo último</h3>
        @for (f of g.feed(); track $index) { <p class="feed">{{ f }}</p> } @empty { <p class="feed">Aún no hay jugadas.</p> }
      </section>
      <button class="link" (click)="g.leave()">Salir de la sala</button>
    </main>
    @if (reviewTeam(); as rt) {
      <div class="scrim" (click)="review.set(null)"></div>
      <section class="sheet review-sheet">
        <div class="grab"></div>
        <div class="rev-sticky">
          <header class="rev-top">
            <div>
              <h2>{{ rt.name }}</h2>
              <small aria-live="polite">{{ rt.score }}/{{ max }} pts · {{ pendingClueCount(rt) }} por revisar</small>
            </div>
            <span class="rev-count" [class.clear]="!pendingClueCount(rt)">{{ pendingClueCount(rt) }}</span>
          </header>

          <div class="seg-toggle">
            <button [class.on]="reviewFilter() === 'pending'" (click)="reviewFilter.set('pending')">Pendientes ({{ pendingClueCount(rt) }})</button>
            <button [class.on]="reviewFilter() === 'all'" (click)="reviewFilter.set('all')">Todas ({{ submittedCount(rt) }})</button>
          </div>
        </div>

        <div class="rev-grid">
          @for (x of reviewList(rt); track x.c.id) {
            <article class="rev" [class.rev-done]="!isPend(rt, x.c.id)" [class.rev-pend]="isPend(rt, x.c.id)">
              <header class="rev-head">
                <span class="rev-emoji">{{ x.c.emoji }}</span>
                <div class="rev-title">
                  <b>{{ x.c.id }}. {{ x.c.title }}</b>
                  <small class="rev-state" [class.pend]="isPend(rt, x.c.id)">{{ isPend(rt, x.c.id) ? '● Nuevo por revisar' : '✓ Revisada' }}</small>
                </div>
              </header>

              @if (x.s.hasPhoto) {
                <div class="sub-card" [class.ok]="x.s.photoSt === 'ok'" [class.no]="x.s.photoSt === 'no'">
                  <div class="sub-head"><b>📸 Foto</b><span class="pts">+10</span></div>
                  @if (g.photos()[rt.name + '|' + x.c.id]; as src) {
                    <img class="shot" [src]="src" [alt]="'Foto enviada por ' + rt.name">
                  } @else {
                    <div class="shot-ph">Cargando foto…</div>
                  }
                  <div class="verdict">
                    <button class="vb ok" [class.sel]="x.s.photoSt === 'ok'" [attr.aria-pressed]="x.s.photoSt === 'ok'" [attr.aria-label]="'Aprobar foto de ' + x.c.title" (click)="g.grade(rt.name, x.c.id, 'photo', true)">✓ Aprobar</button>
                    <button class="vb no" [class.sel]="x.s.photoSt === 'no'" [attr.aria-pressed]="x.s.photoSt === 'no'" [attr.aria-label]="'Rechazar foto de ' + x.c.title" (click)="g.grade(rt.name, x.c.id, 'photo', false)">✗ Rechazar</button>
                  </div>
                </div>
              }

              @if (x.s.answer) {
                <div class="sub-card" [class.ok]="x.s.bonusSt === 'ok'" [class.no]="x.s.bonusSt === 'no'">
                  <div class="sub-head"><b>💬 Respuesta</b><span class="pts">+5</span></div>
                  <small class="sub-q">{{ x.c.question }}</small>
                  <p class="answer">«{{ x.s.answer }}»</p>
                  <span class="hint" [class.match]="x.s.hint">{{ x.s.hint ? '✓ Coincide con la clave' : '⚠ Revisar manualmente' }}</span>
                  <div class="verdict">
                    <button class="vb ok" [class.sel]="x.s.bonusSt === 'ok'" [attr.aria-pressed]="x.s.bonusSt === 'ok'" [attr.aria-label]="'Aprobar respuesta de ' + x.c.title" (click)="g.grade(rt.name, x.c.id, 'bonus', true)">✓ Aprobar</button>
                    <button class="vb no" [class.sel]="x.s.bonusSt === 'no'" [attr.aria-pressed]="x.s.bonusSt === 'no'" [attr.aria-label]="'Rechazar respuesta de ' + x.c.title" (click)="g.grade(rt.name, x.c.id, 'bonus', false)">✗ Rechazar</button>
                  </div>
                </div>
              }

              @if (x.s.timerMs !== undefined) {
                <div class="sub-card" [class.ok]="x.s.timerSt === 'ok'" [class.no]="x.s.timerSt === 'no'">
                  <div class="sub-head"><b>⏱️ Tiempo bici</b><span class="pts">+5</span></div>
                  <p class="answer time">{{ fmtMs(x.s.timerMs) }}</p>
                  <div class="verdict">
                    <button class="vb ok" [class.sel]="x.s.timerSt === 'ok'" [attr.aria-pressed]="x.s.timerSt === 'ok'" [attr.aria-label]="'Aprobar tiempo de ' + x.c.title" (click)="g.grade(rt.name, x.c.id, 'timer', true)">✓ Aprobar</button>
                    <button class="vb no" [class.sel]="x.s.timerSt === 'no'" [attr.aria-pressed]="x.s.timerSt === 'no'" [attr.aria-label]="'Rechazar tiempo de ' + x.c.title" (click)="g.grade(rt.name, x.c.id, 'timer', false)">✗ Rechazar</button>
                  </div>
                </div>
              }

              @if (isPend(rt, x.c.id)) {
                <button class="btn quick" (click)="approveClue(rt, x.c, x.s)">✓ Aprobar todo</button>
              }
            </article>
          } @empty {
            @if (reviewFilter() === 'pending') {
              <div class="rev-empty">
                <span>🎉</span>
                <b>Todo revisado</b>
                <small>No quedan envíos pendientes de este equipo.</small>
                <button class="btn ghost" (click)="reviewFilter.set('all')">Ver todas las respuestas</button>
              </div>
            } @else {
              <div class="rev-empty">
                <span>🌿</span>
                <b>Sin envíos todavía</b>
                <small>Este equipo aún no ha enviado fotos ni respuestas.</small>
              </div>
            }
          }
        </div>
        <button class="link" (click)="review.set(null)">Cerrar</button>
      </section>
    }
  } @else {
    <header class="top">
      <div><small>Sala {{ g.room() }}</small><h2>{{ g.team() }}</h2></div>
      <div class="score"><b>{{ g.score() }}</b><small>/{{ max }}</small></div>
      <span class="dot" [class.on]="g.connected()" [title]="g.connected() ? 'Conectado' : 'Reconectando...'"></span>
    </header>
    <main>
      <section class="card mapcard">
        <app-treasure-map [done]="g.done()" [realized]="realizedIds()"/>
        <div class="bar"><i [style.width.%]="(g.score() / max) * 100"></i></div>
        <small>{{ fullCount() }} de 11 completas · {{ realizedCount() }} realizadas</small>
      </section>
      @for (c of clues; track c.id) {
        <button class="clue" [class.full]="status(c.id) === 2" [class.done]="realized(c.id) && status(c.id) !== 2" (click)="openClue(c)">
          <span class="emo"><span class="num">{{ c.id }}</span>{{ c.emoji }}</span>
          <span class="t"><b>{{ c.title }}</b><small>{{ label(c.id) }}</small></span>
          <span class="chk">{{ realized(c.id) ? '✓' : '' }}</span>
        </button>
      }
      <button class="btn final" (click)="openSummary()">🎉 Finalizar y ver resumen</button>
      <small class="final-hint">{{ realizedCount() }} de 11 pistas realizadas · tu collage incluye las fotos y tus puntos</small>
      <button class="link" (click)="g.leave()">Salir</button>
    </main>

    @if (open(); as c) {
      <div class="scrim" (click)="open.set(null)"></div>
      <section class="sheet">
        <div class="grab"></div>
        <h2><span class="hnum">{{ c.id }}</span>{{ c.emoji }} {{ c.title }}</h2>
        <p>{{ c.text }}</p>
        @if (c.timer) {
          <div class="timer" [class.run]="timerRunning(c.id)">
            <div class="timer-head">
              <b>⏱️ {{ c.timerLabel ?? 'Cronómetro del viaje' }}</b>
              <small>{{ timerRunning(c.id) ? 'En marcha' : timerStarted(c.id) ? 'Recorrido terminado' : 'Listo para iniciar' }}</small>
            </div>
            <div class="timer-clock">{{ fmtTime(elapsedSec(c.id)) }}</div>
            <small class="timer-tip">{{ c.timerTip ?? 'Pulsa Inicio justo al comenzar el recorrido y Fin al llegar. El tiempo queda guardado en este celular.' }}</small>
            @if (!timerStarted(c.id)) {
              <button class="btn" (click)="startTimer(c.id)">▶ Inicio</button>
            } @else if (timerRunning(c.id)) {
              <button class="btn stop" (click)="stopTimer(c.id)">■ Fin</button>
            } @else {
              <div class="timer-done">El recorrido duró <b>{{ fmtTime(elapsedSec(c.id)) }}</b></div>
              @if (sub(c.id).timerSt === 'pending') {
                <div class="photo wait">⏱️ Tiempo enviado · en revisión del juez (+5 extra)</div>
              } @else if (sub(c.id).timerSt === 'ok') {
                <div class="photo ok">✓ Bonus extra del tiempo aprobado (+5)</div>
              } @else if (sub(c.id).timerSt === 'no') {
                <p class="bad">El juez rechazó el bonus del tiempo.</p>
                <button class="btn ghost" (click)="resendTimer(c.id)">Reenviar tiempo</button>
              }
              <button class="btn ghost" (click)="resetTimer(c.id)">Reiniciar</button>
            }
          </div>
        }
        <input #file type="file" accept="image/*" capture="environment" hidden (change)="photo($event, c)">
        @if (sub(c.id).photoSt === 'ok') {
          <div class="photo ok">@if (thumbs()[c.id]; as t) { <img [src]="t" alt="Foto del equipo"> } ✓ Foto aprobada (+10)</div>
        } @else {
          @if (sub(c.id).photoSt === 'pending') { <div class="photo wait">@if (thumbs()[c.id]; as t) { <img [src]="t" alt="Foto del equipo"> } ⏳ En revisión del juez</div> }
          @if (sub(c.id).photoSt === 'no') { <p class="bad">El juez rechazó la foto. Toma otra.</p> }
          <button class="btn" (click)="file.click()">📸 {{ sub(c.id).photoSt ? 'Enviar otra foto' : 'Tomar foto con el equipo' }}</button>
        }
        <label>Pregunta bonus (+5)</label>
        <p class="q">{{ c.question }}</p>
        @if (sub(c.id).bonusSt === 'ok') {
          <div class="photo ok">✓ Respuesta aprobada (+5)</div>
        } @else {
          @if (sub(c.id).bonusSt === 'pending') { <div class="photo wait">⏳ «{{ sub(c.id).answer }}» en revisión</div> }
          @if (sub(c.id).bonusSt === 'no') { <p class="bad">El juez rechazó «{{ sub(c.id).answer }}». Intenta otra.</p> }
          <div class="ans">
            <input #a placeholder="Tu respuesta" (keyup.enter)="send(c.id, a.value)">
            <button class="btn" (click)="send(c.id, a.value)">Enviar</button>
          </div>
        }
      </section>
    }

    @if (summaryOpen()) {
      <div class="scrim" (click)="closeSummary()"></div>
      <section class="sheet summary">
        <div class="grab"></div>
        <h2>🎉 Resumen del equipo</h2>
        <p><b>{{ g.team() }}</b> · {{ g.score() }}/{{ max }} pts</p>
        <input #teamFile type="file" accept="image/*" capture="user" hidden (change)="teamPhoto($event)">
        @if (teamPhotoSrc(); as tp) { <img class="team-photo" [src]="tp" alt="Foto del equipo"> }
        <button class="btn" (click)="teamFile.click()">{{ teamPhotoSrc() ? '📷 Cambiar foto del equipo' : '📷 Tomar foto del equipo' }}</button>
        <small>La foto de los participantes y las fotos de tus pistas se incluyen en el collage.</small>
        @if (collage(); as img) { <img class="collage" [src]="img" alt="Collage del resumen"> }
        <button class="btn ghost" [disabled]="collageBusy()" (click)="makeCollage()">{{ collageBusy() ? 'Generando…' : collage() ? '🔄 Actualizar collage' : 'Generar collage' }}</button>
        @if (collage()) {
          <div class="ans">
            <button class="btn" (click)="downloadCollage()">Descargar</button>
            <button class="btn ghost" (click)="shareCollage()">Compartir</button>
          </div>
        }
        <button class="link" (click)="closeSummary()">Cerrar</button>
      </section>
    }

    @if (g.celebration(); as z) {
      <div class="celebrate" [class.full]="z.full">
        @for (p of z.pieces; track $index) {
          <i [style.--x.px]="p.x" [style.--y.px]="p.y" [style.--r.deg]="p.r" [style.animation-delay.s]="p.d" [style.background]="p.c"></i>
        }
        <div class="burst"><span>{{ z.full ? icon(z.clue) : '✨' }}</span><b>+{{ z.pts }}</b><small>{{ z.full ? '¡Pista completa!' : '¡Buen avance!' }}</small></div>
      </div>
    }
  }`,
})
export class AppComponent {
  g = inject(GameService);
  clues = CLUES;
  max = MAX_SCORE;
  roomIn = signal(localStorage.getItem('room') ?? '');
  teamIn = signal(localStorage.getItem('team') ?? '');
  judge = signal(localStorage.getItem('role') === 'judge');
  open = signal<Clue | null>(null);
  thumbs = signal<Record<number, string>>({});
  timers = signal<Record<number, { start: number | null; end: number | null }>>({});
  now = signal(Date.now());
  timerStarted(id: number) { return (this.timers()[id]?.start ?? null) !== null; }
  timerRunning(id: number) { const t = this.timers()[id]; return t?.start != null && t.end == null; }
  elapsedSec(id: number) {
    const t = this.timers()[id];
    return t?.start == null ? 0 : Math.max(0, Math.floor(((t.end ?? this.now()) - t.start) / 1000));
  }
  fullCount = computed(() => CLUES.filter(c => this.status(c.id) === 2).length);
  realizedCount = computed(() => CLUES.filter(c => this.realized(c.id)).length);
  realizedIds = computed(() => CLUES.filter(c => this.realized(c.id)).map(c => c.id));

  constructor() {
    const tick = setInterval(() => this.now.set(Date.now()), 500);
    inject(DestroyRef).onDestroy(() => { clearInterval(tick); clearTimeout(this.collageDebounce); });
    // regenera el collage cuando llegan fotos del servidor o se abre el resumen
    effect(() => {
      const photos = this.g.photos();
      if (!this.summaryOpen()) return;
      clearTimeout(this.collageDebounce);
      this.collageDebounce = setTimeout(() => { if (this.summaryOpen()) this.makeCollage(); }, Object.keys(photos).length ? 700 : 0);
    });
  }

  status(id: number) { const d = this.g.done()[id]; return (d?.photo ? 1 : 0) + (d?.bonus ? 1 : 0); }
  realized(id: number) { const s = this.sub(id); return !!(s.photoSt || s.bonusSt || s.timerSt || s.hasPhoto || s.answer); }
  label(id: number) {
    if (this.status(id) === 2) return 'Completa · 15 pts';
    if (!this.realized(id)) return 'Por encontrar';
    const s = this.sub(id);
    if (s.photoSt === 'pending' || s.bonusSt === 'pending' || s.timerSt === 'pending') return 'Enviada · en revisión';
    const pts = (s.photoSt === 'ok' ? 10 : 0) + (s.bonusSt === 'ok' ? 5 : 0) + (s.timerSt === 'ok' ? 5 : 0);
    return pts ? `Realizada · ${pts} pts` : 'Realizada · sin puntos';
  }
  openClue(c: Clue) {
    this.open.set(c);
    if (!c.timer) return;
    this.loadTimer(c.id);
    const t = this.timers()[c.id];
    if (t?.start != null && t.end != null && !this.sub(c.id).timerSt) this.g.sendTimer(c.id, t.end - t.start);
  }

  private timerKey(id: number) { return `timer:${this.g.room()}|${this.g.team()}|${id}`; }
  private loadTimer(id: number) {
    let t: { start: number | null; end: number | null } = { start: null, end: null };
    try {
      const v = JSON.parse(localStorage.getItem(this.timerKey(id)) ?? 'null');
      t = { start: typeof v?.start === 'number' ? v.start : null, end: typeof v?.end === 'number' ? v.end : null };
    } catch { /* datos inválidos: empieza de cero */ }
    this.timers.update(m => ({ ...m, [id]: t }));
    this.now.set(Date.now());
  }
  startTimer(id: number) { this.timers.update(m => ({ ...m, [id]: { start: Date.now(), end: null } })); this.saveTimer(id); }
  stopTimer(id: number) {
    if (!this.timerRunning(id)) return;
    const t = this.timers()[id], end = Date.now();
    this.timers.update(m => ({ ...m, [id]: { start: t.start, end } }));
    this.saveTimer(id);
    if (t.start != null) this.g.sendTimer(id, end - t.start);
  }
  resendTimer(id: number) {
    const t = this.timers()[id];
    if (t?.start != null && t.end != null) this.g.sendTimer(id, t.end - t.start);
  }
  resetTimer(id: number) {
    if (this.timerStarted(id) && !confirm('¿Borrar el tiempo registrado y empezar de nuevo?')) return;
    this.timers.update(m => ({ ...m, [id]: { start: null, end: null } }));
    localStorage.removeItem(this.timerKey(id));
  }
  private saveTimer(id: number) {
    const t = this.timers()[id];
    if (t) localStorage.setItem(this.timerKey(id), JSON.stringify(t));
  }
  fmtTime(sec: number) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
  }
  fmtMs(ms: number) { return this.fmtTime(Math.round(ms / 1000)); }

  // ---------- resumen final ----------
  summaryOpen = signal(false);
  teamPhotoSrc = signal<string | null>(null);
  collage = signal<string | null>(null);
  collageBusy = signal(false);
  private lastBlob: Blob | null = null;
  private collageDebounce?: ReturnType<typeof setTimeout>;

  openSummary() {
    this.summaryOpen.set(true);
    for (const c of CLUES) if (c.timer) this.loadTimer(c.id);
    this.loadTeamPhoto();
    this.g.getMyPhotos();
  }
  closeSummary() { this.summaryOpen.set(false); }
  photoSrc(id: number) { return this.g.photos()[this.g.team() + '|' + id] ?? this.thumbs()[id] ?? null; }

  private teamPhotoKey() { return `teamphoto:${this.g.room()}|${this.g.team()}`; }
  private loadTeamPhoto() {
    try { this.teamPhotoSrc.set(localStorage.getItem(this.teamPhotoKey())); } catch { this.teamPhotoSrc.set(null); }
  }

  async teamPhoto(e: Event) {
    const input = e.target as HTMLInputElement, f = input.files?.[0];
    if (!f) return;
    this.teamPhotoSrc.set(await this.toJpeg(f, 700, 0.72));
    try { localStorage.setItem(this.teamPhotoKey(), this.teamPhotoSrc()!); } catch {}
    input.value = '';
    await this.makeCollage();
  }

  private async toJpeg(file: File, max: number, quality: number) {
    const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', quality);
  }

  private loadImg(src: string) {
    return new Promise<HTMLImageElement | null>(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async makeCollage() {
    if (this.collageBusy()) return;
    this.collageBusy.set(true);
    try {
      await document.fonts?.ready;
      const W = 1080, pad = 56, gap = 18, cols = 3;
      const items = CLUES.map(c => ({ id: c.id, src: this.photoSrc(c.id) })).filter(p => p.src) as { id: number; src: string }[];
      const cell = Math.floor((W - pad * 2 - gap * (cols - 1)) / cols);
      const rows = Math.max(1, Math.ceil(items.length / cols));
      const headerH = 470, footerH = 170;
      const H = headerH + rows * (cell + gap) + footerH;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d')!;
      const ink = '#17331f', green = '#3fa96b', mut = '#5d7a66', paper = '#fbf7e6';
      const sans = 'Figtree, system-ui, sans-serif', serif = 'Fraunces, Georgia, serif';

      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#f3faee'); bg.addColorStop(1, '#e2f2da');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#d4ecc9';
      for (const [x, y, r] of [[66, 410, 26], [1000, 408, 18], [1016, 84, 34], [60, 64, 14]] as [number, number, number][]) {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }

      // tarjeta de encabezado
      ctx.save();
      ctx.shadowColor = 'rgba(63,169,107,.18)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.roundRect(pad, pad, W - pad * 2, 340, 42); ctx.fill();
      ctx.restore();

      // foto del equipo
      const photo = this.teamPhotoSrc() ? await this.loadImg(this.teamPhotoSrc()!) : null;
      const cx = W - pad - 40 - 105, cy = pad + 40 + 105, d = 210;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.clip();
      if (photo) {
        const s = Math.max(d / photo.width, d / photo.height);
        ctx.drawImage(photo, cx - (photo.width * s) / 2, cy - (photo.height * s) / 2, photo.width * s, photo.height * s);
      } else {
        ctx.fillStyle = '#dff3d8'; ctx.fillRect(cx - d / 2, cy - d / 2, d, d);
        ctx.fillStyle = green; ctx.font = `800 96px ${serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(this.initials(this.g.team()), cx, cy + 4);
      }
      ctx.restore();
      ctx.strokeStyle = '#c9e7bd'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, cy, d / 2 + 4, 0, Math.PI * 2); ctx.stroke();

      const left = pad + 40, maxW = W - pad * 2 - 80 - 280;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = green; ctx.font = `700 22px ${sans}`;
      ctx.fillText('BÚSQUEDA DE PISTAS · FINCA LA AZOTEA', left, pad + 68);
      ctx.fillStyle = ink;
      let nameSize = 64;
      do { ctx.font = `800 ${nameSize}px ${serif}`; nameSize -= 3; } while (ctx.measureText(this.g.team()).width > maxW && nameSize > 30);
      ctx.fillText(this.g.team(), left, pad + 160);

      const rank = this.g.ranking().findIndex(t => t.name === this.g.team()) + 1;
      ctx.font = `800 58px ${serif}`; ctx.fillStyle = green;
      const scoreTxt = `${this.g.score()} pts`;
      ctx.fillText(scoreTxt, left, pad + 240);
      const sw = ctx.measureText(scoreTxt).width;
      ctx.font = `700 30px ${sans}`; ctx.fillStyle = mut;
      ctx.fillText(`/ ${this.max}`, left + sw + 12, pad + 240);
      ctx.font = `600 24px ${sans}`; ctx.fillStyle = mut;
      ctx.fillText(`${this.realizedCount()} de 11 pistas · ${rank ? '#' + rank + ' de ' + this.g.ranking().length : ''}`, left, pad + 286);

      // rejilla de fotos
      const gridY = pad + 340 + 40;
      if (!items.length) {
        ctx.textAlign = 'center'; ctx.fillStyle = mut; ctx.font = `600 32px ${sans}`;
        ctx.fillText('Aún no hay fotos para el collage', W / 2, gridY + cell / 2);
      }
      const imgs = await Promise.all(items.map(p => this.loadImg(p.src)));
      imgs.forEach((img, i) => {
        if (!img) return;
        const col = i % cols, row = Math.floor(i / cols);
        const x = pad + col * (cell + gap), y = gridY + row * (cell + gap);
        ctx.save();
        ctx.shadowColor = 'rgba(23,51,31,.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.roundRect(x, y, cell, cell, 26); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.beginPath(); ctx.roundRect(x + 7, y + 7, cell - 14, cell - 14, 20); ctx.clip();
        const s = Math.max((cell - 14) / img.width, (cell - 14) / img.height);
        ctx.drawImage(img, x + 7 + (cell - 14 - img.width * s) / 2, y + 7 + (cell - 14 - img.height * s) / 2, img.width * s, img.height * s);
        ctx.restore();
        const badge = `#${items[i].id}`, bw = 66;
        ctx.fillStyle = 'rgba(23,51,31,.78)';
        ctx.beginPath(); ctx.roundRect(x + 16, y + 16, bw, 40, 20); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `700 22px ${sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(badge, x + 16 + bw / 2, y + 37);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      });

      // pie
      const fy = gridY + rows * (cell + gap) + 22;
      ctx.fillStyle = mut; ctx.font = `600 24px ${sans}`;
      const date = new Date().toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' });
      ctx.fillText(`Jocotenango, Guatemala · ${date}`, pad, fy + 26);
      const timed = CLUES.filter(c => c.timer && this.timerStarted(c.id));
      if (timed.length) {
        ctx.textAlign = 'right'; ctx.fillStyle = green; ctx.font = `700 24px ${sans}`;
        timed.forEach((c, i) => {
          const label = c.timerShort ?? c.title;
          const extra = this.sub(c.id).timerSt === 'ok' ? ' · +5' : '';
          ctx.fillText(`⏱️ ${label}: ${this.fmtTime(this.elapsedSec(c.id))}${extra}`, W - pad, fy + 26 + i * 32);
        });
      }
      ctx.textAlign = 'left'; ctx.fillStyle = paper; ctx.fillRect(0, H - 6, W, 6);

      this.lastBlob = await new Promise<Blob | null>(res => cv.toBlob(res, 'image/jpeg', 0.9));
      this.collage.set(cv.toDataURL('image/jpeg', 0.9));
    } finally {
      this.collageBusy.set(false);
    }
  }

  downloadCollage() {
    const src = this.collage();
    if (!src) return;
    const a = document.createElement('a');
    a.href = src;
    a.download = `azotea-${(this.g.team() || 'equipo').replace(/\s+/g, '-').toLowerCase()}.jpg`;
    a.click();
  }

  async shareCollage() {
    const src = this.collage();
    if (!src) return;
    try {
      const blob = this.lastBlob ?? await (await fetch(src)).blob();
      const file = new File([blob], 'resumen-azotea.jpg', { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Búsqueda de pistas · Finca La Azotea', text: `${this.g.team()} · ${this.g.score()}/${this.max} pts` });
        return;
      }
    } catch { /* el usuario canceló o no se puede compartir */ }
    this.downloadCollage();
  }

  private initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '🌿';
  }
  st(t: Team, id: number) { const d = t.done[id]; return (d?.photo ? 1 : 0) + (d?.bonus ? 1 : 0); }
  review = signal<string | null>(null);
  reviewFilter = signal<'pending' | 'all'>('pending');
  reviewTeam = computed(() => this.g.teams().find(t => t.name === this.review()) ?? null);
  sub(id: number): Sub { return this.g.me()?.sub[id] ?? {}; }
  send(id: number, text: string) { if (text.trim()) this.g.sendAnswer(id, text); }
  private isPendSub(s?: Sub) { return !!s && (s.photoSt === 'pending' || s.bonusSt === 'pending' || s.timerSt === 'pending'); }
  isPend(t: Team, id: number) { return this.isPendSub(t.sub[id]); }
  pending(t: Team) { return this.pendingClueCount(t); }
  pendingClueCount(t: Team) { return CLUES.filter(c => this.isPend(t, c.id)).length; }
  submittedCount(t: Team) { return CLUES.filter(c => t.sub[c.id]).length; }
  reviewList(t: Team) {
    const rows = CLUES.map(c => ({ c, s: t.sub[c.id] })).filter(r => r.s) as { c: Clue; s: Sub }[];
    if (this.reviewFilter() === 'pending') return rows.filter(r => this.isPendSub(r.s));
    return rows.sort((a, b) => Number(this.isPendSub(b.s)) - Number(this.isPendSub(a.s)) || a.c.id - b.c.id);
  }
  approveClue(t: Team, c: Clue, s: Sub) {
    if (s.photoSt === 'pending' && s.hasPhoto) this.g.grade(t.name, c.id, 'photo', true);
    if (s.bonusSt === 'pending' && s.answer) this.g.grade(t.name, c.id, 'bonus', true);
    if (s.timerSt === 'pending' && s.timerMs !== undefined) this.g.grade(t.name, c.id, 'timer', true);
  }
  openReview(t: Team) {
    this.review.set(t.name);
    this.reviewFilter.set(this.pendingClueCount(t) ? 'pending' : 'all');
    for (const c of CLUES) if (t.sub[c.id]?.hasPhoto && !this.g.photos()[t.name + '|' + c.id]) this.g.getPhoto(t.name, c.id);
  }
  icon(id: number) { return CLUES.find(c => c.id === id)?.emoji ?? '🎉'; }

  async photo(e: Event, c: Clue) {
    const input = e.target as HTMLInputElement, f = input.files?.[0];
    if (!f) return;
    const bmp = await createImageBitmap(f), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
    const data = cv.toDataURL('image/jpeg', 0.7);
    this.thumbs.update(t => ({ ...t, [c.id]: data }));
    this.g.sendPhoto(c.id, data);
    input.value = '';
  }
}
