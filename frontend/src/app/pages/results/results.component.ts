import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideIcons } from '../../core/icons';
import { monthLabel } from '../../core/lib/results';
import { AuthService } from '../../core/services/auth.service';
import { ResultsService } from '../../core/services/results.service';
import { ButtonDirective } from '../../ui/button/button.directive';
import { SelectDirective } from '../../ui/select/select.directive';
import { ResultsPodiumComponent } from './results-podium.component';
import { ResultsTableComponent } from './results-table.component';

/** Public ranking of each month. */
@Component({
  selector: 'app-results',
  standalone: true,
  imports: [RouterLink, LucideIcons, ButtonDirective, SelectDirective, ResultsPodiumComponent, ResultsTableComponent],
  template: `
    <main class="mx-auto w-full max-w-4xl space-y-4 p-3 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
          <lucide-icon name="Trophy" [size]="24" class="text-primary" />
          Resultados Mensuales
        </h1>
        <a appButton variant="outline" routerLink="/resultados/editar">
          <lucide-icon name="Pencil" [size]="16" />
          {{ auth.session() ? 'Editar' : 'Iniciar sesión' }}
        </a>
      </div>

      @if (month(); as month) {
        <select appSelect class="sm:max-w-xs" aria-label="Mes" (change)="selected.set($any($event.target).value)">
          @for (option of results.view()!.months; track option.month) {
            <option [value]="option.month" [selected]="option.month === month.month">{{ monthLabel(option.month) }}</option>
          }
        </select>
        <app-results-podium [month]="month" />
        <app-results-table [month]="month" />
      } @else if (results.view()) {
        <p class="py-8 text-center text-muted-foreground">Aún no hay resultados.</p>
      } @else if (results.error()) {
        <div class="space-y-3 py-8 text-center">
          <p role="alert" class="text-danger">{{ results.error() }}</p>
          <button appButton (click)="results.load()">Reintentar</button>
        </div>
      } @else {
        <p class="flex flex-col items-center gap-3 py-8 text-center text-muted-foreground">
          <lucide-icon name="Loader2" [size]="32" class="animate-spin" />
          Cargando resultados... Si el servidor estaba en reposo, puede tardar un minuto.
        </p>
      }
    </main>
  `,
})
export class ResultsComponent implements OnInit {
  protected readonly results = inject(ResultsService);
  protected readonly auth = inject(AuthService);
  protected readonly monthLabel = monthLabel;

  protected readonly selected = signal<string | null>(null);
  /** The latest one unless another is chosen. */
  protected readonly month = computed(() => {
    const months = this.results.view()?.months ?? [];
    return months.find((m) => m.month === this.selected()) ?? months[0];
  });

  ngOnInit(): void {
    this.results.load();
  }
}
