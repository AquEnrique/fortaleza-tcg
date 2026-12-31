import { Component, computed, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { cardArtUrl, cardImageUrl, type DrawnCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import type { HowToPlay } from '../shared/how-to-play';

const HELP: HowToPlay = {
  title: 'Zoom',
  players: 'Todos contra todos o por equipos. Alguien lleva la cuenta de los puntos.',
  steps: [
    'Todos miran la pantalla. Aparece una zona muy pequeña del arte de una carta.',
    'Quien crea saberla, la dice en voz alta. Si acierta, presiona "Revelar" y gana los puntos que marca la pantalla.',
    'Si nadie la sabe, presiona "Pista": aparece otra zona distinta, un poco más grande. Cada pista vale un punto menos.',
    'Las zonas que ya salieron quedan a la vista (al costado, o abajo en el celular) para que puedan juntar las piezas.',
    'Presiona "Siguiente" para pasar a otra carta. Gana quien tenga más puntos al final.',
  ],
  tips: ['Puede salir cualquier carta del juego, no solo las conocidas.'],
};

/** Guess the card from close-ups of different parts of its art. */
@Component({
  selector: 'app-zoom',
  standalone: true,
  imports: [NgTemplateOutlet, ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent],
  templateUrl: './zoom.component.html',
})
export class ZoomComponent extends CardGame {
  protected readonly help = HELP;

  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly zonesShown = signal(1);
  protected readonly revealed = signal(false);

  private readonly allZones = computed(() => this.current()?.zones ?? []);
  protected readonly levels = computed(() => this.allZones().length);
  protected readonly zones = computed(() => this.allZones().slice(0, this.zonesShown()));
  protected readonly zone = computed(() => this.zones().at(-1)!);
  /** Zones already shown before the current one (all of them once revealed). */
  protected readonly pastZones = computed(() => (this.revealed() ? this.zones() : this.zones().slice(0, -1)));
  protected readonly points = computed(() => this.levels() - this.zones().length + 1);

  protected readonly artUrl = cardArtUrl;
  protected readonly imageUrl = cardImageUrl;

  constructor() {
    super();
    this.pool.set('random');
  }

  protected onReady(): Promise<void> {
    return this.next();
  }

  protected hint(): void {
    if (this.zonesShown() < this.levels()) this.zonesShown.update((shown) => shown + 1);
  }

  protected next(): Promise<void> {
    return this.run(async () => {
      const card = await this.draw();
      this.zonesShown.set(1);
      this.revealed.set(false);
      this.current.set(card);
    });
  }
}
