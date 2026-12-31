import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideIcons } from '../../core/icons';
import { TournamentService } from '../../core/services/tournament.service';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  requiresRunning: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Torneo', icon: 'Home', requiresRunning: false },
  { href: '/judge', label: 'Vista de Juez', icon: 'Gavel', requiresRunning: true },
  { href: '/genesys-list', label: 'Lista Genesys', icon: 'Coins', requiresRunning: false },
  { href: '/life-points', label: 'Puntos de Vida', icon: 'Heart', requiresRunning: false },
  { href: '/angelechy', label: 'Angelechy', icon: 'Crown', requiresRunning: false },
  { href: '/amigo-seteado', label: 'Amigo Seteado', icon: 'Gift', requiresRunning: false },
  { href: '/dinamicas', label: 'Dinámicas', icon: 'Layers', requiresRunning: false },
];

/**
 * Overlay side menu. Rendered fixed above the page on its own layer, so
 * opening/closing it never resizes or shifts the rest of the layout.
 * Closes on outside click (via the backdrop) and after any navigation.
 */
@Component({
  selector: 'app-nav-menu',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideIcons],
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="pointer-events-none fixed inset-0 z-40">
      @if (open()) {
        <div class="pointer-events-auto absolute inset-0 bg-black/40 transition-opacity" (click)="close()"></div>
      }

      <aside
        class="pointer-events-auto absolute inset-y-0 left-0 flex h-full w-64 flex-col overflow-y-auto border-r pt-[env(safe-area-inset-top)] bg-background shadow-lg transition-transform duration-300 ease-in-out"
        [class.translate-x-0]="open()"
        [class.-translate-x-full]="!open()"
        [attr.inert]="open() ? null : ''"
      >
        <div class="border-b p-4">
          <h2 class="text-lg font-semibold text-foreground">Menú</h2>
        </div>
        <nav class="flex flex-col gap-1 p-2">
          @for (item of items(); track item.href) {
            <a
              [routerLink]="item.href"
              routerLinkActive="bg-primary text-primary-foreground"
              [routerLinkActiveOptions]="{ exact: item.href === '/' }"
              (click)="onNavigate()"
              class="flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <lucide-icon [name]="item.icon" [size]="20" class="shrink-0" />
              {{ item.label }}
            </a>
          }
        </nav>
      </aside>

      <button
        type="button"
        class="pointer-events-auto absolute top-[calc(0.375rem+env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-md transition-[left] duration-300 ease-in-out hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        [class.left-64]="open()"
        [class.left-1]="!open()"
        [attr.aria-expanded]="open()"
        [attr.aria-label]="open() ? 'Cerrar menú' : 'Abrir menú'"
        (click)="toggle()"
      >
        <lucide-icon [name]="open() ? 'X' : 'Menu'" [size]="22" />
      </button>
    </div>
  `,
})
export class NavMenuComponent {
  private readonly tournament = inject(TournamentService);

  protected readonly open = signal(false);

  protected readonly items = computed<NavItem[]>(() => {
    const isRunning = this.tournament.tournament()?.status === 'running';
    return NAV_ITEMS.filter((item) => !item.requiresRunning || isRunning);
  });

  toggle(): void {
    this.open.update((value) => !value);
  }

  close(): void {
    this.open.set(false);
  }

  onNavigate(): void {
    this.close();
  }
}
