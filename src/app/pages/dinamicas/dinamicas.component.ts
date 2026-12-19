import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideIcons } from '../../core/icons';

interface Game {
  title: string;
  description: string;
  icon: string;
  /** Route of the game; null while it's still on the to-do list. */
  href: string | null;
}

const GAMES: Game[] = [
  {
    title: 'Pinturillo',
    description: 'Dibuja la carta que te toque antes de que se acabe el tiempo.',
    icon: 'Pencil',
    href: '/dinamicas/pinturillo',
  },
  {
    title: 'Mímica',
    description: 'Actúa la carta sin hablar para que tu equipo la adivine.',
    icon: 'Drama',
    href: '/dinamicas/mimica',
  },
  {
    title: '¿Quién es ese monstruo?',
    description: 'Adivina la carta a partir de su arte borroso.',
    icon: 'Eye',
    href: '/dinamicas/quien-es',
  },
  {
    title: 'Zoom',
    description: 'Adivina cualquier carta del juego viendo solo un detalle de su arte.',
    icon: 'ZoomIn',
    href: '/dinamicas/zoom',
  },
  {
    title: 'Adivina el efecto',
    description: 'Lee el texto de cualquier carta del juego y di su nombre.',
    icon: 'FileText',
    href: '/dinamicas/adivina-efecto',
  },
  {
    title: 'Más o menos ATK',
    description: '¿El siguiente monstruo tiene más o menos ATK?',
    icon: 'ArrowUpDown',
    href: '/dinamicas/mas-o-menos',
  },
];

@Component({
  selector: 'app-dinamicas',
  standalone: true,
  imports: [RouterLink, LucideIcons],
  template: `
    <main class="flex min-h-0 flex-1 flex-col items-center gap-4 p-3 sm:gap-6 sm:p-4">
      <h1 class="flex items-center gap-2 text-lg font-semibold sm:text-xl">
        <lucide-icon name="Layers" [size]="22" />
        Dinámicas
      </h1>

      <div class="grid w-full max-w-3xl gap-3 sm:grid-cols-2">
        @for (game of games; track game.title) {
          @if (game.href) {
            <a
              [routerLink]="game.href"
              class="flex items-start gap-3 rounded-xl border-2 border-border p-4 transition-colors hover:border-primary hover:bg-accent/10"
            >
              <lucide-icon [name]="game.icon" [size]="24" class="mt-0.5 shrink-0 text-primary" />
              <div>
                <h2 class="font-semibold">{{ game.title }}</h2>
                <p class="text-sm text-muted-foreground">{{ game.description }}</p>
              </div>
            </a>
          } @else {
            <div class="flex items-start gap-3 rounded-xl border-2 border-dashed border-border p-4 opacity-60">
              <lucide-icon [name]="game.icon" [size]="24" class="mt-0.5 shrink-0 text-muted-foreground" />
              <div>
                <h2 class="font-semibold">{{ game.title }}</h2>
                <p class="text-sm text-muted-foreground">{{ game.description }}</p>
                <span class="mt-1 inline-block text-xs font-medium uppercase tracking-wider text-muted-foreground">Próximamente</span>
              </div>
            </div>
          }
        }
      </div>
    </main>
  `,
})
export class DinamicasComponent {
  protected readonly games = GAMES;
}
