import { Component, computed, input, model, signal } from '@angular/core';
import { nameKey } from '../../core/lib/results';
import { InputDirective } from '../../ui/input/input.directive';

/** Searchable dropdown of players that also takes a name that isn't on the list. */
@Component({
  selector: 'app-player-combobox',
  standalone: true,
  imports: [InputDirective],
  host: { class: 'relative block' },
  template: `
    <input
      #box
      appInput
      [id]="inputId()"
      role="combobox"
      aria-autocomplete="list"
      [attr.aria-controls]="inputId() + '-options'"
      aria-label="Duelista"
      [attr.aria-expanded]="open()"
      [attr.aria-activedescendant]="open() && options().length ? inputId() + '-option-' + active() : null"
      autocomplete="off"
      maxlength="100"
      placeholder="Busca o escribe un nombre"
      [value]="name()"
      (input)="search(box.value)"
      (click)="show()"
      (blur)="open.set(false)"
      (keydown)="onKey($event)"
    />
    <!-- mousedown would take the focus from the input and close the list before the click. -->
    <ul
      [id]="inputId() + '-options'"
      role="listbox"
      aria-label="Jugadores"
      class="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg"
      [class.hidden]="!open() || !options().length"
      (mousedown)="$event.preventDefault()"
    >
      @for (option of options(); track option.name; let i = $index) {
        <li
          role="option"
          [id]="inputId() + '-option-' + i"
          [attr.aria-selected]="i === active()"
          class="cursor-pointer rounded-sm px-3 py-2 text-sm hover:bg-accent/30"
          [class]="i === active() ? 'bg-accent/30' : ''"
          (click)="choose(option.name)"
        >
          @if (option.isNew) {
            Añadir “<strong>{{ option.name }}</strong>”
          } @else {
            {{ option.name }}
          }
        </li>
      }
    </ul>
  `,
})
export class PlayerComboboxComponent {
  readonly players = input.required<readonly string[]>();
  readonly inputId = input.required<string>();
  readonly name = model('');

  protected readonly open = signal(false);
  protected readonly active = signal(0);
  /** What has been typed since the list opened; opening it on a chosen name still shows everyone. */
  private readonly query = signal('');

  protected readonly options = computed(() => {
    const key = nameKey(this.query());
    const found = this.players().filter((player) => nameKey(player).includes(key)).map((name) => ({ name, isNew: false }));
    const isNew = key && !this.players().some((player) => nameKey(player) === key);
    return isNew ? [...found, { name: this.query().replace(/\s+/g, ' ').trim().toUpperCase(), isNew }] : found;
  });

  protected show(): void {
    if (this.open()) return;
    this.query.set('');
    this.active.set(0);
    this.open.set(true);
  }

  protected search(value: string): void {
    this.name.set(value);
    this.query.set(value);
    this.active.set(0);
    this.open.set(true);
  }

  protected choose(name: string): void {
    this.name.set(name);
    this.open.set(false);
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) return this.show();
      const count = this.options().length;
      if (!count) return;
      this.active.update((i) => (i + (event.key === 'ArrowDown' ? 1 : count - 1)) % count);
      document.getElementById(`${this.inputId()}-option-${this.active()}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && this.open() && this.options().length) {
      event.preventDefault();
      this.choose(this.options()[this.active()].name);
    } else if (event.key === 'Escape') {
      this.open.set(false);
    }
  }
}
