import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { cardArtUrl, cardImageUrl, type DrawnCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import type { HowToPlay } from '../shared/how-to-play';

interface HiddenArtConfig {
  icon: string;
  /** How the art is hidden: heavy blur, or a close-up that zooms out. */
  mode: 'blur' | 'zoom';
  pool: 'list' | 'random';
  help: HowToPlay;
}

/** One entry per clue level; the first is the hardest. Points = levels left. */
const BLUR_PX = [32, 20, 12, 6, 2];
const ZOOM_SCALE = [7, 4.5, 3, 2, 1.3];

const SHARED_STEPS = [
  'Todos miran la pantalla. Aparece el arte de una carta, escondido.',
  'Quien crea saberla, la dice en voz alta. Si acierta, presiona "Revelar" y gana los puntos que marca la pantalla.',
  'Si nadie la sabe, presiona "Pista" para ver un poco más: cada pista vale un punto menos.',
  'Presiona "Siguiente" para pasar a otra carta. Gana quien tenga más puntos al final.',
];

const QUIEN_ES: HiddenArtConfig = {
  icon: 'Eye',
  mode: 'blur',
  pool: 'list',
  help: {
    title: '¿Quién es ese monstruo?',
    players: 'Todos contra todos o por equipos. Alguien lleva la cuenta de los puntos.',
    steps: SHARED_STEPS,
    tips: ['Fíjate en los colores y la forma: con eso suele bastar para cartas muy conocidas.', 'Si se equivocan, pierden su turno hasta la siguiente pista.'],
  },
};

const ZOOM: HiddenArtConfig = {
  icon: 'ZoomIn',
  mode: 'zoom',
  pool: 'random',
  help: {
    title: 'Zoom',
    players: 'Todos contra todos o por equipos. Alguien lleva la cuenta de los puntos.',
    steps: SHARED_STEPS,
    tips: ['Puede salir cualquier carta del juego, no solo las conocidas.', 'El acercamiento cae en una parte al azar del arte: a veces es un detalle muy raro.'],
  },
};

const CONFIGS: Record<string, HiddenArtConfig> = { 'quien-es': QUIEN_ES, zoom: ZOOM };

/** Guess the card from its art, which starts hidden and gets clearer with each clue. */
@Component({
  selector: 'app-arte-oculto',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent],
  templateUrl: './arte-oculto.component.html',
})
export class ArteOcultoComponent extends CardGame {
  protected readonly config = CONFIGS[inject(ActivatedRoute).snapshot.data['game']];
  protected readonly pool = this.config.pool;
  protected readonly levels = this.config.mode === 'blur' ? BLUR_PX.length : ZOOM_SCALE.length;

  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly level = signal(0);
  protected readonly revealed = signal(false);
  /** Where the zoom points at, in % of the art. */
  protected readonly origin = signal('50% 50%');

  protected readonly points = computed(() => this.levels - this.level());
  protected readonly artStyle = computed(() => {
    const i = this.level();
    return this.config.mode === 'blur'
      ? { filter: `blur(${BLUR_PX[i]}px)`, transform: 'scale(1.15)' }
      : { transform: `scale(${ZOOM_SCALE[i]})`, 'transform-origin': this.origin() };
  });

  protected readonly artUrl = cardArtUrl;
  protected readonly imageUrl = cardImageUrl;

  protected onReady(): Promise<void> {
    return this.next();
  }

  protected hint(): void {
    if (this.level() < this.levels - 1) this.level.update((l) => l + 1);
  }

  protected next(): Promise<void> {
    return this.run(async () => {
      const card = await this.draw();
      const pick = () => 20 + Math.round(Math.random() * 60);
      this.origin.set(`${pick()}% ${pick()}%`);
      this.level.set(0);
      this.revealed.set(false);
      this.current.set(card);
    });
  }
}
