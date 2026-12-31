import { Component, computed, signal } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { cardImageUrl, type DrawnCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import { PoolToggleComponent } from '../shared/pool-toggle.component';
import type { HowToPlay } from '../shared/how-to-play';

/** Points with no clues used; each clue takes one off. */
const MAX_POINTS = 4;

const HELP: HowToPlay = {
  title: 'Adivina el efecto',
  players: 'Todos contra todos o por equipos. Uno hace de lector.',
  steps: [
    'Elige el modo: Libre (cualquier carta del juego) o Recortado (solo las de la lista).',
    'El lector lee en voz alta el texto de la carta. Su nombre viene tapado con "▇▇▇".',
    `Quien la adivine sin pistas gana ${MAX_POINTS} puntos. Si alguien falla, no puede volver a intentar en esa carta.`,
    'Si nadie la sabe, el lector presiona "Pista" (hasta 3): ATK/DEF, tipo y atributo, o la expansión en la que salió, en orden al azar. Cada pista vale un punto menos.',
    'El lector presiona "Revelar" para mostrar la carta y luego "Siguiente".',
  ],
  tips: [
    'En Mágicas y Trampas las pistas son su tipo, su arquetipo y la expansión.',
    'No salen monstruos normales (sin efecto): su texto no da pistas.',
    'El texto está en inglés, como en la carta impresa.',
  ],
};

/** Read the card text (with its own name blanked out) and guess the card. */
@Component({
  selector: 'app-adivina-efecto',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent, PoolToggleComponent],
  templateUrl: './adivina-efecto.component.html',
})
export class AdivinaEfectoComponent extends CardGame {
  protected readonly help = HELP;
  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly cluesShown = signal(0);
  protected readonly revealed = signal(false);
  protected readonly imageUrl = cardImageUrl;

  protected readonly clues = computed(() => this.current()?.clues ?? []);
  protected readonly points = computed(() => MAX_POINTS - this.cluesShown());
  protected readonly visibleClues = computed(() => this.clues().slice(0, this.cluesShown()));
  protected readonly text = computed(() => this.current()?.text ?? '');

  constructor() {
    super();
    this.pool.set('random');
  }

  protected onReady(): Promise<void> {
    return this.next();
  }

  protected next(): Promise<void> {
    return this.run(async () => {
      const card = await this.draw();
      this.cluesShown.set(0);
      this.revealed.set(false);
      this.current.set(card);
    });
  }
}
