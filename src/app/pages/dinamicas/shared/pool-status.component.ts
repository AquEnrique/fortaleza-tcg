import { Component, input, output } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';

/** Spinner while the card pool loads, retry button if it failed. */
@Component({
  selector: 'app-pool-status',
  standalone: true,
  imports: [ButtonDirective, LucideIcons],
  host: { class: 'flex flex-1 flex-col items-center justify-center gap-3 text-center' },
  template: `
    @if (status() === 'loading') {
      <lucide-icon name="Loader2" [size]="32" class="animate-spin text-muted-foreground" />
    } @else {
      <p class="text-destructive">No se pudieron cargar las cartas.</p>
      <button appButton variant="outline" (click)="retry.emit()">
        <lucide-icon name="RefreshCw" [size]="16" />
        Reintentar
      </button>
    }
  `,
})
export class PoolStatusComponent {
  readonly status = input.required<'loading' | 'error'>();
  readonly retry = output<void>();
}
