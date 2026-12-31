import { Component, computed, input } from '@angular/core';
import type { Schemas } from '../../core/api/client';
import { LucideIcons } from '../../core/icons';

/** Top 3 of a month. The steps rise from third to first; tied players share a step. */
@Component({
  selector: 'app-results-podium',
  standalone: true,
  imports: [LucideIcons],
  host: { class: 'block' },
  template: `
    <ol class="mx-auto flex max-w-xl items-end justify-center gap-2 pt-4 sm:gap-3" aria-label="Podio">
      <!-- Tracked by month too, so changing it plays the entrance again. -->
      @for (step of steps(); track month().month + step.position) {
        <li class="step flex min-w-0 max-w-44 flex-1 flex-col items-center text-center" [class]="'place-' + step.position">
          <div class="winner mb-2 w-full">
            @if (step.position === 1) {
              <lucide-icon name="Crown" [size]="36" class="crown inline-block" />
            }
            @for (name of step.names; track name) {
              <p class="name break-words text-sm font-bold leading-tight sm:text-lg">{{ name }}</p>
            }
          </div>
          <div class="block-face flex w-full flex-col items-center justify-center rounded-t-lg text-black">
            <span class="text-3xl font-black leading-none sm:text-4xl"><span class="sr-only">Puesto </span>{{ step.position }}</span>
            <span class="font-score text-sm font-bold">{{ step.total }} pts</span>
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    .place-1 { --light: #ffe98a; --metal: #e6b422; --height: 9rem; --delay: 0.7s; }
    .place-2 { --light: #f5f6f8; --metal: #c0c0c0; --height: 6.5rem; --delay: 0.35s; }
    .place-3 { --light: #f0b27a; --metal: #cd7f32; --height: 4.75rem; --delay: 0s; }

    .block-face {
      height: var(--height);
      background: linear-gradient(110deg, var(--metal) 35%, var(--light) 50%, var(--metal) 65%) 100% 0 / 300% 100%;
      transform-origin: bottom;
      animation:
        rise 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.2) var(--delay) backwards,
        shine 4s ease-in-out calc(var(--delay) + 1s) infinite;
    }
    .winner { animation: drop 0.5s cubic-bezier(0.3, 1.6, 0.6, 1) calc(var(--delay) + 0.4s) backwards; }
    .name { color: var(--light); }
    .crown { color: var(--metal); animation: float 2.4s ease-in-out infinite; }
    .place-1 .name { animation: glow 2.4s ease-in-out infinite; }

    @keyframes rise { from { transform: scaleY(0); } }
    @keyframes drop { from { opacity: 0; transform: translateY(-1.5rem) scale(0.7); } }
    @keyframes shine { 60%, 100% { background-position: 0 0; } }
    @keyframes float { 50% { transform: translateY(-0.35rem) rotate(-6deg); } }
    @keyframes glow { 50% { text-shadow: 0 0 0.9rem var(--metal); } }

    @media (prefers-reduced-motion: reduce) {
      .block-face, .winner, .crown, .place-1 .name { animation: none; }
    }
  `,
})
export class ResultsPodiumComponent {
  readonly month = input.required<Schemas['MonthRanking']>();

  /** Left to right: second, first, third. */
  protected readonly steps = computed(() =>
    [2, 1, 3].flatMap((position) => {
      const rows = this.month().rows.filter((row) => row.position === position && row.total > 0);
      return rows.length ? [{ position, total: rows[0].total, names: rows.map((row) => row.name) }] : [];
    })
  );
}
