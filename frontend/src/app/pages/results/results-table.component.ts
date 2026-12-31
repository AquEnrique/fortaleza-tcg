import { Component, input, output } from '@angular/core';
import type { Schemas } from '../../core/api/client';
import { MEDALS, dayLabel } from '../../core/lib/results';

export interface PickedCell {
  name: string;
  /** null when the player's name was picked rather than one of the days. */
  date: string | null;
}

/** Ranking of one month: a row per player and a column per date. */
@Component({
  selector: 'app-results-table',
  standalone: true,
  host: { class: 'block' },
  template: `
    <div class="overflow-x-auto rounded-md border">
      <table class="w-full border-collapse text-center text-sm">
        <thead>
          <tr class="bg-success text-success-foreground">
            <th scope="col" class="sticky left-0 z-10 border bg-success p-2">DUELISTA</th>
            @for (date of month().dates; track date) {
              <th scope="col" class="whitespace-nowrap border p-2">{{ dayLabel(date) }}</th>
            }
            <th scope="col" class="border p-2">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          @for (row of month().rows; track row.name) {
            <tr>
              <th
                scope="row"
                class="sticky left-0 z-10 max-w-40 break-words border p-2 font-semibold sm:max-w-none"
                [class]="medalClass(row)"
              >
                @if (editable()) {
                  <button type="button" class="w-full underline-offset-4 hover:underline" (click)="pick.emit({ name: row.name, date: null })">
                    {{ row.name }}
                  </button>
                } @else {
                  {{ row.name }}
                }
              </th>
              @for (points of row.points; track $index) {
                <td class="border p-0 font-score">
                  @if (editable()) {
                    <button
                      type="button"
                      class="h-full min-h-9 w-full p-2 hover:bg-accent/30"
                      [attr.aria-label]="'Editar ' + row.name + ', ' + dayLabel(month().dates[$index]) + ': ' + (points ?? 'sin puntos')"
                      (click)="pick.emit({ name: row.name, date: month().dates[$index] })"
                    >
                      {{ points }}
                    </button>
                  } @else {
                    <span class="block p-2">{{ points }}</span>
                  }
                </td>
              }
              <td class="border bg-accent/25 p-2 font-score font-bold">{{ row.total }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class ResultsTableComponent {
  readonly month = input.required<Schemas['MonthRanking']>();
  readonly editable = input(false);
  readonly pick = output<PickedCell>();

  protected readonly dayLabel = dayLabel;

  protected medalClass(row: Schemas['RankingRow']): string {
    return (row.total > 0 && MEDALS[row.position - 1]) || 'bg-card';
  }
}
