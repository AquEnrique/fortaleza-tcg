import { Component, inject } from '@angular/core';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import {
  DialogCloseButtonComponent,
  DialogHeaderDirective,
  DialogTitleDirective,
} from '../../../ui/dialog/dialog-parts';

export interface HowToPlay {
  title: string;
  /** What's needed / how many play. */
  players: string;
  steps: string[];
  tips?: string[];
}

@Component({
  selector: 'app-how-to-play-dialog',
  standalone: true,
  imports: [DialogCloseButtonComponent, DialogHeaderDirective, DialogTitleDirective],
  // relative: anchors the close button; the CDK pane itself is static.
  host: { class: 'relative grid gap-4' },
  template: `
    <app-dialog-close />
    <div appDialogHeader class="pr-8">
      <h2 appDialogTitle>Cómo jugar: {{ help.title }}</h2>
      <p class="text-sm text-muted-foreground">{{ help.players }}</p>
    </div>
    <ol class="list-decimal space-y-2 pl-5 text-sm">
      @for (step of help.steps; track $index) {
        <li>{{ step }}</li>
      }
    </ol>
    @if (help.tips?.length) {
      <div class="rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm">
        <p class="mb-1 font-semibold text-primary">Consejos</p>
        <ul class="list-disc space-y-1 pl-5">
          @for (tip of help.tips; track $index) {
            <li>{{ tip }}</li>
          }
        </ul>
      </div>
    }
  `,
})
export class HowToPlayDialogComponent {
  protected readonly help = inject<HowToPlay>(DIALOG_DATA);
}
