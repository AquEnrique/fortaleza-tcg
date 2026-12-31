import { PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DinamicasCardsService, type DrawnCard, type PoolMode } from './dinamicas-cards.service';

/**
 * Base for every Dinámicas game: calls onReady() to deal the first card (browser only).
 * Card draws go through run() so a network failure mid-game shows the retry screen
 * instead of breaking silently.
 */
export abstract class CardGame {
  private readonly cards = inject(DinamicasCardsService);
  /** Last part of the route path, which is how the backend knows each game. */
  private readonly game = inject(ActivatedRoute).snapshot.routeConfig?.path?.split('/').at(-1) ?? '';

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  /** Subclasses set their default in the constructor; games with a mode toggle call changePool(). */
  protected readonly pool = signal<PoolMode>('list');

  constructor() {
    // Deferred so subclass fields (pool, config) are initialized first.
    if (isPlatformBrowser(inject(PLATFORM_ID))) queueMicrotask(() => this.loadCards());
  }

  protected async loadCards(): Promise<void> {
    this.status.set('loading');
    await this.run(() => this.onReady());
    // onReady() may have handled a failure itself, through its own run().
    if (this.status() === 'loading') this.status.set('ready');
  }

  protected changePool(mode: PoolMode): void {
    if (mode === this.pool()) return;
    this.pool.set(mode);
    this.loadCards();
  }

  /** @param exclude name of a card that must not come out. */
  protected draw(exclude?: string): Promise<DrawnCard> {
    return this.cards.draw(this.game, this.pool(), exclude);
  }

  protected async run(task: () => Promise<void>): Promise<void> {
    try {
      await task();
    } catch (error) {
      console.error('Dinámicas: failed to load cards:', error);
      this.status.set('error');
    }
  }

  /** Deal the first card(s). */
  protected abstract onReady(): Promise<void>;
}
