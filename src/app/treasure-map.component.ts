import { Component, input } from '@angular/core';
import { CHEST, CLUES } from './clues';
import { Done } from './game.service';

@Component({
  selector: 'app-treasure-map',
  standalone: true,
  template: `
  <svg viewBox="0 0 320 230" class="tmap" role="img" aria-label="Mini mapa del tesoro">
    <rect width="320" height="230" rx="26" class="paper"/>
    <path d="M250 40 l22 -26 l22 26z" class="deco-v"/><path d="M262 22 q10 -10 20 0" class="deco-s"/>
    <circle cx="28" cy="40" r="12" class="deco-t"/><circle cx="52" cy="58" r="9" class="deco-t"/><circle cx="296" cy="196" r="12" class="deco-t"/>
    @for (s of segs; track s.a) {
      <line [attr.x1]="s.x1" [attr.y1]="s.y1" [attr.x2]="s.x2" [attr.y2]="s.y2" class="seg" [class.on]="full(s.a) && (s.a === 11 || full(s.a + 1))"/>
    }
    <g class="chest" [class.open]="all()" [attr.transform]="'translate(' + chest.x + ' ' + chest.y + ')'">
      <rect x="-15" y="-4" width="30" height="18" rx="4" class="c-body"/>
      <rect x="-15" y="-14" width="30" height="12" rx="6" class="c-lid"/>
      <rect x="-3" y="-3" width="6" height="8" rx="2" class="c-lock"/>
      <text y="-22" class="spark">✨</text>
    </g>
    @for (c of clues; track c.id) {
      <g class="node" [class.on]="full(c.id)" [class.half]="!full(c.id) && part(c.id)" [attr.transform]="'translate(' + c.x + ' ' + c.y + ')'">
        <circle r="13"/><text y="4.5">{{ full(c.id) ? '✓' : c.id }}</text>
      </g>
    }
  </svg>`,
})
export class TreasureMapComponent {
  done = input<Record<number, Done>>({});
  realized = input<number[]>([]);
  clues = CLUES;
  chest = CHEST;
  segs = CLUES.map((c, i) => {
    const n = CLUES[i + 1] ?? CHEST;
    return { a: c.id, x1: c.x, y1: c.y, x2: n.x, y2: n.y };
  });
  full(id: number) { const d = this.done()[id]; return !!(d?.photo && d?.bonus); }
  part(id: number) { const d = this.done()[id]; return !!(d?.photo || d?.bonus) || this.realized().includes(id); }
  all() { return CLUES.every(c => this.full(c.id)); }
}
