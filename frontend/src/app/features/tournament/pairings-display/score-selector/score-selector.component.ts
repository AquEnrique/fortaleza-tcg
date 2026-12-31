import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ButtonDirective } from '../../../../ui/button/button.directive';

@Component({
  selector: 'app-score-selector',
  standalone: true,
  imports: [ButtonDirective],
  template: `
    <div class="flex justify-center gap-1 sm:gap-2" role="group" [attr.aria-label]="'Juegos ganados por ' + label">
      @for (val of [0, 1, 2]; track val) {
        <button
          appButton
          [variant]="score === String(val) ? 'default' : 'outline'"
          size="icon"
          class="h-11 w-10 min-w-0 rounded-full text-base sm:w-11"
          [attr.aria-pressed]="score === String(val)"
          (click)="scoreChange.emit(String(val))"
          [disabled]="disabled || (val === 2 && otherPlayerScore === '2')"
        >
          {{ val }}
        </button>
      }
    </div>
  `,
})
export class ScoreSelectorComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) score!: string;
  @Input({ required: true }) otherPlayerScore!: string;
  @Input() disabled = false;
  @Output() scoreChange = new EventEmitter<string>();

  protected readonly String = String;
}
