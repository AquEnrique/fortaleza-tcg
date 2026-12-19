import { Component, computed, inject, signal } from '@angular/core';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { ATTRIBUTE_LABELS, PROPERTY_LABELS } from '../../../core/models/genesys';
import { CardGame } from '../shared/card-game';
import {
  DinamicasCardsService,
  cardImageUrl,
  type DrawnCard,
  type PoolCard,
} from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import { PoolToggleComponent } from '../shared/pool-toggle.component';
import type { HowToPlay } from '../shared/how-to-play';

/** Points with no clues used; each clue takes one off. */
const MAX_POINTS = 4;
const REDACTED = '▇▇▇';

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

interface Clue {
  label: string;
  value: string;
}

/** Read the card text (with its own name blanked out) and guess the card. */
@Component({
  selector: 'app-adivina-efecto',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent, PoolToggleComponent],
  templateUrl: './adivina-efecto.component.html',
})
export class AdivinaEfectoComponent extends CardGame {
  private readonly cardsService = inject(DinamicasCardsService);

  protected readonly help = HELP;
  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly clues = signal<Clue[]>([]);
  protected readonly cluesShown = signal(0);
  protected readonly revealed = signal(false);
  protected readonly imageUrl = cardImageUrl;

  protected readonly points = computed(() => MAX_POINTS - this.cluesShown());
  protected readonly visibleClues = computed(() => this.clues().slice(0, this.cluesShown()));
  protected readonly text = computed(() => {
    const card = this.current();
    return card ? card.desc.replace(new RegExp(escapeRegExp(card.name), 'gi'), REDACTED) : '';
  });

  constructor() {
    super();
    this.pool.set('random');
  }

  protected override accepts(card: PoolCard): boolean {
    return !card.isVanilla;
  }

  protected onReady(): Promise<void> {
    return this.next();
  }

  protected next(): Promise<void> {
    return this.run(async () => {
      const card = await this.draw();
      const clues = await this.cluesFor(card);
      this.clues.set(shuffle(clues));
      this.cluesShown.set(0);
      this.revealed.set(false);
      this.current.set(card);
    });
  }

  private async cluesFor(card: PoolCard): Promise<Clue[]> {
    const set = await this.cardsService.firstSet(card).catch(() => null);
    const expansion: Clue = {
      label: 'Expansión de salida',
      value: set ? `${set.name} (${set.year})` : card.setNames.length ? 'Desconocida' : 'Solo salió en OCG',
    };
    if (card.isMonster) {
      return [
        { label: 'ATK / DEF', value: `ATK ${stat(card.atk)} / ${card.linkval !== null ? `LINK-${card.linkval}` : `DEF ${stat(card.def)}`}` },
        { label: 'Tipo y atributo', value: `${card.race} · ${ATTRIBUTE_LABELS[card.attribute ?? ''] ?? card.attribute ?? '—'}` },
        expansion,
      ];
    }
    const kind = card.type.startsWith('Spell') ? 'Mágica' : 'Trampa';
    return [
      { label: 'Tipo de carta', value: `${kind} ${PROPERTY_LABELS[card.race] ?? card.race}` },
      { label: 'Arquetipo', value: card.archetype ?? 'No pertenece a un arquetipo' },
      expansion,
    ];
  }
}

const stat = (value: number | null): string => (value === null || value < 0 ? '?' : String(value));

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
