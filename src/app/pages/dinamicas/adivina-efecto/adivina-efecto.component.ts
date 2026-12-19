import { Component, computed, signal } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { cardImageUrl, type DrawnCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import type { HowToPlay } from '../shared/how-to-play';

const HELP: HowToPlay = {
  title: 'Adivina el efecto',
  players: 'Todos contra todos o por equipos. Uno hace de lector.',
  steps: [
    'El lector mira la pantalla y lee el texto de la carta en voz alta, frase por frase.',
    'El nombre de la carta viene tapado con "▇▇▇", así que el texto no la delata.',
    'Quien la adivine primero gana un punto. Si alguien falla, no puede volver a intentar en esa carta.',
    'El lector presiona "Revelar" para mostrar la carta y luego "Siguiente".',
  ],
  tips: [
    'Para hacerlo más difícil, da un punto extra a quien la adivine con solo la primera frase.',
    'Puede salir cualquier carta del juego, no solo las conocidas.',
    'El texto está en inglés, como en la carta impresa.',
  ],
};

const REDACTED = '▇▇▇';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Read the card text (with its own name blanked out) and guess the card. */
@Component({
  selector: 'app-adivina-efecto',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent],
  templateUrl: './adivina-efecto.component.html',
})
export class AdivinaEfectoComponent extends CardGame {
  protected readonly pool = 'random';
  protected readonly help = HELP;
  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly revealed = signal(false);
  protected readonly imageUrl = cardImageUrl;

  protected readonly text = computed(() => {
    const card = this.current();
    if (!card) return '';
    return card.desc.replace(new RegExp(escapeRegExp(card.name), 'gi'), REDACTED);
  });

  protected onReady(): Promise<void> {
    return this.next();
  }

  protected next(): Promise<void> {
    return this.run(async () => {
      const card = await this.draw();
      this.revealed.set(false);
      this.current.set(card);
    });
  }
}
