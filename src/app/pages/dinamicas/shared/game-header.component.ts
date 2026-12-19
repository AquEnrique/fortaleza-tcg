import { Component, inject, input } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { HowToPlayDialogComponent, type HowToPlay } from './how-to-play';

/** Back link, game title and the "?" button that opens the how-to-play guide. */
@Component({
  selector: 'app-game-header',
  standalone: true,
  imports: [RouterLink, ButtonDirective, LucideIcons],
  template: `
    <div class="flex w-full max-w-xl items-center gap-2">
      <a appButton variant="ghost" size="icon" routerLink="/dinamicas" aria-label="Volver a Dinámicas">
        <lucide-icon name="ArrowLeft" [size]="20" />
      </a>
      <h1 class="flex flex-1 items-center gap-2 text-lg font-semibold sm:text-xl">
        <lucide-icon [name]="icon()" [size]="22" />
        {{ help().title }}
      </h1>
      <button appButton variant="outline" size="icon" aria-label="Cómo jugar" (click)="openHelp()">
        <lucide-icon name="HelpCircle" [size]="20" />
      </button>
    </div>
  `,
})
export class GameHeaderComponent {
  readonly icon = input.required<string>();
  readonly help = input.required<HowToPlay>();

  private readonly dialog = inject(Dialog);

  openHelp(): void {
    this.dialog.open(HowToPlayDialogComponent, {
      data: this.help(),
      panelClass: ['app-dialog-panel'],
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
    });
  }
}
