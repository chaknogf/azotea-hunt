import { Component, computed, inject, signal } from '@angular/core';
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
      <section class="sheet">
        <div class="grab"></div>
        <h2>{{ rt.name }}</h2>
        @for (c of clues; track c.id) {
          @if (rt.sub[c.id]; as s) {
            <div class="rev">
              <b>{{ c.emoji }} {{ c.id }}. {{ c.title }}</b>
              @if (s.hasPhoto) {
                @if (g.photos()[rt.name + '|' + c.id]; as src) { <img class="shot" [src]="src" alt="Foto enviada"> } @else { <small>Cargando foto...</small> }
                <div class="grade"><span>Foto (+10)</span>
                  <button class="gb ok" [class.sel]="s.photoSt === 'ok'" (click)="g.grade(rt.name, c.id, 'photo', true)">✓</button>
                  <button class="gb no" [class.sel]="s.photoSt === 'no'" (click)="g.grade(rt.name, c.id, 'photo', false)">✗</button></div>
              }
              @if (s.answer) {
                <small>{{ c.question }}</small>
                <p class="q">«{{ s.answer }}» <small>{{ s.hint ? '· coincide con la clave' : '· no coincide con la clave' }}</small></p>
                <div class="grade"><span>Bonus (+5)</span>
                  <button class="gb ok" [class.sel]="s.bonusSt === 'ok'" (click)="g.grade(rt.name, c.id, 'bonus', true)">✓</button>
                  <button class="gb no" [class.sel]="s.bonusSt === 'no'" (click)="g.grade(rt.name, c.id, 'bonus', false)">✗</button></div>
              }
            </div>
          }
        } @empty { <p>Este equipo aún no envía respuestas.</p> }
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
        <app-treasure-map [done]="g.done()"/>
        <div class="bar"><i [style.width.%]="(g.score() / max) * 100"></i></div>
        <small>{{ fullCount() }} de 11 pistas completas</small>
      </section>
      @for (c of clues; track c.id) {
        <button class="clue" [class.full]="status(c.id) === 2" (click)="open.set(c)">
          <span class="emo">{{ c.emoji }}</span>
          <span class="t"><b>{{ c.title }}</b><small>{{ label(c.id) }}</small></span>
          <span class="chk">{{ status(c.id) === 2 ? '✓' : '' }}</span>
        </button>
      }
      <button class="link" (click)="g.leave()">Salir</button>
    </main>

    @if (open(); as c) {
      <div class="scrim" (click)="open.set(null)"></div>
      <section class="sheet">
        <div class="grab"></div>
        <h2>{{ c.emoji }} {{ c.title }}</h2>
        <p>{{ c.text }}</p>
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
  fullCount = computed(() => CLUES.filter(c => this.status(c.id) === 2).length);

  status(id: number) { const d = this.g.done()[id]; return (d?.photo ? 1 : 0) + (d?.bonus ? 1 : 0); }
  label(id: number) { const s = this.status(id); return s === 2 ? 'Completa · 15 pts' : s === 1 ? 'Falta una parte' : 'Por encontrar'; }
  st(t: Team, id: number) { const d = t.done[id]; return (d?.photo ? 1 : 0) + (d?.bonus ? 1 : 0); }
  review = signal<string | null>(null);
  reviewTeam = computed(() => this.g.teams().find(t => t.name === this.review()) ?? null);
  sub(id: number): Sub { return this.g.me()?.sub[id] ?? {}; }
  send(id: number, text: string) { if (text.trim()) this.g.sendAnswer(id, text); }
  isPend(t: Team, id: number) { const x = t.sub[id]; return x?.photoSt === 'pending' || x?.bonusSt === 'pending'; }
  pending(t: Team) { return CLUES.filter(c => this.isPend(t, c.id)).length; }
  openReview(t: Team) {
    this.review.set(t.name);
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
