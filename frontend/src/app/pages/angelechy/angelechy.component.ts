import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../ui/button/button.directive';
import { LucideIcons } from '../../core/icons';
import { AngelechyCountersService } from '../../core/services/angelechy-counters.service';
import { ConfirmDialogService } from '../../ui/dialog/confirm-dialog.service';
import { PieceCounterComponent } from './piece-counter/piece-counter.component';

@Component({
  selector: 'app-angelechy',
  standalone: true,
  imports: [RouterLink, ButtonDirective, LucideIcons, PieceCounterComponent],
  templateUrl: './angelechy.component.html',
})
export class AngelechyComponent {
  protected readonly counters = inject(AngelechyCountersService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  async confirmReset(): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: '¿Reiniciar los contadores?',
      description: 'El Rey y el Caballo volverán a 0. Esta acción no se puede deshacer.',
      confirmLabel: 'Reiniciar',
      variant: 'destructive',
    });
    if (confirmed) this.counters.resetAll();
  }
}
