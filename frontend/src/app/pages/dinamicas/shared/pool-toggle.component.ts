import { Component, input, output } from '@angular/core';
import type { PoolMode } from './dinamicas-cards.service';

/** Libre (any card) / Recortado (only the Dinámicas list) switch. */
@Component({
  selector: 'app-pool-toggle',
  standalone: true,
  template: `
    <div class="grid w-full max-w-sm grid-cols-2 rounded-lg border bg-muted/40 p-1 text-sm" role="radiogroup">
      @for (option of options; track option.mode) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="value() === option.mode"
          class="rounded-md px-2 py-1.5 transition-colors"
          [class.bg-primary]="value() === option.mode"
          [class.text-primary-foreground]="value() === option.mode"
          [class.text-muted-foreground]="value() !== option.mode"
          (click)="changed.emit(option.mode)"
        >
          <span class="block font-semibold">{{ option.label }}</span>
          <span class="block text-xs opacity-80">{{ option.mode === 'random' ? randomLabel() : 'Solo la lista' }}</span>
        </button>
      }
    </div>
  `,
})
export class PoolToggleComponent {
  readonly value = input.required<PoolMode>();
  /** What Libre draws from, e.g. "Todos los monstruos". */
  readonly randomLabel = input.required<string>();
  readonly changed = output<PoolMode>();

  protected readonly options: { mode: PoolMode; label: string }[] = [
    { mode: 'random', label: 'Libre' },
    { mode: 'list', label: 'Recortado' },
  ];
}
