import { Component, computed, signal } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { cardArtUrl, cardImageUrl, type DrawnCard, type PoolCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import { PoolToggleComponent } from '../shared/pool-toggle.component';
import type { HowToPlay } from '../shared/how-to-play';

/** Blur per clue level; the first is the hardest. Points = levels left. */
const BLUR_PX = [32, 20, 12, 6, 2];

const HELP: HowToPlay = {
  title: '¿Quién es ese monstruo?',
  players: 'Todos contra todos o por equipos. Alguien lleva la cuenta de los puntos.',
  steps: [
    'Elige el modo: Libre (cualquier monstruo del juego) o Recortado (solo los de la lista).',
    'Todos miran la pantalla. Aparece el arte de un monstruo, muy borroso.',
    'Quien crea saberlo, lo dice en voz alta. Si acierta, presiona "Revelar" y gana los puntos que marca la pantalla.',
    'Si nadie lo sabe, presiona "Pista" para aclarar la imagen: cada pista vale un punto menos.',
    'Presiona "Siguiente" para pasar a otro monstruo. Gana quien tenga más puntos al final.',
  ],
  tips: [
    'Fíjate en los colores y la forma: con eso suele bastar para monstruos muy conocidos.',
    'Si alguien se equivoca, pierde su turno hasta la siguiente pista.',
  ],
};

/** Guess the monster from its blurred art, which sharpens with each clue. */
@Component({
  selector: 'app-quien-es',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent, PoolToggleComponent],
  templateUrl: './quien-es.component.html',
})
export class QuienEsComponent extends CardGame {
  protected readonly help = HELP;
  protected readonly levels = BLUR_PX.length;

  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly level = signal(0);
  protected readonly revealed = signal(false);

  protected readonly points = computed(() => this.levels - this.level());
  protected readonly blur = computed(() => `blur(${BLUR_PX[this.level()]}px)`);

  protected readonly artUrl = cardArtUrl;
  protected readonly imageUrl = cardImageUrl;

  protected override accepts(card: PoolCard): boolean {
    return card.isMonster;
  }

  protected onReady(): Promise<void> {
    return this.next();
  }

  protected hint(): void {
    if (this.level() < this.levels - 1) this.level.update((l) => l + 1);
  }

  protected next(): Promise<void> {
    return this.run(async () => {
      const card = await this.draw();
      this.level.set(0);
      this.revealed.set(false);
      this.current.set(card);
    });
  }
}
