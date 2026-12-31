import { Component, inject, signal } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { InputDirective } from '../../../ui/input/input.directive';
import { LucideIcons } from '../../../core/icons';
import { CardDirective, CardContentDirective, CardDescriptionDirective, CardHeaderDirective, CardTitleDirective } from '../../../ui/card/card.directive';
import { TabsComponent, TabsContentComponent, TabsListComponent, TabsTriggerComponent } from '../../../ui/tabs/tabs.component';
import { TournamentService } from '../../../core/services/tournament.service';
import { ManualPairingComponent } from '../manual-pairing/manual-pairing.component';

@Component({
  selector: 'app-player-registration',
  standalone: true,
  imports: [
    ButtonDirective,
    InputDirective,
    LucideIcons,
    CardDirective,
    CardHeaderDirective,
    CardTitleDirective,
    CardDescriptionDirective,
    CardContentDirective,
    TabsComponent,
    TabsListComponent,
    TabsTriggerComponent,
    TabsContentComponent,
    ManualPairingComponent,
  ],
  templateUrl: './player-registration.component.html',
})
export class PlayerRegistrationComponent {
  protected readonly tournament = inject(TournamentService);
  protected readonly newPlayerName = signal('');

  async addPlayer(): Promise<void> {
    const name = this.newPlayerName().trim();
    if (!name) return;
    // Cleared right away so the next name can be typed; restored if this one wasn't saved.
    this.newPlayerName.set('');
    if (!(await this.tournament.addPlayer(name)) && !this.newPlayerName()) this.newPlayerName.set(name);
  }

  onEnter(event: Event): void {
    event.preventDefault();
    this.addPlayer();
  }
}
