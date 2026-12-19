import { Component, computed, signal } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { cardArtUrl, type DrawnCard, type PoolCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import type { HowToPlay } from '../shared/how-to-play';

const BEST_KEY = 'dinamicas-mas-o-menos-best';

const HELP: HowToPlay = {
  title: 'Más o menos ATK',
  players: 'Solo, por turnos o por equipos. Gana la racha más larga.',
  steps: [
    'A la izquierda ves un monstruo con su ATK; a la derecha, otro con el ATK oculto.',
    'Decide si el de la derecha tiene MÁS o MENOS ATK y presiona el botón.',
    'Si aciertas, tu racha sube y el monstruo de la derecha pasa a la izquierda. Si empatan, también cuenta como acierto.',
    'Al primer error se acaba la racha. Pasa el dispositivo al siguiente jugador.',
  ],
  tips: [
    'Puede salir cualquier monstruo del juego con ATK numérico.',
    'Por equipos: cada equipo juega su racha y gana la más larga de 3 intentos.',
    'La mejor racha queda guardada en este dispositivo.',
  ],
};

/** Higher-or-lower on monster ATK, with a streak counter. */
@Component({
  selector: 'app-mas-o-menos',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent],
  templateUrl: './mas-o-menos.component.html',
})
export class MasOMenosComponent extends CardGame {
  protected readonly help = HELP;
  // Art only: the full card image has the ATK printed on it.
  protected readonly artUrl = cardArtUrl;

  protected readonly left = signal<DrawnCard | null>(null);
  protected readonly right = signal<DrawnCard | null>(null);
  /** null while guessing; true/false once the hidden ATK is shown. */
  protected readonly correct = signal<boolean | null>(null);
  protected readonly streak = signal(0);
  protected readonly best = signal(readBest());

  protected readonly guessed = computed(() => this.correct() !== null);

  constructor() {
    super();
    this.pool.set('random');
  }

  protected override accepts(card: PoolCard): boolean {
    // Skip "?" ATK, which YGOPRODeck sends as null or a negative number.
    return card.isMonster && card.atk !== null && card.atk >= 0;
  }

  protected onReady(): Promise<void> {
    return this.restart();
  }

  protected guess(higher: boolean): void {
    const a = this.left()!.atk!;
    const b = this.right()!.atk!;
    const ok = a === b || (higher ? b > a : b < a);
    this.correct.set(ok);
    if (!ok) return;
    this.streak.update((s) => s + 1);
    if (this.streak() > this.best()) {
      this.best.set(this.streak());
      localStorage.setItem(BEST_KEY, String(this.streak()));
    }
  }

  protected continue(): Promise<void> {
    return this.run(async () => {
      const next = await this.drawOther(this.right()!);
      this.left.set(this.right());
      this.right.set(next);
      this.correct.set(null);
    });
  }

  protected restart(): Promise<void> {
    return this.run(async () => {
      const first = await this.draw();
      this.right.set(await this.drawOther(first));
      this.left.set(first);
      this.streak.set(0);
      this.correct.set(null);
    });
  }

  /** Draws a card other than `card`, so both sides never show the same monster. */
  private async drawOther(card: DrawnCard): Promise<DrawnCard> {
    let next = await this.draw();
    while (next.name === card.name) next = await this.draw();
    return next;
  }
}

function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0; // server render: no localStorage
  }
}
