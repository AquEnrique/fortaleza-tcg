import { Component, DestroyRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../../ui/button/button.directive';
import { LucideIcons } from '../../../core/icons';
import { PINTURILLO_CARDS } from './pinturillo-cards';

const ROUND_SECONDS = 90;
const API_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const IMAGE_BASE = 'https://images.ygoprodeck.com/images/cards';

interface CardArts {
  name: string;
  /** One id per printed artwork; more than one means alternate arts exist. */
  imageIds: number[];
}

interface Draw {
  name: string;
  imageUrl: string;
}

@Component({
  selector: 'app-pinturillo',
  standalone: true,
  imports: [RouterLink, ButtonDirective, LucideIcons],
  templateUrl: './pinturillo.component.html',
})
export class PinturilloComponent {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly current = signal<Draw | null>(null);
  protected readonly remaining = signal(ROUND_SECONDS);
  protected readonly running = signal(false);

  protected readonly timeLabel = computed(() => {
    const s = this.remaining();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  protected readonly progress = computed(() => (this.remaining() / ROUND_SECONDS) * 100);

  private pool: CardArts[] = [];
  /** Shuffled queue so no card repeats until the whole pool has come out. */
  private queue: CardArts[] = [];
  private intervalId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTicking());
    if (this.isBrowser) this.loadCards();
  }

  protected async loadCards(): Promise<void> {
    this.status.set('loading');
    try {
      const names = encodeURIComponent(PINTURILLO_CARDS.join('|'));
      const response = await fetch(`${API_URL}?name=${names}`, { signal: AbortSignal.timeout(15000) });
      const body = response.ok ? await response.json() : null;
      const data: { name: string; card_images: { id: number }[] }[] = body?.data ?? [];
      this.pool = data.map((c) => ({ name: c.name, imageIds: c.card_images.map((img) => img.id) }));
      if (!this.pool.length) throw new Error('Empty card pool');
      this.status.set('ready');
      this.nextCard();
    } catch (error) {
      console.error('Failed to load Pinturillo cards:', error);
      this.status.set('error');
    }
  }

  protected nextCard(): void {
    if (!this.queue.length) this.queue = shuffle([...this.pool]);
    const card = this.queue.pop()!;
    const imageId = card.imageIds[Math.floor(Math.random() * card.imageIds.length)];
    this.current.set({ name: card.name, imageUrl: `${IMAGE_BASE}/${imageId}.jpg` });
    this.resetTimer();
  }

  protected toggleTimer(): void {
    if (this.running()) {
      this.stopTicking();
      return;
    }
    if (this.remaining() === 0) this.remaining.set(ROUND_SECONDS);
    this.running.set(true);
    this.intervalId = setInterval(() => {
      const next = this.remaining() - 1;
      this.remaining.set(Math.max(next, 0));
      if (next <= 0) this.stopTicking();
    }, 1000);
  }

  protected resetTimer(): void {
    this.stopTicking();
    this.remaining.set(ROUND_SECONDS);
  }

  private stopTicking(): void {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
    this.running.set(false);
  }
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
