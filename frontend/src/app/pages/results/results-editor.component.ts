import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Schemas } from '../../core/api/client';
import { LucideIcons } from '../../core/icons';
import { dayLabel, monthLabel, nameKey, today } from '../../core/lib/results';
import { AuthService } from '../../core/services/auth.service';
import { ResultsService } from '../../core/services/results.service';
import { ToastService } from '../../core/services/toast.service';
import { ButtonDirective } from '../../ui/button/button.directive';
import { InputDirective } from '../../ui/input/input.directive';
import { LabelDirective } from '../../ui/label/label.directive';
import { LoginFormComponent } from './login-form.component';
import { PlayerComboboxComponent } from './player-combobox.component';
import { ResultsTableComponent, type PickedCell } from './results-table.component';

interface Entry {
  id: number;
  name: string;
  points: number | null;
}

let lastId = 0;
const newEntry = (name = '', points: number | null = null): Entry => ({ id: ++lastId, name, points });
const isBlank = (entry: Entry) => !entry.name.trim() && entry.points === null;

/** Where logged-in users enter the points of a date, for as many players as they want at once. */
@Component({
  selector: 'app-results-editor',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    LucideIcons,
    ButtonDirective,
    InputDirective,
    LabelDirective,
    LoginFormComponent,
    PlayerComboboxComponent,
    ResultsTableComponent,
  ],
  templateUrl: './results-editor.component.html',
})
export class ResultsEditorComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly results = inject(ResultsService);
  private readonly toast = inject(ToastService);

  protected readonly dayLabel = dayLabel;
  protected readonly monthLabel = monthLabel;

  protected readonly date = signal(today());
  protected readonly busy = signal(false);
  /** Always ends in a blank one, ready for the next player. */
  protected readonly entries = signal<Entry[]>([newEntry()]);
  private readonly filled = computed(() => this.entries().filter((entry) => !isBlank(entry)));

  /** Month of the chosen date; undefined until it has results. */
  protected readonly month = computed(() => this.results.view()?.months.find((m) => m.month === this.date().slice(0, 7)));

  /** The entries plus what is already known about each player. */
  protected readonly rows = computed(() => {
    const month = this.month();
    const day = month?.dates.indexOf(this.date()) ?? -1;
    const known = new Set(this.results.view()?.players.map(nameKey));
    const keys = this.entries().map((entry) => nameKey(entry.name));
    return this.entries().map((entry, i) => {
      const saved = month?.rows.find((row) => nameKey(row.name) === keys[i]);
      const current = saved?.points[day] ?? null;
      return {
        ...entry,
        current,
        isNew: !!keys[i] && !known.has(keys[i]),
        isRepeated: !!keys[i] && keys.indexOf(keys[i]) !== i,
        // Someone listed without any points can be taken off the month from any date.
        canRemove: current !== null || !!saved?.points.every((points) => points === null),
      };
    });
  });

  protected readonly count = computed(() => this.filled().length);
  protected readonly canSave = computed(
    () =>
      !this.busy() &&
      !!this.date() &&
      this.count() > 0 &&
      this.filled().every((entry) => entry.name.trim() && entry.points !== null) &&
      !this.rows().some((row) => row.isRepeated)
  );

  ngOnInit(): void {
    this.results.load();
  }

  protected change(id: number, change: Partial<Entry>): void {
    this.setEntries(this.entries().map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));
  }

  protected discard(id: number): void {
    this.setEntries(this.entries().filter((entry) => entry.id !== id));
  }

  /** Enter on the points moves on to the next player instead of saving. */
  protected focusNext(event: Event, index: number): void {
    event.preventDefault();
    const next = this.entries()[index + 1];
    if (next) this.focus(`player-${next.id}`);
  }

  protected pick({ name, date }: PickedCell): void {
    if (date && date !== this.date()) {
      // The date applies to every entry: changing it would move the ones not saved yet.
      if (this.count() > 0) {
        this.toast.toast({
          variant: 'destructive',
          title: 'Hay puntos sin guardar',
          description: `Guarda o quita los del ${dayLabel(this.date())} antes de pasar a otra fecha.`,
        });
        return;
      }
      this.date.set(date);
    }
    let entry = this.entries().find((e) => nameKey(e.name) === nameKey(name));
    if (!entry) {
      const month = this.month();
      const row = month?.rows.find((r) => r.name === name);
      entry = newEntry(name, row?.points[month!.dates.indexOf(this.date())] ?? null);
      this.setEntries([...this.filled(), entry]);
    }
    this.focus(`points-${entry.id}`);
  }

  protected async save(): Promise<void> {
    if (!this.canSave()) return;
    const entries = this.filled().map(({ name, points }) => ({ name, points }));
    if (await this.submit(entries, 'Puntos guardados')) {
      this.setEntries([]);
      this.focus(`player-${this.entries()[0].id}`);
    }
  }

  /** Removes what is saved, right away. */
  protected async remove(entry: Entry): Promise<void> {
    if (await this.submit([{ name: entry.name, points: null }], 'Puntos quitados')) this.discard(entry.id);
  }

  private async submit(entries: Schemas['PointsInput'][], title: string): Promise<boolean> {
    this.busy.set(true);
    try {
      await this.results.setPoints(this.date(), entries);
      const who = entries.length === 1 ? entries[0].name : `${entries.length} jugadores`;
      this.toast.toast({ variant: 'success', title, description: `${who} · ${dayLabel(this.date())}` });
      return true;
    } catch (error) {
      this.toast.toast({ variant: 'destructive', title: 'No se guardó', description: (error as Error).message });
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private setEntries(entries: Entry[]): void {
    const last = entries.at(-1);
    this.entries.set(last && isBlank(last) ? entries : [...entries, newEntry()]);
  }

  /** After rendering, since the field may belong to an entry just added. */
  private focus(id: string): void {
    setTimeout(() => document.getElementById(id)?.focus());
  }
}
