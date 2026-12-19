import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { CardGame } from '../shared/card-game';
import { Countdown } from '../shared/countdown';
import { cardImageUrl, type DrawnCard } from '../shared/dinamicas-cards.service';
import { GameHeaderComponent } from '../shared/game-header.component';
import { PoolStatusComponent } from '../shared/pool-status.component';
import type { HowToPlay } from '../shared/how-to-play';

interface TimedRoundConfig {
  icon: string;
  seconds: number;
  help: HowToPlay;
}

const PINTURILLO: TimedRoundConfig = {
  icon: 'Pencil',
  seconds: 90,
  help: {
    title: 'Pinturillo',
    players: 'Por equipos o todos contra todos. Necesitas papel o pizarra y algo para dibujar.',
    steps: [
      'Un jugador toma el dispositivo sin que los demás vean la pantalla.',
      'Mira la carta que le tocó y presiona "Iniciar".',
      'Dibuja la carta durante 90 segundos: no puede escribir letras, números ni hablar.',
      'Los demás gritan nombres de cartas. Si alguien acierta, gana un punto él y otro el dibujante.',
      'Presiona "Nueva carta" y pasa el dispositivo al siguiente dibujante.',
    ],
    tips: [
      'Vale dibujar el arte, el marco de la carta o lo que hace su efecto.',
      'Si nadie acierta antes de que suene el tiempo, nadie suma.',
    ],
  },
};

const MIMICA: TimedRoundConfig = {
  icon: 'Drama',
  seconds: 60,
  help: {
    title: 'Mímica',
    players: 'Por equipos. No necesitas nada más que el dispositivo.',
    steps: [
      'Un jugador de un equipo mira la carta sin que nadie más vea la pantalla.',
      'Presiona "Iniciar": tiene 60 segundos para que su equipo la adivine.',
      'Solo puede actuar: nada de hablar, hacer sonidos ni señalar objetos.',
      'Si su equipo acierta, suma un punto. Luego le toca al otro equipo.',
    ],
    tips: [
      'Puedes actuar cómo se juega la carta: invocarla, activarla, negar algo...',
      'Gana el equipo con más puntos tras las rondas que acuerden.',
    ],
  },
};

const CONFIGS: Record<string, TimedRoundConfig> = { pinturillo: PINTURILLO, mimica: MIMICA };

/** Draw a card, run a countdown: shared by Pinturillo and Mímica (route data picks which). */
@Component({
  selector: 'app-ronda-cronometrada',
  standalone: true,
  imports: [ButtonDirective, LucideIcons, GameHeaderComponent, PoolStatusComponent],
  templateUrl: './ronda-cronometrada.component.html',
})
export class RondaCronometradaComponent extends CardGame {
  protected readonly config = CONFIGS[inject(ActivatedRoute).snapshot.data['game']];
  protected readonly pool = 'list';
  protected readonly timer = new Countdown(this.config.seconds);
  protected readonly current = signal<DrawnCard | null>(null);
  protected readonly imageUrl = cardImageUrl;

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => this.timer.stop());
  }

  protected async onReady(): Promise<void> {
    this.current.set(await this.draw());
  }

  protected nextCard(): Promise<void> {
    this.timer.reset();
    return this.run(async () => this.current.set(await this.draw()));
  }
}
